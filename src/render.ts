import { unpack } from "./assets"
import { characters, emoji, graphic } from "./emoji"
import { fontBuffers, type fontManager } from "./fonts"
import { mask, maskThread } from "./mask"
import { CardError, mediaUrls } from "./x"
import { initWasm, Resvg } from "@resvg/resvg-wasm"
import { imageSize } from "image-size"
import { canJoin } from "./edges"
import { theme, icon, footer } from "./style"
import { fitCard } from "./size"
import type { Picture, Post, Thread } from "./posts"

let ready: Promise<void> | undefined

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
function textRun(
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
function measureImage(data?: string) {
  try {
    if (!data || !/^data:image\/(jpeg|png|gif);base64,/.test(data)) throw Error()
    const bytes = Buffer.from(data.slice(data.indexOf(",") + 1), "base64")
    const { width, height, type } = imageSize(bytes)
    const complete =
      (type === "jpg" && bytes.lastIndexOf(Buffer.from([255, 217])) > 0) ||
      (type === "png" && bytes.lastIndexOf("IEND") > 0) ||
      (type === "gif" && bytes.at(-1) === 0x3b)
    if (!complete || !(width > 0 && height > 0) || width * height > 20000000) throw Error()
    return { data, width, height }
  } catch {
    throw new CardError("图片无效、格式不支持或尺寸过大，未生成卡片。")
  }
}

export async function svgCard(input: Thread, media: Map<string, string>, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const measured = new Map<string, ReturnType<typeof measureImage>>()
  for (const url of mediaUrls(input)) measured.set(url, measureImage(media.get(url)))
  ready ??= initWasm(unpack("resvg.wasm.gz"))
  await ready
  signal?.throwIfAborted()
  const thread = maskThread(input)
  const { text: ink, muted } = theme
  let clipId = 0
  const points = new Set<number>()
  const symbols = new Map<string, string>()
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
    for (const c of text) if (c.codePointAt(0)! > 127) points.add(c.codePointAt(0)!)
    if (!matches.length) return textRun(x, y, text, size, color, anchor, bold)
    let cursor = anchor === "middle" ? x - size / 2 : x
    let result = "",
      start = 0
    function append(str: string) {
      if (!str) return
      result += textRun(cursor, y, str, size, color, "start", bold)
      for (const c of str) cursor += ((widths[c.codePointAt(0)! - 32] ?? 100) * size) / 100
    }
    for (const m of matches) {
      append(text.slice(start, m.indices[0]))
      const body = graphic(m.url)
      if (body) {
        const id = "emoji-" + m.url
        if (!symbols.has(id)) symbols.set(id, '<g id="' + id + '">' + body + "</g>")
        result +=
          '<use xlink:href="#' +
          id +
          '" transform="translate(' +
          cursor +
          " " +
          (y - size * 0.85) +
          ") scale(" +
          size / 36 +
          ')"/>'
        cursor += size
      } else append(m.text)
      start = m.indices[1]
    }
    append(text.slice(start))
    return result
  }

  function bitmap(
    images: { data: string; width: number }[],
    x: number,
    y: number,
    w: number,
    h: number,
    mode: "avatar" | "photo" | "rotate" = "photo",
  ) {
    const avatar = mode === "avatar"
    const rotated = mode === "rotate"
    const imageHeight = rotated ? w : h
    let left = rotated ? 0 : x
    const top = rotated ? 0 : y
    let content = ""
    for (const { data, width } of images) {
      content += `<image x="${left}" y="${top}" width="${width}" height="${imageHeight}" preserveAspectRatio="${avatar ? "xMidYMid slice" : "xMidYMid meet"}" xlink:href="${data}"/>`
      left += width
    }
    if (rotated) content = `<g transform="translate(${x + w} ${y}) rotate(90)">${content}</g>`
    const id = "clip" + clipId++
    const r = Math.min(avatar ? 12 : 26, w / 2, h / 2)
    const frame = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`
    const edge = avatar
      ? ""
      : `<rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx="${r - 0.5}" fill="none" stroke="${theme.border}" stroke-width="1"/>`
    return `<defs><clipPath id="${id}">${frame}</clipPath></defs>
      <g clip-path="url(#${id})">${content}</g>${edge}`
  }

  function post(p: Post, top: number, margin: number, quoted = false) {
    const padding = quoted ? 18 : 23
    const x = margin + padding,
      width = 720 - 2 * x
    const side = quoted ? 56 : 82,
      mark = quoted ? 35 : 54
    const name = p.name || p.handle || "X"
    const avatar = p.avatar && measured.get(p.avatar)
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
    // Decide once per post. Never combine a matching subset of a mixed gallery.
    const pictures = p.blocks.flatMap((block) => ("pictures" in block ? block.pictures : []))
    const join = canJoin(
      pictures.map((pic) => measured.get(pic.url)!),
      signal,
    )
    function photos(row: Picture[]) {
      const items = row.map((pic) => measured.get(pic.url)!)
      // Each edge was compared at equal height. Match that geometry without stretching.
      const tallest = items.reduce((max, d) => Math.max(max, d.height), 0)
      const strips = items.map((d) => ({ data: d.data, width: (d.width * tallest) / d.height }))
      const total = strips.reduce((sum, d) => sum + d.width, 0)
      const rotate = items.length > 1 && total * 9 > tallest * 20
      const [naturalWidth, naturalHeight] = rotate ? [tallest, total] : [total, tallest]
      const scale = Math.min(width / naturalWidth, 3200 / naturalHeight)
      const w = Math.max(1, naturalWidth * scale),
        h = Math.max(1, naturalHeight * scale)
      y += 8
      body += bitmap(
        strips.map((d) => ({ data: d.data, width: d.width * scale })),
        x + (width - w) / 2,
        y,
        w,
        h,
        rotate ? "rotate" : "photo",
      )
      y += h + 10
      for (const pic of row) if (pic.label) paragraph(mask(pic.label) + " · 预览", 17, muted)
    }

    const headerY = y
    if (avatar) body += bitmap([{ data: avatar.data, width: side }], x, y, side, side, "avatar")
    else
      body +=
        `<rect x="${x}" y="${y}" width="${side}" height="${side}" rx="12" fill="${theme.border}"/>` +
        label(x + side / 2, y + side / 2 + 10, characters(name)[0]!, 30, ink, "middle")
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
    if (p.replyingTo) {
      body += `<g transform="translate(${x} ${y + 3}) scale(0.75)">${icon("replyTo")}</g>`
      body += label(x + 24, y + 18, "@" + p.replyingTo, 18, muted)
      y += 38
    }
    for (const block of p.blocks) {
      if ("pictures" in block) {
        if (join) {
          if (block.pictures[0] === pictures[0]) photos(pictures)
        } else for (const picture of block.pictures) photos([picture])
      } else {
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
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="720" height="${height}">
    <defs>${Array.from(symbols.values()).join("")}</defs>
    <rect width="720" height="${height}" fill="${theme.canvas}"/>${body}</svg>`
  return { svg, height, points }
}

export async function card(
  thread: Thread,
  media: Map<string, string>,
  signal: AbortSignal,
  manager?: ReturnType<typeof fontManager>,
) {
  signal.throwIfAborted()
  const { svg, height, points } = await svgCard(thread, media, signal)
  signal.throwIfAborted()
  const font = fontBuffers(points, manager)
  return fitCard(height, 1080, signal, (width) => {
    const source = new Resvg(svg, {
      font,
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
