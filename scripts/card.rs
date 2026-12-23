//! Card drawing extension compiled inside photon-rs. One WASM instance per card.
//! Inputs are copied into a reusable buffer. Only small edge samples and the
//! final PNG need to leave WebAssembly. All images survive size retries.
use crate::{
    transform::{crop, resize, SamplingFilter},
    PhotonImage,
};
use rusttype::{point, Font, Scale};
use std::{cell::RefCell, io::Cursor, mem};

#[derive(Default)]
struct Card {
    buffer: Vec<u8>,
    sources: Vec<PhotonImage>,
    fonts: Vec<Font<'static>>,
    canvas: Option<PhotonImage>,
    pixels: usize,
}

thread_local! {
    static CARD: RefCell<Card> = RefCell::new(Card::default());
}

#[no_mangle]
pub fn buffer(len: usize) -> *mut u8 {
    CARD.with_borrow_mut(|card| {
        card.buffer.resize(len, 0);
        card.buffer.as_mut_ptr()
    })
}

#[no_mangle]
pub fn add_photo() -> i32 {
    CARD.with_borrow_mut(|card| {
        let bytes = &card.buffer;
        let Some(format) = image::guess_format(bytes).ok() else {
            return -1;
        };
        let complete = match format {
            image::ImageFormat::Png => bytes.ends_with(b"IEND\xaeB\x60\x82"),
            image::ImageFormat::Jpeg => bytes.windows(2).rev().any(|s| s == [255, 217]),
            image::ImageFormat::Gif => bytes.last() == Some(&0x3b),
            _ => false,
        };
        if !complete {
            return -1;
        }
        let reader = || image::io::Reader::with_format(Cursor::new(bytes), format);
        let Ok((w, h)) = reader().into_dimensions() else {
            return -1;
        };
        let Some(n @ 1..=20_000_000) = w.checked_mul(h) else {
            return -1;
        };
        if card.pixels + n as usize > 64_000_000 {
            return -2;
        }
        // Fallible version of PhotonImage::new_from_byteslice. Avoid the
        // extra RGBA copy and never panic on malformed remote input.
        let Ok(decoded) = reader().decode() else {
            return -1;
        };
        if decoded.width() != w || decoded.height() != h {
            return -1;
        }
        card.pixels += n as usize;
        card.sources
            .push(PhotonImage::new(decoded.into_rgba8().into_raw(), w, h));
        card.sources.len() as i32 - 1
    })
}

#[no_mangle]
pub fn source_width(i: usize) -> u32 {
    CARD.with_borrow(|c| c.sources[i].get_width())
}
#[no_mangle]
pub fn source_height(i: usize) -> u32 {
    CARD.with_borrow(|c| c.sources[i].get_height())
}

// Normalize rows, preserving the ten original columns on each side.
#[no_mangle]
pub fn edges(i: usize, rows: usize, depth: usize) -> *const u8 {
    CARD.with_borrow_mut(|c| {
        let src = &c.sources[i];
        let w = src.width as usize;
        c.buffer.clear();
        for y in 0..rows {
            let row = (2 * y + 1) * src.height as usize / (2 * rows) * w;
            c.buffer
                .extend_from_slice(&src.raw_pixels[(row + w - depth) * 4..(row + w) * 4]);
            c.buffer
                .extend_from_slice(&src.raw_pixels[row * 4..(row + depth) * 4]);
        }
        c.buffer.as_ptr()
    })
}

#[no_mangle]
pub fn add_sprite(side: u32) -> usize {
    CARD.with_borrow_mut(|c| {
        let data = mem::take(&mut c.buffer);
        assert_eq!(data.len(), (side * side * 4) as usize);
        c.sources.push(PhotonImage::new(data, side, side));
        c.sources.len() - 1
    })
}

#[no_mangle]
pub fn add_font() -> bool {
    CARD.with_borrow_mut(|c| {
        let Some(font) = Font::try_from_vec(mem::take(&mut c.buffer)) else {
            return false;
        };
        c.fonts.push(font);
        true
    })
}

#[no_mangle]
pub fn begin(w: u32, h: u32) {
    CARD.with_borrow_mut(|c| {
        let mut raw = vec![0; (w * h * 4) as usize];
        for a in raw[3..].iter_mut().step_by(4) {
            *a = 255
        }
        c.canvas = Some(PhotonImage::new(raw, w, h));
    })
}

fn blend(dst: &mut [u8], rgb: &[u8], alpha: u32) {
    for i in 0..3 {
        dst[i] = ((rgb[i] as u32 * alpha + dst[i] as u32 * (255 - alpha) + 127) / 255) as u8;
    }
}

#[derive(Clone, Copy)]
struct Frame {
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
    radius: i32,
}

impl Frame {
    fn coverage(self, x: i32, y: i32) -> u32 {
        let dx = (x - self.left).min(self.right - 1 - x);
        let dy = (y - self.top).min(self.bottom - 1 - y);
        if dx < 0 || dy < 0 {
            return 0;
        }
        if dx >= self.radius || dy >= self.radius {
            return 255;
        }
        let u = (self.radius - dx) as f32 - 0.5;
        let v = (self.radius - dy) as f32 - 0.5;
        ((self.radius as f32 + 0.5 - (u * u + v * v).sqrt()).clamp(0., 1.) * 255.) as u32
    }
}

