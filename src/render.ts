import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { gunzipSync } from "node:zlib"
import { initWasm, Resvg } from "@resvg/resvg-wasm"
import { imageSize } from "image-size"
import { render } from "./browser"
import { documentHTML } from "./card"
import { theme, icon, footer } from "./style"
import { fitCard } from "./size"
import type { Picture, Post, Thread } from "./posts"

let ready: Promise<void> | undefined
let font: Uint8Array
function asset(name: string) {
  const here = dirname(fileURLToPath(import.meta.url))
  const root = existsSync(join(here, "assets")) ? here : join(here, "..")
  return new Uint8Array(gunzipSync(readFileSync(join(root, "assets", name))))
}

// Advance widths in hundredths of an em from the bundled Noto Sans SC instance.
const widths = [
  22, 33, 50, 56, 56, 93, 69, 29, 35, 35, 48, 56, 29, 35, 29, 39, 56, 56, 56, 56, 56, 56, 56, 56,
  56, 56, 29, 29, 56, 56, 56, 48, 96, 62, 66, 64, 69, 59, 56, 70, 73, 30, 54, 66, 55, 82, 73, 75,
  64, 75, 65, 60, 60, 73, 58, 89, 58, 54, 60, 35, 39, 35, 56, 56, 61, 57, 62, 51, 62, 56, 34, 57,
  61, 28, 28, 56, 29, 94, 62, 61, 62, 62, 40, 47, 39, 61, 53, 82, 51, 53, 48, 35, 28, 35, 56,
]
const xml = (s: string) =>
  s
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
const opening = /[（《「『【“‘(\[]/u
const closing = /[，。、；：！？”’）》」』】…,.!?;:%)\]]/u
const latin = /[a-zA-Z0-9_]/

