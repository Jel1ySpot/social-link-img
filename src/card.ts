import type { Block, Post, Thread } from "./posts"

const css = `
*{box-sizing:border-box}
body{margin:0;width:720px;padding:24px;background:#e8eff5;color:#122133;font:21px/1.55 "Noto Sans CJK SC","Microsoft YaHei",Arial,sans-serif;overflow-wrap:anywhere}
main{background:white;border-radius:22px;overflow:hidden;box-shadow:0 4px 16px #1a40620e}
header, .author, .metrics, .who, .gallery, .source{display:flex;align-items:center}
header{gap:13px;font-size:17px;font-weight:600;padding:19px 28px 17px;border-bottom:1px solid #e7edf2}
header svg{width:24px;height:24px}
#page{margin-left:auto;font-size:15px;font-weight:500;color:#597087;font-variant-numeric:tabular-nums}
#window{overflow:hidden}
#flow{padding:0 28px}
article{padding:24px 0}
article + article{border-top:1px solid #dbe4ee}
.author{gap:14px;margin-bottom:17px}
.avatar{background:#e8f3fc;color:#1478b7;flex:none;width:54px;height:54px;display:grid;place-items:center;border-radius:50%;overflow:hidden;font-size:24px;font-weight:bold}
.avatar img{width:100%;height:100%;object-fit:cover}
.who{font-weight:700;gap:6px;line-height:1.35}
.who svg{width:19px;height:19px;flex:none}
small,.meta,.source,.reply,figcaption{color:#597087;font-size:16px;line-height:1.55}
.tag{margin-left:auto;flex:none;color:#0775ba;background:#edf7ff;padding:4px 11px;border-radius:20px;font-size:15px;font-weight:600}
.reply{color:#087dbe;margin:-4px 0 10px}
p{margin:0;white-space:pre-wrap;min-height:1.55em;line-height:1.6}
p+p{margin-top:10px}
.title,.heading{font-size:29px;font-weight:700;margin:16px 0 10px;line-height:1.45}
.heading{font-size:24px}
.aside,.code{color:#344e68;background:#f3f7fb;border-radius:12px;font-size:18px;padding:12px 16px;margin:14px 0}
.code{font-family:monospace}
.gallery{gap:9px;margin:12px 0;align-items:stretch}
figure{margin:0;flex:1;min-width:0;position:relative;border-radius:14px;border:1px solid #e6ecf2;overflow:hidden;background:#f6f8fa;display:grid;place-items:center}
figure img{width:100%;height:auto;max-height:1160px;object-fit:contain;display:block}
figure span{position:absolute;bottom:10px;left:10px;color:white;background:#102334ce;border-radius:7px;padding:3px 9px;font-size:15px}
figcaption{margin:8px 0}
blockquote{margin:16px 0 0;padding:0 18px;border:1px solid #dbe4ee;border-radius:16px;font-size:19px}
blockquote article{padding:16px 0}
blockquote .avatar{width:40px;height:40px}
.metrics{flex-wrap:wrap;gap:5px 16px;font-size:15px;color:#52667a;margin-top:16px;padding-top:12px;border-top:1px solid #edf1f5}
.metrics span{white-space:nowrap}
.metrics b{color:#142a40;font-size:16px;font-weight:600;margin-right:4px}
.source{margin-top:9px;color:#137bb9;font-size:15px}
.missing{padding:16px 0 0;font-size:16px;color:#60758a}
`

const escape = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
const badge =
  '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="10" fill="#168cd8"/><path d="m5 10 3.5 3.5L15 6.5" stroke="white" stroke-width="2.2" fill="none"/></svg>'
const logo =
  '<svg viewBox="0 0 24 24"><path d="M2 2h6l14 20h-6zM2 22l8.3-9.6M13.7 10 21 2" fill="none" stroke="#121c28" stroke-width="2"/></svg>'