#[no_mangle]
pub fn rect(x: i32, y: i32, right: i32, bottom: i32, radius: i32, color: u32) {
    let frame = Frame {
        left: x,
        top: y,
        right,
        bottom,
        radius,
    };
    CARD.with_borrow_mut(|c| {
        let dst = c.canvas.as_mut().unwrap();
        let rgba = ((color << 8) | 255).to_be_bytes();
        for j in y.max(0)..bottom.min(dst.height as i32) {
            for i in x.max(0)..right.min(dst.width as i32) {
                let a = frame.coverage(i, j);
                let p = (j * dst.width as i32 + i) as usize * 4;
                let pixel = &mut dst.raw_pixels[p..p + 4];
                if a == 255 {
                    pixel.copy_from_slice(&rgba)
                } else {
                    blend(pixel, &rgba, a)
                }
            }
        }
    })
}

// Draw directly on the opaque canvas, including rotated galleries. Clip
// against the whole frame, never against an individual slice's corners.
#[no_mangle]
pub fn tile(
    id: usize,
    x: i32,
    y: i32,
    w: u32,
    h: u32,
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
    radius: i32,
    mode: u32,
) {
    let frame = Frame {
        left,
        top,
        right,
        bottom,
        radius,
    };
    CARD.with_borrow_mut(|c| {
        let src = &c.sources[id];
        let cropped;
        let src = if mode == 1 && src.width != src.height {
            let side = src.width.min(src.height);
            let x = (src.width - side) / 2;
            let y = (src.height - side) / 2;
            cropped = crop(src, x, y, x + side, y + side);
            &cropped
        } else {
            src
        };
        let (sw, sh) = if mode == 2 { (h, w) } else { (w, h) };
        let scaled;
        let src = if src.width == sw && src.height == sh {
            src
        } else {
            scaled = resize(src, sw, sh, SamplingFilter::Triangle);
            &scaled
        };
        let dst = c.canvas.as_mut().unwrap();
        for j in y.max(0)..(y + h as i32).min(dst.height as i32) {
            for i in x.max(0)..(x + w as i32).min(dst.width as i32) {
                let (u, v) = ((i - x) as u32, (j - y) as u32);
                let from = if mode == 2 {
                    v + (sh - 1 - u) * sw
                } else {
                    u + v * sw
                };
                let p = from as usize * 4;
                let q = (j * dst.width as i32 + i) as usize * 4;
                let ink = &src.raw_pixels[p..p + 4];
                let pixel = &mut dst.raw_pixels[q..q + 4];
                let alpha = ink[3] as u32 * frame.coverage(i, j) / 255;
                if alpha == 255 {
                    pixel.copy_from_slice(ink);
                } else if mode == 3 {
                    // Sprite pixels are already premultiplied.
                    for k in 0..3 {
                        pixel[k] = ink[k]
                            .saturating_add(((pixel[k] as u32 * (255 - alpha) + 127) / 255) as u8);
                    }
                } else {
                    blend(pixel, ink, alpha);
                }
            }
        }
    })
}

// Photon normally hardcodes Roboto. Use its rusttype backend with the
// selected Noto face first and per-glyph fallback at the same em size.
#[no_mangle]
pub fn label(mut x: f32, y: f32, size: f32, color: u32, bold: bool, center: bool) {
    CARD.with_borrow_mut(|c| {
        let dst = c.canvas.as_mut().unwrap();
        let rgb = (color << 8).to_be_bytes();
        for ch in std::str::from_utf8(&c.buffer).unwrap().chars() {
            if ch.is_control() {
                continue;
            }
            let glyph = c
                .fonts
                .iter()
                .map(|f| f.glyph(ch))
                .find(|g| g.id().0 != 0)
                .unwrap_or_else(|| c.fonts[0].glyph(ch));
            let font = glyph.font();
            let m = font.v_metrics_unscaled();
            let units = font.units_per_em();
            let glyph = glyph.scaled(Scale::uniform(size * (m.ascent - m.descent) / units as f32));
            let advance = glyph.h_metrics().advance_width;
            let placed = glyph.positioned(point(if center { x - advance / 2. } else { x }, y));
            x += advance;
            if let Some(bounds) = placed.pixel_bounding_box() {
                placed.draw(|u, v, amount| {
                    let i = bounds.min.x + u as i32;
                    let j = bounds.min.y + v as i32;
                    if i < 0 || j < 0 || j >= dst.height as i32 || i >= dst.width as i32 {
                        return;
                    }
                    let p = (j * dst.width as i32 + i) as usize * 4;
                    // Overlapping font contours can contribute more than one
                    // winding. Both the glyph and its bold pass need bounded
                    // coverage, or 255 - alpha wraps at stroke intersections.
                    let a = (amount.clamp(0., 1.) * 255.).round() as u32;
                    blend(&mut dst.raw_pixels[p..p + 4], &rgb, a);
                    if bold && i + 1 < dst.width as i32 {
                        blend(&mut dst.raw_pixels[p + 4..p + 8], &rgb, a * 2 / 3)
                    }
                });
            }
        }
    })
}

#[no_mangle]
pub fn png() -> usize {
    CARD.with_borrow_mut(|c| {
        c.buffer = c.canvas.take().unwrap().get_bytes();
        c.buffer.len()
    })
}

#[no_mangle]
pub fn output() -> *const u8 {
    CARD.with_borrow(|c| c.buffer.as_ptr())
}
