import { indexPosts, type Thread, type Post } from "./posts"
import { detailURL } from "./query"
import type { Values } from "../pi-bot/sdk"

export class CardError extends Error {}

export function session(values: Readonly<Values>) {
  const cookie = String(values.cookie ?? "")
    .trim()
    .replace(/^cookie:\s*/i, "")
  const auth = String(values.auth ?? "")
    .trim()
    .replace(/^authorization:\s*/i, "")
    .replace(/^bearer\s+/i, "")
  const csrf =
    String(values.xcsrf ?? "")
      .trim()
      .replace(/^x-csrf-token:\s*/i, "") || cookie.match(/(?:^|;\s*)ct0=([^;\s]+)/)?.[1]
  if (!/(?:^|;\s*)auth_token=[^;\s]+/.test(cookie) || /[^\x20-\x7e]/.test(cookie))
    throw new CardError("请检查 X 会话 Cookie，需包含 auth_token。")
  if (!/^[\x21-\x7e]+$/.test(auth)) throw new CardError("请检查 Authorization。")
  if (!csrf || !/^[\x21-\x7e]+$/.test(csrf))
    throw new CardError("请填写 X-CSRF-Token 或在 Cookie 中提供 ct0。")
  const authorization = "Bearer " + auth
  return {
    cookie,
    authorization,
    "x-csrf-token": csrf,
    "x-twitter-active-user": "yes",
    "x-twitter-auth-type": "OAuth2Session",
    "x-twitter-client-language": "zh-cn",
  }
}

export async function readBytes(res: Response, max: number) {
  const reader = res.body?.getReader()
  if (!reader) throw Error("无响应体")
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    if (Number(res.headers.get("content-length")) > max) throw Error("响应过大")
    while (true) {
      const { value, done } = await reader.read()
      if (done) return Buffer.concat(chunks, size)
      size += value.byteLength
      if (size > max) throw Error("响应过大")
      chunks.push(value)
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
}

export const sharePattern =
  /(?<![\w./@%?=&-])(?:https?:\/\/)?(?:(?:www|mobile)\.)?x\.com\/(?:[a-z0-9_]{1,15}\/status(?:es)?|i\/web\/status)\/([1-9]\d{0,19})(?![\w-])(?:\/(?:photo|video)\/\d+)?\/?(?:[?#][a-z0-9_~%&=+.:/?#-]*)?/gi

function referer(id: string, link?: string) {
  const match = link?.matchAll(sharePattern).next().value
  if (!match || match[0] !== link || match[1] !== id) return "https://x.com/i/status/" + id
  return /^https?:\/\//i.test(link) ? link : "https://" + link
}

export async function detail(
  fetch: typeof globalThis.fetch,
  values: Readonly<Values>,
  id: string,
  signal: AbortSignal,
  link?: string,
) {
  const headers = session(values)
  const url = detailURL(id, String(values.queryId || "").trim() || undefined)
  const res = await fetch(url, {
    method: "GET",
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(18000)]),
    headers: {
      ...headers,
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
      accept: "*/*",
      "accept-language": "zh-CN,zh;q=0.9,zh-TW;q=0.8",
      "cache-control": "no-cache",
      "content-type": "application/json",
      pragma: "no-cache",
      priority: "u=1, i",
      referer: referer(id, link),
    },
  })
  if (!res.ok) {
    await res.body?.cancel()
    if (res.status === 401 || res.status === 403)
      throw new CardError("X 会话不可用，请检查 Cookie、Authorization、X-CSRF-Token 或访问权限。")
    if (res.status === 429) throw new CardError("X 请求过于频繁，请稍后再试。")
    if (res.status === 404)
      throw new CardError("X TweetDetail 返回 HTTP 404。请核对帖子链接、查询 ID 和会话。")
    throw new CardError("X 请求失败，HTTP " + res.status)
  }
  const data = JSON.parse((await readBytes(res, 12 * 1024 * 1024)).toString("utf8"))
  const index = indexPosts(data)
  if (!index.has(id)) throw new CardError("X 未返回可分享的帖子，请检查链接、会话或可见范围。")
  return index
}

function imageRequests(url: URL) {
  if (url.pathname.startsWith("/profile_images/")) {
    const fallback = url.href
    url.pathname = url.pathname.replace(
      /_(normal|mini|bigger|48x48|73x73|96x96|200x200)(?=\.[a-z0-9]+$|$)/i,
      "_400x400",
    )
    return url.href === fallback ? [fallback] : [url.href, fallback]
  }
  if (url.pathname.startsWith("/media/") || url.pathname.startsWith("/article_images/")) {
    url.pathname = url.pathname.replace(/:(?:orig|large|medium|small|thumb)$/i, "")
    url.searchParams.set("name", "large")
  }
  return [url.href]
}

export function mediaUrls(thread: Thread) {
  const urls = new Set<string>()
  function collect(post: Post) {
    for (const block of post.blocks)
      if ("pictures" in block) for (const p of block.pictures) urls.add(p.url)
    if (post.quote) collect(post.quote)
    if (post.avatar) urls.add(post.avatar)
  }
  thread.posts.forEach(collect)
  return urls
}

// Images are fetched independently, without Cookie, Authorization or cross-host redirects.
export async function images(fetch: typeof globalThis.fetch, thread: Thread, signal: AbortSignal) {
  const urls = mediaUrls(thread)
  const results = new Map<string, string>()
  const queue = urls.values()
  const MiB = 1024 * 1024
  let remaining = 32 * MiB
  async function worker() {
    for (const original of queue) {
      signal.throwIfAborted()
      if (remaining <= 0) break
      if (!URL.canParse(original)) continue
      const url = new URL(original)
      if (url.origin !== "https://pbs.twimg.com" || url.username || url.password) continue
      for (const href of imageRequests(url)) {
        try {
          const res = await fetch(href, {
            redirect: "error",
            signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
          })
          const type = res.headers.get("content-type")?.split(";")[0]?.toLowerCase()
          if (!res.ok || !type || !/^image\/(jpeg|png|gif)$/.test(type)) {
            await res.body?.cancel()
            continue
          }
          const bytes = await readBytes(res, Math.min(8 * MiB, remaining))
          if (!bytes.length || bytes.length > remaining) continue
          remaining -= bytes.length
          results.set(original, `data:${type};base64,${bytes.toString("base64")}`)
          break
        } catch {
          signal.throwIfAborted()
        }
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  signal.throwIfAborted()
  if (results.size !== urls.size) throw new CardError("图片加载失败，未生成卡片。")
  return results
}
