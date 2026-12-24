import type { Post, Thread } from "./posts"

export const userAgent =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36"

export const biliHeaders = { "user-agent": userAgent, referer: "https://www.bilibili.com/" }

export class CardError extends Error {
  // Keep diagnostics separate from the user-facing reply and any upstream exception.
  constructor(
    message: string,
    readonly diagnostic?: number | "会话配置无效",
  ) {
    super(message)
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

export function mediaUrls(thread: Thread, avatars = true) {
  const urls = new Set<string>()
  function collect(post: Post) {
    for (const block of post.blocks)
      if ("pictures" in block) for (const p of block.pictures) urls.add(p.url)
    if (post.quote) collect(post.quote)
    if (avatars && post.avatar) urls.add(post.avatar)
  }
  thread.posts.forEach(collect)
  return urls
}

// Images are fetched independently, without Cookie, Authorization or cross-host redirects.
export async function images(
  fetch: typeof globalThis.fetch,
  thread: Thread,
  signal: AbortSignal,
  avatars = true,
) {
  const urls = mediaUrls(thread, avatars)
  const video = thread.posts[0]?.video
  const results = new Map<string, string>()
  const queue = urls.values()
  let failedStatus: number | undefined
  const MiB = 1024 * 1024
  let remaining = 32 * MiB
  async function worker() {
    for (const original of queue) {
      signal.throwIfAborted()
      if (remaining <= 0) break
      if (!URL.canParse(original)) continue
      const url = new URL(original)
      if (url.username || url.password) continue
      if (
        video
          ? !/^https:\/\/i\d+\.hdslb\.com$/.test(url.origin)
          : url.origin !== "https://pbs.twimg.com"
      )
        continue
      let status: number | undefined
      for (const href of video ? [url.href] : imageRequests(url)) {
        status = undefined
        try {
          const res = await fetch(href, {
            redirect: "error",
            ...(video ? { headers: biliHeaders } : {}),
            signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
          })
          const type = res.headers.get("content-type")?.split(";")[0]?.toLowerCase()
          if (!res.ok || !type || !/^image\/(jpeg|png|gif)$/.test(type)) {
            if (!res.ok) status = res.status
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
      if (!results.has(original)) failedStatus ??= status
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  signal.throwIfAborted()
  if (results.size !== urls.size) throw new CardError("图片加载失败，未生成卡片。", failedStatus)
  return results
}
