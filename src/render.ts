import { takumi, type createResources, type Draw } from "./takumi"
import { characters, emoji } from "./emoji"
import { fontBuffers, type fontManager } from "./fonts"
import { maskThread } from "./mask"
import { mediaUrls } from "./media"
import { canJoin, type ImageInfo } from "./edges"
import { theme, footer, sourceUrl } from "./style"
import { fitCard, imageBytes } from "./size"
import type { Picture, Post, Thread } from "./posts"

// Advance widths in hundredths of an em from the bundled Noto Sans SC instance.
const widths = [
  22, 33, 50, 56, 56, 93, 69, 29, 35, 35, 48, 56, 29, 35, 29, 39, 56, 56, 56, 56, 56, 56, 56, 56,
  56, 56, 29, 29, 56, 56, 56, 48, 96, 62, 66, 64, 69, 59, 56, 70, 73, 30, 54, 66, 55, 82, 73, 75,
  64, 75, 65, 60, 60, 73, 58, 89, 58, 54, 60, 35, 39, 35, 56, 56, 61, 57, 62, 51, 62, 56, 34, 57,
  61, 28, 28, 56, 29, 94, 62, 61, 62, 62, 40, 47, 39, 61, 53, 82, 51, 53, 48, 35, 28, 35, 56,
]
const opening = /[（《「『【“‘(\[]/u
const closing = /[，。、；：！？”’）》」』】…,.!?;:%)\]]/u
const latin = /[a-zA-Z0-9_]/

