import type { Block, Post, Thread } from "./posts"
import { caption, maskThread } from "./mask"

import { theme, icon, footer } from "./style"

const css = `
*{box-sizing:border-box}
body{margin:0;width:720px;padding:20px;background:${theme.canvas};color:${theme.text};font:26px/1.42 "Noto Sans CJK SC","Microsoft YaHei",Arial,sans-serif;overflow-wrap:anywhere;line-break:strict}
article{background:${theme.panel};border:2px solid ${theme.border};border-radius:30px;padding:27px 21px 17px}
article+article{margin-top:20px}
.author,.metrics,.who,.metrics span{display:flex;align-items:center}
.author{gap:14px;margin-bottom:18px}
.avatar{background:${theme.border};flex:none;width:82px;height:82px;display:grid;place-items:center;border-radius:12px;overflow:hidden;font-size:30px}
.avatar img{width:100%;height:100%;object-fit:cover}
.identity{min-width:0;flex:1;font:27px/1.35 Arial,"Microsoft YaHei",sans-serif}
.who{font-size:28px;font-weight:600;gap:7px}
.who svg{width:21px;height:21px;flex:none}
.brand{width:54px;height:54px;flex:none;margin-right:12px}
.handle,.source,.reply,figcaption,.missing,.aside{color:${theme.muted}}
.reply,.missing,.aside{font-size:18px;margin-bottom:12px}
.reply{display:flex;align-items:center;gap:6px}
.reply svg{width:18px;height:18px;flex:none}
p{margin:0 0 12px;white-space:pre-wrap;min-height:1.42em}
.title,.heading{font-size:30px;font-weight:600}
.code{font-family:monospace}
figure{margin:20px 0 10px}
.photo{position:relative;width:100%;max-width:100%;border-radius:26px;overflow:hidden;margin:auto}
.photo img{display:block;width:100%;height:auto;max-height:3200px;object-fit:contain}
.photo::after{content:"";position:absolute;inset:0;border:1px solid ${theme.border};border-radius:inherit}
figcaption{font-size:17px;margin-top:8px;white-space:pre-wrap}
blockquote{margin:20px 0 10px;font-size:22px}
blockquote article{padding:16px 16px 12px;background:${theme.inset};border-radius:22px}
blockquote .avatar{width:56px;height:56px}
blockquote .author{margin-bottom:12px}
blockquote .identity{font-size:20px}
blockquote .who{font-size:21px}
blockquote .brand{width:35px;height:35px}
.metrics{font:25px/1.25 Arial,sans-serif;flex-wrap:wrap;justify-content:space-between;gap:12px;margin:24px 0 12px}
.metrics span{gap:11px}
.metrics svg{width:32px;height:32px}
.metrics .like{color:${theme.like}}
blockquote .metrics{font-size:19px;margin-top:16px}
blockquote .metrics svg{width:24px;height:24px}
.source,.source span{display:flex;align-items:center;gap:5px}
.source{font-size:14px;line-height:1.4;white-space:pre-wrap;flex-wrap:wrap;gap:5px 14px}
.source svg{width:17px;height:17px}
.source .link{margin-right:auto}
blockquote .source{font-size:13px}
`

const escape = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
const badge =
  '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="10" fill="#168cd8"/><path d="m5 10 3.5 3.5L15 6.5" stroke="white" stroke-width="2.2" fill="none"/></svg>'

export function documentHTML(input: Thread, images: Map<string, string>) {
  const thread = maskThread(input)
  function block(b: Block) {
    if ("text" in b) return `<p dir="auto" class="${b.style ?? ""}">${escape(b.text)}</p>`
    return b.pictures
      .map((p) => {
        const src = images.get(p.url)
        const description = caption(p, !!src)
        return `<figure>${src ? `<div class="photo"><img src="${src}"></div>` : ""}${description ? `<figcaption dir="auto">${escape(description)}</figcaption>` : ""}</figure>`
      })
      .join("")
  }
  function article(p: Post): string {
    const avatar = images.get(p.avatar ?? "")
    const name = p.name || p.handle || "X"
    const { metrics, info, extra } = footer(p)
    return `<article>
      <div class="author">
        <div class="avatar">${avatar ? `<img src="${avatar}">` : escape(Array.from(name)[0]!)}</div>
        <div class="identity"><div class="who">${escape(name)}${p.verified ? badge : ""}</div>
        <div class="handle">@${escape(p.handle)}</div></div>
        <svg class="brand" viewBox="0 0 24 24">${icon("x")}</svg>
      </div>
      ${p.replyingTo ? `<div class="reply"><svg viewBox="0 0 24 24">${icon("replyTo")}</svg>@${escape(p.replyingTo)}</div>` : ""}
      ${p.blocks.map(block).join("")}
      ${p.quote ? `<blockquote>${article(p.quote)}</blockquote>` : ""}
      ${metrics.length ? `<div class="metrics">${metrics.map(({ key, count }) => `<span class="${key === "喜欢" ? "like" : ""}"><svg viewBox="0 0 24 24">${icon(key)}</svg>${escape(count)}</span>`).join("")}</div>` : ""}
      <div class="source"><div class="link">${escape(info)}</div>${extra.map(({ key, count }) => `<span><svg viewBox="0 0 24 24">${icon(key)}</svg>${escape(count)}</span>`).join("")}</div>
    </article>`
  }
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
  <style>${css}</style></head><body><main>
  ${thread.missing ? `<div class="missing">更早的上文未展开 · x.com/i/status/${thread.missing}</div>` : ""}
  ${thread.posts.map(article).join("")}
  </main></body></html>`
}

export const layout = `(async () => {
  await document.fonts.ready
  await Promise.all(Array.from(document.images, img => img.decode().catch(() => {
    img.replaceWith(document.createTextNode("图片解码失败"))
  })))
  return Math.ceil(document.body.getBoundingClientRect().height)
})()`
