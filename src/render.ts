import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { gunzipSync } from "node:zlib"
import { initWasm, Resvg } from "@resvg/resvg-wasm"
import { imageSize } from "image-size"
import { render } from "./browser"
import { documentHTML } from "./card"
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
function wrap(text: string, width: number, size: number) {
  const lines: string[] = []
  for (const paragraph of text.replaceAll("\t", "    ").split(/\r?\n/)) {
    let line = "",
      units = 0
    for (const char of paragraph) {
      const advance = widths[char.codePointAt(0)! - 32] ?? 100
      if ((units + advance) * size > width * 97) {
        lines.push(line)
        line = ""
        units = 0
      }
      line += char
      units += advance
    }
    lines.push(line)
  }
  return lines
}
function label(x: number, y: number, text: string, size: number, color: string) {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" xml:space="preserve">${xml(text)}</text>`
}
function bitmap(data: string, x: number, y: number, w: number, h: number) {
  return `<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" xlink:href="${data}"/>`
}
export function paginate(thread: Thread, media: Map<string, string>) {
  const pages: { body: string; height: number }[] = []
  let y = 108,
    body = "",
    left = 52
  const ink = "#112235",
    muted = "#52677e",
    blue = "#0878b7"
  function cut() {
    pages.push({ body, height: y + 44 })
    y = 108
    body = ""
  }
  function reserve(height: number) {
    if (y + height > 1730 && body) cut()
  }
  function paragraph(text: string, size = 22, color = ink) {
    const lineHeight = Math.round(size * 1.55)
    for (const line of wrap(text, 668 - left, size)) {
      reserve(lineHeight)
      body += label(left, y + size, line, size, color)
      y += lineHeight
    }
    y += 9
  }
  function photo(p: Picture) {
    const data = media.get(p.url)
    let drawn = false
    if (data && /^data:image\/(jpeg|png|gif);base64,/.test(data)) {
      try {
        const dimensions = imageSize(Buffer.from(data.slice(data.indexOf(",") + 1), "base64"))
        const width = 668 - left
        if (dimensions.height * dimensions.width <= 20000000) {
          const height = Math.min(
            1160,
            Math.max(1, Math.round((width * dimensions.height) / dimensions.width)),
          )
          reserve(height)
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
    left = 52 + depth * 22
    reserve(140)
    const avatar = media.get(p.avatar ?? "")
    const x = left
    if (avatar) body += bitmap(avatar, x, y, 52, 52)
    else
      body +=
        `<circle cx="${x + 26}" cy="${y + 26}" r="26" fill="#eaf5fd"/>` +
        label(x + 15, y + 34, Array.from(p.name || p.handle || "X")[0]!, 22, blue)
    left += 66
    paragraph([tag, p.name, p.verified ? "✓" : ""].filter(Boolean).join("  "), 22, ink)
    const date = Date.parse(p.date)
    const time = Number.isFinite(date)
      ? new Date(date).toISOString().slice(0, 19).replace("T", " ") + " UTC"
      : p.date
    paragraph("@" + p.handle + "  ·  " + time, 16, muted)
    left = x
    if (p.replyingTo) paragraph("回复 @" + p.replyingTo, 17, blue)
    for (const block of p.blocks) {
      if ("pictures" in block) block.pictures.forEach(photo)
      else
        paragraph(
          block.text,
          block.style === "heading" || block.style === "title"
            ? 27
            : block.style === "aside"
              ? 18
              : 22,
          block.style === "aside" ? muted : ink,
        )
    }
    if (p.quote) post(p.quote, "引用", depth + 1)
    left = x
    reserve(73)
    if (p.stats.length) paragraph(p.stats.map(([k, v]) => v + " " + k).join("    "), 16, muted)
    paragraph(`x.com/${p.handle || "i"}/status/${p.id}`, 16, blue)
    body += `<path d="M${x} ${y}H668" stroke="#dce7ef"/>`
    y += 22
  }
  if (thread.missing) paragraph("更早的上文未展开 · x.com/i/status/" + thread.missing, 17, muted)
  thread.posts.forEach((p, i) =>
    post(
      p,
      thread.posts.length === 1 ? "" : i === thread.posts.length - 1 ? "分享帖" : String(i + 1),
    ),
  )
  if (body) cut()
  return pages.map(
    (
      { body, height },
      i,
    ) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="720" height="${height}" font-family="Noto Sans SC">
    <rect width="720" height="${height}" fill="#e8eff5"/>
    <rect x="24" y="24" width="672" height="${height - 48}" rx="22" fill="white"/>
    <path d="M52 47h6l14 20h-6zM52 67l8-10M64 56l8-9" fill="none" stroke="#122133" stroke-width="2"/>
    ${label(86, 64, thread.posts.length > 1 ? "回复链 · " + thread.posts.length + " 帖" : "帖子详情", 18, ink)}
    ${label(590, 64, i + 1 + " / " + pages.length, 16, muted)}
    <path d="M24 86H696" stroke="#dce7ef"/>${body}</svg>`,
  )
}

export async function* cards(thread: Thread, media: Map<string, string>, signal: AbortSignal) {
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
    let sent = false
    try {
      for await (const image of render(documentHTML(thread, media), signal)) {
        sent = true
        yield image
      }
      return
    } catch (error) {
      if (sent || signal.aborted) throw error
    }
  }
  ready ??= initWasm(asset("resvg.wasm.gz"))
  await ready
  font ??= asset("NotoSansSC.ttf.gz")
  for (const page of paginate(thread, media)) {
    signal.throwIfAborted()
    const source = new Resvg(page, {
      font: { fontBuffers: [font], defaultFontFamily: "Noto Sans SC" },
      fitTo: { mode: "width", value: 900 },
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
    yield "data:image/png;base64," + Buffer.from(png).toString("base64")
  }
}