// Remember the last natural break. Only split a word if it exceeds a full line.
export function wrap(text: string, width: number, size: number) {
  const lines: string[] = []
  for (const paragraph of text.replaceAll("\t", "    ").split(/\r?\n/)) {
    const chars = characters(paragraph)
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
        units += char.length > 1 ? 100 : (widths[char.codePointAt(0)! - 32] ?? 100)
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

type Engine = ReturnType<typeof takumi>

function geometry(row: Picture[], measured: Map<string, ImageInfo>) {
  const items = row.map((pic) => measured.get(pic.url)!)
  // Match the equal-height geometry used by edge detection without stretching.
  const tallest = items.reduce((max, d) => Math.max(max, d.height), 0)
  const strips = items.map((image) => ({ image, width: (image.width * tallest) / image.height }))
  const total = strips.reduce((sum, d) => sum + d.width, 0)
  const rotate = items.length > 1 && total * 9 > tallest * 20
  return {
    row,
    strips,
    rotate,
    naturalWidth: rotate ? tallest : total,
    naturalHeight: rotate ? total : tallest,
  }
}

async function prepare(
  input: Thread,
  media: Map<string, string>,
  engine: Engine,
  signal?: AbortSignal,
) {
  const measured = new Map<string, ImageInfo>()
  for (const url of mediaUrls(input, false)) {
    signal?.throwIfAborted()
    measured.set(url, engine.photo(media.get(url)))
  }
  const groups = new Map<Picture, ReturnType<typeof geometry>>()
  async function visit(post: Post) {
    const pictures = post.blocks.flatMap((block) => ("pictures" in block ? block.pictures : []))
    // Always decide on the entire post, including images in separate article blocks.
    if (
      await canJoin(
        pictures.map((p) => measured.get(p.url)!),
        engine.sample,
        signal,
      )
    ) {
      groups.set(pictures[0]!, geometry(pictures, measured))
    } else {
      for (const picture of pictures) groups.set(picture, geometry([picture], measured))
    }
    if (post.quote) await visit(post.quote)
  }
  for (const post of input.posts) await visit(post)
  return groups
}

export async function layoutCard(
  input: Thread,
  media: Map<string, string>,
  engine: ReturnType<typeof takumi>,
  signal?: AbortSignal,
  blurSensitive = false,
  prepared?: Awaited<ReturnType<typeof prepare>>,
) {
  const groups = prepared ?? (await prepare(input, media, engine, signal))
  const { mask, hasSprite } = engine
  const thread = maskThread(input, mask)
  const { text: ink, muted } = theme
  const points = new Set<number>()
  const draw: Draw[] = []
  function symbol(key: string, x: number, y: number, size: number) {
    draw.push({ kind: "sprite", key: "icon-" + key, x, y, size })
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
    const matches = emoji(text)
    let cursor = anchor === "middle" && matches.length ? x - size / 2 : x
    let start = 0
    function append(str: string) {
      if (!str) return
      draw.push({
        kind: "text",
        text: str,
        x: cursor,
        y,
        size,
        color,
        bold,
        center: anchor === "middle" && !matches.length,
      })
      for (const c of str) {
        const cp = c.codePointAt(0)!
        if (cp > 127) points.add(cp)
        cursor += ((widths[cp - 32] ?? 100) * size) / 100
      }
    }
    for (const m of matches) {
      append(text.slice(start, m.indices[0]))
      if (hasSprite(m.url)) {
        draw.push({ kind: "sprite", key: m.url, x: cursor, y: y - size * 0.85, size })
        cursor += size
      } else append(m.text)
      start = m.indices[1]
    }
    append(text.slice(start))
  }
  function bitmap(
    images: { image: ImageInfo; width: number }[],
    x: number,
    y: number,
    w: number,
    h: number,
    background: string,
    mode: "avatar" | "photo" | "rotate" = "photo",
    striped = false,
  ) {
    draw.push({
      kind: "photo",
      background,
      images,
      x,
      y,
      w,
      h,
      mode,
      striped,
      radius: Math.min(mode === "avatar" ? 12 : 26, w / 2, h / 2),
    })
  }

  async function post(p: Post, top: number, margin: number, quoted = false) {
    const padding = quoted ? 18 : 23
    const x = margin + padding,
      width = 720 - 2 * x
    const side = quoted ? 56 : 82,
      mark = quoted ? 58 : 82
    const name = p.name || p.handle || "X"
    const avatar = p.avatar && engine.photo(media.get(p.avatar))
    const panel = {
      kind: "rect" as const,
      x: margin,
      y: top,
      w: 720 - margin * 2,
      h: 0,
      radius: quoted ? 22 : 30,
      fill: quoted ? theme.inset : theme.panel,
      stroke: 2,
    }
    draw.push(panel)
    let y = top + padding + (quoted ? 0 : 6)
    function paragraph(text: string, size: number, color = ink, gap = 12, bold = false) {
      const lineHeight = Math.round(size * 1.42)
      for (const line of wrap(text, width, size)) {
        if (line) label(x, y + size, line, size, color, "start", bold)
        y += line ? lineHeight : Math.ceil(size * 0.7)
      }
      y += gap
    }
    function photos({
      row,
      strips,
      rotate,
      naturalWidth,
      naturalHeight,
    }: ReturnType<typeof geometry>) {
      const scale = Math.min(width / naturalWidth, 3200 / naturalHeight)
      const w = Math.max(1, naturalWidth * scale),
        h = Math.max(1, naturalHeight * scale)
      y += 8
      bitmap(
        strips.map((d) => ({ image: d.image, width: d.width * scale })),
        x + (width - w) / 2,
        y,
        w,
        h,
        panel.fill,
        rotate ? "rotate" : "photo",
        blurSensitive && p.sensitive,
      )
      if (p.video?.duration && h >= 60) {
        const badge = p.video.duration
        const bw = badge.length * 12 + 20
        const bx = x + (width + w) / 2 - bw - 14
        const by = y + h - 48
        draw.push({ kind: "rect", x: bx, y: by, w: bw, h: 34, radius: 9, fill: "#000000c9" })
        label(bx + bw / 2, by + 24, badge, 19, "#ffffff", "middle", true)
      }
      y += h + 10
      for (const pic of row) if (pic.label) paragraph(mask(pic.label) + " · 预览", 17, muted)
    }

    const headerY = y
    if (avatar) bitmap([{ image: avatar, width: side }], x, y, side, side, panel.fill, "avatar")
    else {
      draw.push({ kind: "rect", x, y, w: side, h: side, radius: 12, fill: theme.border })
      label(x + side / 2, y + side / 2 + 10, characters(name)[0]!, 30, ink, "middle")
    }
    if (!p.id.includes("*"))
      draw.push({
        kind: "qr",
        url: sourceUrl(p),
        x: x + width - mark,
        y: y + (side - mark) / 2,
        size: mark,
      })
    const authorX = x + side + 14,
      nameSize = quoted ? 21 : 28
    const nameWidth = width - side - mark - 50
    const names = wrap(name + (p.verified ? " ✓" : ""), nameWidth, nameSize)
    const handles = wrap(
      p.video ? "哔哩哔哩" + (p.handle ? "  ·  UID " + p.handle : "") : "@" + p.handle,
      nameWidth,
      p.video ? 20 : nameSize - 1,
    )
    const line = Math.round(nameSize * 1.35)
    y += Math.max(0, (side - (names.length + handles.length) * line) / 2)
    for (const str of names) {
      label(authorX, y + nameSize, str, nameSize, ink, "start", true)
      y += line
    }
    for (const str of handles) {
      label(authorX, y + nameSize - 1, str, p.video ? 20 : nameSize - 1, muted)
      y += line
    }
    y = Math.max(y, headerY + side) + (quoted ? 12 : 18)
    if (p.replyingTo) {
      symbol("replyTo", x, y + 3, 18)
      label(x + 24, y + 18, "@" + p.replyingTo, 18, muted)
      y += 38
    }
    for (const block of p.blocks) {
      if ("pictures" in block) {
        for (const picture of block.pictures) {
          const group = groups.get(picture)
          if (group) photos(group)
        }
      } else {
        if (p.video && block.style === "title") {
          paragraph(block.text, 28, ink, 10, true)
          continue
        }
        if (p.video && !block.style) {
          y += 6
          paragraph(block.text, 21, "#c7c7ce", 8)
          continue
        }
        const secondary = block.style === "aside" || block.style === "blockquote"
        const size =
          block.style === "heading" || block.style === "title"
            ? 30
            : secondary
              ? 18
              : quoted
                ? 22
                : 26
        const extra = block.translation !== block.text ? block.translation : undefined
        paragraph(block.text, size, secondary ? muted : ink, extra ? 5 : 12)
        if (extra) paragraph(extra, Math.max(18, size - 2), "#c7c7ce", 16)
      }
    }
    if (p.quote) {
      const nested = await post(p.quote, y + 8, x, true)
      y = nested + 10
    }
    const { metrics, info, extra } = footer(p)
    if (metrics.length) {
      y += quoted ? 6 : 14
      const symbolSize = quoted ? 24 : 32
      const font = quoted ? 19 : 25
      const gap = quoted ? 8 : 11
      const items = metrics.map(({ key, count }) => {
        const textWidth = Array.from(count).reduce(
          (w, c) => w + ((widths[c.charCodeAt(0) - 32] ?? 100) * font) / 100,
          0,
        )
        return { key, count, width: symbolSize + gap + textWidth }
      })
      const total = items.reduce((sum, a) => sum + a.width, 0)
      const scale = Math.min(1, width / (total + 18 * (items.length - 1)))
      const spacing = (width / scale - total) / Math.max(1, items.length - 1)
      let pos = 0

      for (const item of items) {
        symbol(item.key, x + pos * scale, y, symbolSize * scale)
        label(
          x + (pos + symbolSize + gap) * scale,
          y + ((symbolSize + font * 0.72) * scale) / 2,
          item.count,
          font * scale,
          item.key === "喜欢" ? theme.like : ink,
        )
        pos += item.width + spacing
      }

      y += Math.ceil(scale * symbolSize) + 12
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
        symbol(item.key, cursor, y - 19, 17)
        label(cursor + 22, y - 6, item.count, 14, muted)
        cursor += 36 + item.count.length * 8
      }
    }
    const bottom = y + padding - 4

    panel.h = bottom - top
    return bottom
  }
  let y = 20
  if (thread.missing) {
    label(24, y + 17, "更早的上文未展开 · x.com/i/status/" + thread.missing, 17, muted)
    y += 36
  }
  for (const p of thread.posts) y = (await post(p, y, 20)) + 20
  const height = Math.ceil(y)
  return { draw, height, points }
}
interface Options {
  resources?: ReturnType<typeof createResources>
  fonts?: ReturnType<typeof fontManager>
  blurSensitive?: boolean
}

export async function renderShare(
  thread: Thread,
  media: Map<string, string>,
  signal: AbortSignal,
  options: Options,
  includeCard: boolean,
  budget?: { slots: number; bytes: number },
) {
  signal.throwIfAborted()
  const engine = takumi(options.resources)
  try {
    const groups = await prepare(thread, media, engine, signal)
    const pictures: string[] = []
    if (budget) {
      const rows = [...groups.values()].slice(0, budget.slots)
      let remaining = budget.bytes
      for (const [i, { strips, rotate, naturalWidth: w, naturalHeight: h }] of rows.entries()) {
        signal.throwIfAborted()
        const limit = Math.floor(remaining / (rows.length - i))
        if (limit < 1024) break
        const source = strips[0]!.image.data
        // Preserve single images (including animated GIFs) unless the SDK requires shrinking.
        const data =
          strips.length === 1 && imageBytes(source) <= limit
            ? source
            : await fitCard(
                (720 * h) / w,
                Math.min(32000, Math.round(w)),
                signal,
                (width) =>
                  engine.stitch(
                    strips,
                    rotate,
                    width,
                    Math.max(1, Math.round((h * width) / w)),
                    width / w,
                    signal,
                  ),
                limit,
              )
        remaining -= imageBytes(data)
        pictures.push(data)
      }
    }
    if (!includeCard) return { pictures }
    const { draw, height, points } = await layoutCard(
      thread,
      media,
      engine,
      signal,
      options.blurSensitive,
      groups,
    )
    signal.throwIfAborted()
    const fonts = fontBuffers(points, options.fonts)
    await engine.fonts(fonts.fontBuffers, fonts.defaultFontFamily)
    const png = await fitCard(height, 1080, signal, (width) =>
      engine.encode(draw, width, height, signal),
    )
    return { pictures, png }
  } finally {
    engine.free()
  }
}

export async function card(
  thread: Thread,
  media: Map<string, string>,
  signal: AbortSignal,
  options: Options = {},
) {
  const result = await renderShare(thread, media, signal, options, true)
  return result.png!
}
