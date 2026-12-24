import { CardError, readBytes, biliHeaders } from "./media"
import type { Block, Post } from "./posts"

export type VideoTarget = { id: string; page: number }
const bv = /^BV[a-zA-Z0-9]{10}$/i
const av = /^av[1-9]\d{0,18}$/i
const shortHost = /^(?:b23\.tv|bili(?:22|23|33|2233)\.cn)$/
const videoHost = /^(?:(?:www|m)\.)?bilibili\.com$/
const pattern =
  /(?<![\w./@%?=&-])(?:(?:https?:\/\/)?(?:(?:(?:www|m)\.)?bilibili\.com\/video\/(?:BV[a-z0-9]{10}|av[1-9]\d{0,18})|(?:b23\.tv|bili(?:22|23|33|2233)\.cn)\/[a-z0-9]{1,64})\/?(?:[?#][a-z0-9_~%&=+.:/?#-]*)?|BV[a-z0-9]{10}|av[1-9]\d{0,18})(?![\w/@-])/gi

function videoId(id: string) {
  if (bv.test(id)) return "BV" + id.slice(2)
  if (av.test(id)) return "av" + id.slice(2)
}

function pageNumber(params: URLSearchParams) {
  const p = params.get("p") ?? ""
  return /^[1-9]\d{0,4}$/.test(p) ? Number(p) : 1
}

function parseUrl(url: URL): VideoTarget | undefined {
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port)
    return
  const page = pageNumber(url.searchParams)
  if (shortHost.test(url.hostname)) {
    const code = /^\/([a-zA-Z0-9]{1,64})\/?$/.exec(url.pathname)?.[1]
    if (code) return { id: videoId(code) ?? url.hostname + "/" + code, page }
  } else if (videoHost.test(url.hostname)) {
    const raw = /^\/video\/([^/]+)\/?$/i.exec(url.pathname)?.[1]
    const id = raw && videoId(raw)
    if (id) return { id, page }
  }
}

export function* videoLinks(text: string) {
  for (const match of text.matchAll(pattern)) {
    const raw = match[0].replace(/[.:?]+$/, "")
    const id = videoId(raw)
    const target = id
      ? { id, page: 1 }
      : parseUrl(new URL(/^https?:/i.test(raw) ? raw : "https://" + raw))
    if (target) yield { ...target, index: match.index, raw }
  }
}

function decode(value: string) {
  let text = value.trim()
  for (let i = 0; i < 3; i++) {
    const prev = text
    text = text
      .replace(/\\\//g, "/")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;|&#34;/gi, '"')
      .replace(/&#x2f;|&#47;/gi, "/")
    if (/^https?%|^%7b|^%22|^pages%|^%25/i.test(text)) {
      try {
        text = decodeURIComponent(text)
      } catch {
        break
      }
    }
    if (text === prev) break
  }
  return text
}

// QQ may supply a JSON string, a stringified JSON object, or an XML share.
export function fromCard(kind: string, data: Record<string, string>): VideoTarget | undefined {
  if (!["onebot:json", "onebot:xml", "onebot:share"].includes(kind)) return
  const raw = data.data ?? ""
  if (raw.length > 256 * 1024) return
  const candidates: VideoTarget[] = []
  function link(value: string) {
    const text = decode(value).replace(/^\/\//, "https://")
    const page = /^\/?pages\/video\/video(?:\.html)?\?([^#]+)/i.exec(text)
    if (page) {
      const params = new URLSearchParams(page[1])
      const id = videoId(params.get("bvid") || "av" + (params.get("avid") || params.get("aid")))
      if (id)
        candidates.push({
          id,
          page: pageNumber(params),
        })
      return
    }
    for (const { id, page } of videoLinks(text)) candidates.push({ id, page })
  }
  function scan(value: unknown, depth: number) {
    if (!value || depth > 8) return
    if (typeof value === "string") {
      const s = value.trim()
      if (!/^(?:[{"\[]|%7b|%22|%25|&quot;)/i.test(s)) return
      try {
        scan(JSON.parse(s), depth + 1)
      } catch {
        const plain = decode(s)
        if (plain !== s) scan(plain, depth + 1)
      }
    } else if (typeof value === "object") {
      for (const [key, item] of Object.entries(value)) {
        if (
          typeof item === "string" &&
          /^(?:qqdocurl|jumpurl|url|bvid|pagepath|path|href)$/i.test(key)
        )
          link(item)
        else scan(item, depth + 1)
      }
    }
  }
  if (kind === "onebot:xml") {
    for (const match of decode(raw).matchAll(
      /\b(?:url|jumpurl|qqdocurl|href)\s*=\s*(["'])(.*?)\1/gi,
    ))
      link(match[2]!)
  } else scan(data, 0)
  // A mini program usually repeats the same video across multiple fields.
  return (
    candidates.find((t) => t.page > 1 && videoId(t.id)) ??
    candidates.find((t) => videoId(t.id)) ??
    candidates[0]
  )
}

export async function resolveVideo(
  fetch: typeof globalThis.fetch,
  target: VideoTarget,
  signal: AbortSignal,
) {
  let current = target
  for (let i = 0; i < 3 && !videoId(current.id); i++) {
    signal.throwIfAborted()
    const url = new URL("https://" + current.id)
    if (!shortHost.test(url.hostname) || parseUrl(url)?.id !== current.id) break
    const res = await fetch(url.href, {
      headers: biliHeaders,
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      redirect: "manual",
    })
    await res.body?.cancel()
    const location = res.headers.get("location")
    if (
      ![301, 302, 303, 307, 308].includes(res.status) ||
      !location ||
      !URL.canParse(location, url)
    )
      break
    const next = parseUrl(new URL(location, url))
    if (!next || next.id === current.id) break
    current = { id: next.id, page: current.page > 1 ? current.page : next.page }
  }
  if (!videoId(current.id)) throw new CardError("短链接未指向可预览的 B 站视频。")
  return current
}

function clock(seconds: number) {
  if (!Number.isSafeInteger(seconds) || seconds < 1) return ""
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60].map((n) => String(n).padStart(2, "0"))
  if (seconds >= 3600) parts.unshift(String(Math.floor(seconds / 3600)))
  return parts.join(":")
}

function image(value: unknown) {
  if (typeof value === "string")
    return value.replace(/^http:\/\//i, "https://").replace(/^\/\//, "https://")
}

export async function videoDetail(
  fetch: typeof globalThis.fetch,
  { id, page }: VideoTarget,
  signal: AbortSignal,
): Promise<Post> {
  const query = bv.test(id) ? "bvid=" + id : av.test(id) ? "aid=" + id.slice(2) : null
  if (!query) throw new CardError("无效的视频号。")
  const res = await fetch("https://api.bilibili.com/x/web-interface/view?" + query, {
    headers: biliHeaders,
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  })
  if (!res.ok) {
    await res.body?.cancel()
    throw new CardError("视频详情请求失败，HTTP " + res.status, res.status)
  }
  const { code, data: v } = JSON.parse((await readBytes(res, 2 * 1024 * 1024)).toString("utf8"))
  if (
    code !== 0 ||
    typeof v?.bvid !== "string" ||
    !bv.test(v.bvid) ||
    (bv.test(id) ? v.bvid !== id : String(v.aid) !== id.slice(2)) ||
    typeof v.title !== "string" ||
    !v.title.trim()
  )
    throw new CardError("视频不可用或 B 站未返回公开详情。")
  const pages = Array.isArray(v.pages) ? v.pages : []
  const part = pages[page - 1]
  if (page > 1 && !part) throw new CardError("视频分 P 不存在。")
  const cover = image(v.pic)
  if (!cover) throw new CardError("未找到视频封面。")
  const blocks: Block[] = [{ text: v.title, style: "title" }]
  if (pages.length > 1)
    blocks.push({
      text:
        "P" +
        page +
        " / " +
        pages.length +
        (part?.part && part.part !== v.title ? "  ·  " + part.part : ""),
      style: "aside",
    })
  blocks.push({ pictures: [{ url: cover }] })
  if (typeof v.desc === "string" && v.desc.trim() && v.desc.trim() !== "-")
    blocks.push({ text: v.desc.trim() })
  const stats: Post["stats"] = []
  for (const [field, key] of Object.entries({
    view: "播放",
    danmaku: "弹幕",
    reply: "回复",
    like: "喜欢",
    coin: "投币",
    favorite: "收藏",
    share: "转帖",
  })) {
    const n = v.stat?.[field]
    if (/^\d+$/.test(String(n))) stats.push([key, String(n)])
  }
  const date = new Date(v.pubdate * 1000)
  return {
    id: v.bvid,
    video: { page, duration: clock(part?.duration ?? v.duration) },
    name: (typeof v.owner?.name === "string" && v.owner.name) || "哔哩哔哩",
    handle: String(v.owner?.mid ?? ""),
    avatar: image(v.owner?.face),
    verified: false,
    date: v.pubdate > 0 && Number.isFinite(date.getTime()) ? date.toISOString() : "",
    blocks,
    stats,
  }
}
