import type { Block, Post, Thread } from "./posts"

const css = `
*{box-sizing:border-box}
body{margin:0;width:720px;padding:36px;background:white;color:#17202a;font:21px/1.55 "Noto Sans CJK SC","Microsoft YaHei",Arial,sans-serif;overflow-wrap:anywhere;line-break:strict}
.author,.metrics,.who{display:flex;align-items:center}
article + article{border-top:1px solid #dde3e8;margin-top:24px;padding-top:24px}
.author{gap:14px;margin-bottom:16px}
.avatar{background:#edf1f4;color:#64717f;flex:none;width:52px;height:52px;display:grid;place-items:center;border-radius:50%;overflow:hidden;font-size:20px}
.avatar img{width:100%;height:100%;object-fit:cover}
.who{font-weight:600;gap:6px}
.who svg{width:18px;height:18px;flex:none}
.meta,.source,.reply,.tag,figcaption,.metrics,.missing{color:#64717f;font-size:15px;line-height:1.55}
.tag{margin-left:auto;flex:none}
.reply,.missing{margin-bottom:10px}
p{margin:0 0 10px;white-space:pre-wrap;min-height:1.55em}
.title,.heading{font-size:26px;font-weight:600;margin:16px 0 10px;line-height:1.45}
.aside,.code{color:#53606e;font-size:17px}
.code{font-family:monospace}
figure{margin:10px 0}
figure img{display:block;width:100%;height:auto;max-height:3200px;object-fit:contain}
figcaption{margin-top:8px;white-space:pre-wrap}
blockquote{margin:22px 0 20px;padding-left:21px;border-left:3px solid #dde3e8;font-size:19px}
blockquote .avatar{width:44px;height:44px}
.metrics{flex-wrap:wrap;gap:3px 16px;margin-top:16px}
.source{margin-top:4px}
`

const escape = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
const badge =
  '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="10" fill="#168cd8"/><path d="m5 10 3.5 3.5L15 6.5" stroke="white" stroke-width="2.2" fill="none"/></svg>'

export function documentHTML(thread: Thread, images: Map<string, string>) {
  function block(b: Block) {
    if ("text" in b) return `<p dir="auto" class="${b.style ?? ""}">${escape(b.text)}</p>`
    return b.pictures
      .map((p) => {
        const src = images.get(p.url)
        const caption = [p.label ? p.label + " · 预览" : "", !src ? "未能加载 " + p.url : "", p.alt]
          .filter(Boolean)
          .join(" · ")
        return `<figure>${src ? `<img src="${src}">` : ""}${caption ? `<figcaption dir="auto">${escape(caption)}</figcaption>` : ""}</figure>`
      })
      .join("")
  }
  function article(p: Post, tag: string): string {
    const avatar = images.get(p.avatar ?? "")
    const name = p.name || p.handle || "X"
    const date = Date.parse(p.date)
    const time = Number.isFinite(date)
      ? new Date(date).toISOString().slice(0, 19).replace("T", " ") + " UTC"
      : escape(p.date)
    return `<article>
      <div class="author">
        <div class="avatar">${avatar ? `<img src="${avatar}">` : escape(Array.from(name)[0]!)}</div>
        <div><div class="who">${escape(name)}${p.verified ? badge : ""}</div>
        <div class="meta">@${escape(p.handle)} · ${time}</div></div>
        ${tag ? `<div class="tag">${tag}</div>` : ""}
      </div>
      ${p.replyingTo ? `<div class="reply">回复 @${escape(p.replyingTo)}</div>` : ""}
      ${p.blocks.map(block).join("")}
      ${p.quote ? `<blockquote>${article(p.quote, "引用")}</blockquote>` : ""}
      ${p.stats.length ? `<div class="metrics">${p.stats.map(([k, v]) => `<span>${escape(v)} ${escape(k)}</span>`).join("")}</div>` : ""}
      <div class="source">x.com/${escape(p.handle || "i")}/status/${p.id}</div>
    </article>`
  }
  const count = thread.posts.length
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
  <style>${css}</style></head><body><main>
  ${thread.missing ? `<div class="missing">更早的上文未展开 · x.com/i/status/${thread.missing}</div>` : ""}
  ${thread.posts.map((p, i) => article(p, count === 1 ? "" : i === count - 1 ? "分享帖" : String(i + 1))).join("")}
  </main></body></html>`
}

export const layout = `(async () => {
  await document.fonts.ready
  await Promise.all(Array.from(document.images, img => img.decode().catch(() => {
    img.replaceWith(document.createTextNode("图片解码失败"))
  })))
  return Math.ceil(document.body.getBoundingClientRect().height)
})()`
