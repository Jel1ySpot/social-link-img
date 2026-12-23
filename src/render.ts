import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { gunzipSync } from "node:zlib"
import { initWasm, Resvg } from "@resvg/resvg-wasm"
import { imageSize } from "image-size"
import { render } from "./browser"
import { documentHTML } from "./card"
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
function label(x: number, y: number, text: string, size: number, color: string) {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" xml:space="preserve">${xml(text)}</text>`
}
function bitmap(data: string, x: number, y: number, w: number, h: number) {
  return `<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" xlink:href="${data}"/>`
}
export function svgCard(thread: Thread, media: Map<string, string>) {
  const margin = 36,
    right = 720 - margin
  let y = margin,
    body = "",
    left = margin,
    avatarId = 0
  const ink = "#17202a",
    muted = "#64717f",
    rule = "#dde3e8"
  function paragraph(text: string, size = 21, color = ink, gap = 10) {
    const lineHeight = Math.round(size * 1.55)
    for (const line of wrap(text, right - left, size)) {
      if (line) body += label(left, y + size, line, size, color)
      y += line ? lineHeight : Math.ceil(size * 0.8)
    }
    y += gap
  }
  function photo(p: Picture) {
    const data = media.get(p.url)
    let drawn = false
    if (data && /^data:image\/(jpeg|png|gif);base64,/.test(data)) {
      try {
        const dimensions = imageSize(Buffer.from(data.slice(data.indexOf(",") + 1), "base64"))
        const width = right - left
        if (dimensions.height * dimensions.width <= 20000000) {
          const height = Math.min(
            3200,
            Math.max(1, Math.round((width * dimensions.height) / dimensions.width)),
          )
          body += bitmap(data, left, y, width, height)
          y += height + 10
          drawn = true
        }
      } catch {
        /* Preserve the link and alt text for unavailable previews. */
      }
    }
    const details = [
      p.label ? p.label + " · 预览" : "",
      !drawn ? "未能加载 " + p.url : "",
      p.alt,
    ].filter(Boolean)
    if (details.length) paragraph(details.join(" · "), 17, muted)
  }
  function post(p: Post, tag: string, depth = 0) {
    const x = margin + depth * 24
    const top = y
    const avatar = media.get(p.avatar ?? "")
    const name = p.name || p.handle || "X"
    const side = depth ? 44 : 52
    const circle = `<circle cx="${x + side / 2}" cy="${y + side / 2}" r="${side / 2}"/>`
    if (avatar) {
      const clip = "avatar" + avatarId++
      body += `<defs><clipPath id="${clip}">${circle}</clipPath></defs><g clip-path="url(#${clip})">${bitmap(avatar, x, y, side, side)}</g>`
    } else {
      body +=
        `<g fill="#edf1f4">${circle}</g>` +
        label(x + side / 2 - 10, y + side / 2 + 7, Array.from(name)[0]!, 20, muted)
    }
    left = x + side + 14
    paragraph(
      [tag, name, p.verified ? "✓" : ""].filter(Boolean).join("  "),
      depth ? 18 : 21,
      ink,
      0,
    )
    const date = Date.parse(p.date)
    const time = Number.isFinite(date)
      ? new Date(date).toISOString().slice(0, 19).replace("T", " ") + " UTC"
      : p.date
    paragraph("@" + p.handle + "  ·  " + time, 15, muted, 16)
    left = x
    if (p.replyingTo) paragraph("回复 @" + p.replyingTo, 16, muted)
    for (const block of p.blocks) {
      if ("pictures" in block) block.pictures.forEach(photo)
      else
        paragraph(
          block.text,
          block.style === "heading" || block.style === "title"
            ? 26
            : block.style === "aside"
              ? 17
              : depth
                ? 19
                : 21,
          block.style === "aside" ? muted : ink,
        )
    }
    if (p.quote) {
      y += 12
      post(p.quote, "引用", depth + 1)
      y += 14
    }
    left = x
    y += 6
    if (p.stats.length) paragraph(p.stats.map(([k, v]) => v + " " + k).join("    "), 15, muted, 3)
    paragraph(`x.com/${p.handle || "i"}/status/${p.id}`, 15, muted, 0)
    if (depth) body += `<path d="M${x - 22} ${top}V${y}" stroke="${rule}" stroke-width="3"/>`
  }
  if (thread.missing) paragraph("更早的上文未展开 · x.com/i/status/" + thread.missing, 16, muted)
  thread.posts.forEach((p, i) => {
    if (i) {
      y += 24
      body += `<path d="M${margin} ${y}H${right}" stroke="${rule}"/>`
      y += 24
    }
    post(
      p,
      thread.posts.length === 1 ? "" : i === thread.posts.length - 1 ? "分享帖" : String(i + 1),
    )
  })
  const height = y + margin
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="720" height="${height}" font-family="Noto Sans SC">
    <rect width="720" height="${height}" fill="white"/>${body}</svg>`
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