// Remember the last natural break. Only split a word if it exceeds a full line.
export function wrap(text: string, width: number, size: number) {
  const lines: string[] = []
  for (const paragraph of text.replaceAll("\t", "    ").split(/\r?\n/)) {
    const chars = Array.from(paragraph)
    if (!chars.length) lines.push("")
    let start = 0
    while (start < chars.length) {
      let end = start,
        units = 0,
        boundary = start
      while (end < chars.length) {
        const char = chars[end]!,
          prev = chars[end - 1]
        if (
          prev &&
          !opening.test(prev) &&
          !closing.test(char) &&
          !/\s/.test(char) &&
          !(latin.test(prev) && latin.test(char))
        )
          boundary = end
        units += widths[char.codePointAt(0)! - 32] ?? 100
        if (units * size > width * 97 && end > start) break
        end++
      }
      if (end < chars.length && boundary > start) end = boundary
      lines.push(chars.slice(start, end).join("").trimEnd())
      start = end
      while (chars[start] === " ") start++
    }
  }
  return lines
}
function label(
  x: number,
  y: number,
  text: string,
  size: number,
  color: string,
  anchor = "start",
  bold = false,
) {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}" ${bold ? `stroke="${color}" stroke-width="0.65"` : ""} xml:space="preserve">${xml(text)}</text>`
}
export function svgCard(thread: Thread, media: Map<string, string>) {
  const { text: ink, muted } = theme
  let clipId = 0

  function bitmap(data: string, x: number, y: number, w: number, h: number, avatar = false) {
    const id = "clip" + clipId++
    const r = Math.min(avatar ? 12 : 26, w / 2, h / 2)
    const frame = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`
    const edge = avatar
      ? ""
      : `<rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx="${r - 0.5}" fill="none" stroke="${theme.border}" stroke-width="1"/>`
    return `<defs><clipPath id="${id}">${frame}</clipPath></defs>
      <g clip-path="url(#${id})"><image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="${avatar ? "xMidYMid slice" : "xMidYMid meet"}" xlink:href="${data}"/></g>${edge}`
  }

  function post(p: Post, top: number, margin: number, quoted = false) {
    const padding = quoted ? 18 : 23
    const x = margin + padding,
      width = 720 - 2 * x
    const side = quoted ? 56 : 82,
      mark = quoted ? 35 : 54
    const name = p.name || p.handle || "X"
    const avatar = media.get(p.avatar ?? "")
    let body = "",
      y = top + padding + (quoted ? 0 : 6)
    function paragraph(text: string, size: number, color = ink, gap = 12) {
      const lineHeight = Math.round(size * 1.42)
      for (const line of wrap(text, width, size)) {
        if (line) body += label(x, y + size, line, size, color)
        y += line ? lineHeight : Math.ceil(size * 0.7)
      }
      y += gap
    }
    function photo(picture: Picture) {
      const data = media.get(picture.url)
      let drawn = false
      if (data && /^data:image\/(jpeg|png|gif);base64,/.test(data)) {
        try {
          const d = imageSize(Buffer.from(data.slice(data.indexOf(",") + 1), "base64"))
          if (d.height * d.width <= 20000000) {
            const scale = Math.min(width / d.width, 3200 / d.height)
            const w = Math.max(1, Math.round(d.width * scale))
            const h = Math.max(1, Math.round(d.height * scale))
            y += 8
            body += bitmap(data, x + (width - w) / 2, y, w, h)
            y += h + 10
            drawn = true
          }
        } catch {
          // Leave the URL and description visible for unsupported images.
        }
      }
      const caption = [
        picture.label ? picture.label + " · 预览" : "",
        !drawn ? "未能加载 " + picture.url : "",
        picture.alt,
      ].filter(Boolean)
      if (caption.length) paragraph(caption.join(" · "), 17, muted)
    }

    const headerY = y
    if (avatar) body += bitmap(avatar, x, y, side, side, true)
    else
      body +=
        `<rect x="${x}" y="${y}" width="${side}" height="${side}" rx="12" fill="${theme.border}"/>` +
        label(x + side / 2, y + side / 2 + 10, Array.from(name)[0]!, 30, ink, "middle")
    body += `<g transform="translate(${x + width - mark - 12} ${y + (side - mark) / 2}) scale(${mark / 24})">${icon("x")}</g>`
    const authorX = x + side + 14,
      nameSize = quoted ? 21 : 28
    const nameWidth = width - side - mark - 50
    const names = wrap(name + (p.verified ? " ✓" : ""), nameWidth, nameSize)
    const handles = wrap("@" + p.handle, nameWidth, nameSize - 1)
    const line = Math.round(nameSize * 1.35)
    y += Math.max(0, (side - (names.length + handles.length) * line) / 2)
    for (const str of names) {
      body += label(authorX, y + nameSize, str, nameSize, ink, "start", true)
      y += line
    }
    for (const str of handles) {
      body += label(authorX, y + nameSize - 1, str, nameSize - 1, muted)
      y += line
    }
    y = Math.max(y, headerY + side) + (quoted ? 12 : 18)
    if (p.replyingTo) paragraph("↳ @" + p.replyingTo, 18, muted)
    for (const block of p.blocks) {
      if ("pictures" in block) block.pictures.forEach(photo)
      else {
        const size =
          block.style === "heading" || block.style === "title"
            ? 30
            : block.style === "aside"
              ? 18
              : quoted
                ? 22
                : 26
        paragraph(block.text, size, block.style === "aside" ? muted : ink)
      }
    }
    if (p.quote) {
      const nested = post(p.quote, y + 8, x, true)
      body += nested.svg
      y = nested.bottom + 10
    }
    const { metrics, info, extra } = footer(p)
    if (metrics.length) {
      y += quoted ? 6 : 14
      const symbol = quoted ? 24 : 32
      const font = quoted ? 19 : 25
      const gap = quoted ? 8 : 11
      const items = metrics.map(({ key, count }) => {
        const textWidth = Array.from(count).reduce(
          (w, c) => w + ((widths[c.charCodeAt(0) - 32] ?? 100) * font) / 100,
          0,
        )
        return { key, count, width: symbol + gap + textWidth }
      })
      const total = items.reduce((sum, a) => sum + a.width, 0)
      const scale = Math.min(1, width / (total + 18 * (items.length - 1)))
      const spacing = (width / scale - total) / Math.max(1, items.length - 1)
      let pos = 0
      body += `<g transform="translate(${x} ${y}) scale(${scale})">`
      for (const item of items) {
        body += `<g transform="translate(${pos} 0) scale(${symbol / 24})">${icon(item.key)}</g>`
        body += label(
          pos + symbol + gap,
          (symbol + font * 0.72) / 2,
          item.count,
          font,
          item.key === "喜欢" ? theme.like : ink,
        )
        pos += item.width + spacing
      }
      body += "</g>"
      y += Math.ceil(scale * symbol) + 12
    }
    const textSize = quoted ? 13 : 14
    paragraph(info, textSize, muted, 0)
    if (extra.length) {
      const extraWidth = extra.reduce((sum, item) => sum + 36 + item.count.length * 8, 0) - 14
      const infoWidth = Array.from(info).reduce(
        (sum, c) => sum + ((widths[c.charCodeAt(0) - 32] ?? 100) * textSize) / 100,
        0,
      )
      if (infoWidth + extraWidth + 12 > width) y += 21
      let cursor = x + width - extraWidth
      for (const item of extra) {
        body += `<g transform="translate(${cursor} ${y - 19}) scale(${17 / 24})">${icon(item.key)}</g>`
        body += label(cursor + 22, y - 6, item.count, 14, muted)
        cursor += 36 + item.count.length * 8
      }
    }
    const bottom = y + padding - 4
    const svg = `<rect x="${margin}" y="${top}" width="${720 - margin * 2}" height="${bottom - top}" rx="${quoted ? 22 : 30}" fill="${quoted ? theme.inset : theme.panel}" stroke="${theme.border}" stroke-width="2"/>${body}`
    return { svg, bottom }
  }
  let y = 20,
    body = ""
  if (thread.missing) {
    body += label(24, y + 17, "更早的上文未展开 · x.com/i/status/" + thread.missing, 17, muted)
    y += 36
  }
  for (const p of thread.posts) {
    const item = post(p, y, 20)
    body += item.svg
    y = item.bottom + 20
  }
  const height = Math.ceil(y)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="720" height="${height}" font-family="Noto Sans SC">
    <rect width="720" height="${height}" fill="${theme.canvas}"/>${body}</svg>`
  return { svg, height }
}

export async function card(thread: Thread, media: Map<string, string>, signal: AbortSignal) {
  signal.throwIfAborted()
  if (
    process.env.SOCIAL_LINK_CHROMIUM ||
    [
      "/usr/bin/chromium",
      "/usr/bin/chromium-browser",
      "/usr/bin/google-chrome",
      "/usr/bin/chrome-headless-shell",
    ].some((path) => existsSync(path))
  ) {
    try {
      return await render(documentHTML(thread, media), signal)
    } catch {
      signal.throwIfAborted()
    }
  }
  ready ??= initWasm(asset("resvg.wasm.gz"))
  await ready
  font ??= asset("NotoSansSC.ttf.gz")
  const { svg, height } = svgCard(thread, media)
  return fitCard(height, 1080, signal, (width) => {
    const source = new Resvg(svg, {
      font: { fontBuffers: [font], defaultFontFamily: "Noto Sans SC" },
      fitTo: { mode: "width", value: width },
    })
    let png: Uint8Array
    try {
      const image = source.render()
      try {
        png = image.asPng()
      } finally {
        image.free()
      }
    } finally {
      source.free()
    }
    return "data:image/png;base64," + Buffer.from(png).toString("base64")
  })
}