export function documentHTML(thread: Thread, images: Map<string, string>) {
  function block(b: Block) {
    if ("text" in b) return `<p dir="auto" class="${b.style ?? ""}">${escape(b.text)}</p>`
    let html = ""
    for (let i = 0; i < b.pictures.length; i += 2) {
      const row = b.pictures.slice(i, i + 2)
      html += '<div class="gallery atomic">'
      for (const p of row) {
        const src = images.get(p.url)
        if (src)
          html += `<figure><img src="${src}">${p.label ? `<span>${escape(p.label)} · 预览</span>` : ""}</figure>`
      }
      html += "</div>"
      row.forEach((p, n) => {
        const desc = [!images.has(p.url) ? "未能加载 " + p.url : "", p.alt]
          .filter(Boolean)
          .join("\n")
        if (desc)
          html += `<figcaption><p dir="auto">${i + n + 1} · ${escape(desc)}</p></figcaption>`
      })
    }
    return html
  }
  function article(p: Post, tag: string): string {
    const avatar = images.get(p.avatar ?? "")
    const name = p.name || p.handle || "X"
    const date = Date.parse(p.date)
    const time = Number.isFinite(date)
      ? new Date(date).toISOString().slice(0, 19).replace("T", " ") + " UTC"
      : escape(p.date)
    return `<article>
      <div class="author atomic">
        <div class="avatar">${avatar ? `<img src="${avatar}">` : escape(Array.from(name)[0]!)}</div>
        <div><div class="who">${escape(name)}${p.verified ? badge : ""}</div>
        <div class="meta">@${escape(p.handle)} · ${time}</div></div>
        ${tag ? `<div class="tag">${tag}</div>` : ""}
      </div>
      ${p.replyingTo ? `<div class="reply atomic">回复 @${escape(p.replyingTo)}</div>` : ""}
      ${p.blocks.map(block).join("")}
      ${p.quote ? `<blockquote>${article(p.quote, "引用")}</blockquote>` : ""}
      <div class="atomic">
        ${p.stats.length ? `<div class="metrics">${p.stats.map(([k, v]) => `<span><b>${escape(v)}</b>${escape(k)}</span>`).join("")}</div>` : ""}
        <div class="source">x.com/${escape(p.handle || "i")}/status/${p.id}</div>
      </div>
    </article>`
  }
  const count = thread.posts.length
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
  <style>${css}</style></head><body><main>
  <header>${logo}${count > 1 ? "回复链 · " + count + " 帖" : "帖子详情"}<div id="page"></div></header>
  <div id="window"><div id="flow">
  ${thread.missing ? `<div class="missing atomic">更早的上文未展开 · x.com/i/status/${thread.missing}</div>` : ""}
  ${thread.posts.map((p, i) => article(p, count === 1 ? "" : i === count - 1 ? "分享帖" : String(i + 1))).join("")}
  </div></div></main></body></html>`
}

// These expressions are executed only in the empty, network-disabled Chromium page.
// Break between actual rendered lines, preserving CJK, emoji, paragraphs and whole media rows.
export const layout = `(async () => {
  await document.fonts.ready
  await Promise.all(Array.from(document.images, img => img.decode().catch(() => {
    img.replaceWith(document.createTextNode("图片解码失败"))
  })))
  const flow=document.querySelector("#flow")
  const base=flow.getBoundingClientRect().top
  const breaks=[]
  let bottom=0
  for(const el of flow.querySelectorAll(".atomic,p")) {
    const range=document.createRange()
    range.selectNodeContents(el)
    const lines=el.matches("p") && el.textContent ? range.getClientRects() : [el.getBoundingClientRect()]
    for (const rect of lines) {
      const top=rect.top-base
      if(top>bottom) breaks.push(Math.round((top+bottom)/2))
      bottom=Math.max(bottom,rect.bottom-base)
    }
  }
  const cuts=[0]
  let start=0
  while(flow.offsetHeight-start>1680) {
    const end=breaks.findLast(y=>y<=start+1680)
    if(!end || end<=start) throw Error("page overflow")
    cuts.push(end)
    start=end
  }
  cuts.push(flow.offsetHeight)
  window.showPage=i=>{
    const box=document.querySelector("#window")
    box.style.height=(cuts[i+1]-cuts[i])+"px"
    box.style.marginTop=i?"18px":"0"
    box.style.marginBottom=i<cuts.length-2?"18px":"0"
    flow.style.transform="translateY(-"+cuts[i]+"px)"
    document.querySelector("#page").textContent=(i+1)+" / "+(cuts.length-1)
    return document.body.offsetHeight
  }
  return cuts.length-1
})()`
