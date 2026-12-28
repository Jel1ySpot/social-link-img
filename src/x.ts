import { CardError, readBytes, userAgent } from "./media"
import { indexPosts } from "./posts"
import { detailURL } from "./query"
import type { Values } from "../pi-bot/sdk"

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
    throw new CardError("请检查 X 会话 Cookie，需包含 auth_token。", "会话配置无效")
  if (!/^[\x21-\x7e]+$/.test(auth)) throw new CardError("请检查 Authorization。", "会话配置无效")
  if (!csrf || !/^[\x21-\x7e]+$/.test(csrf))
    throw new CardError("请填写 X-CSRF-Token 或在 Cookie 中提供 ct0。", "会话配置无效")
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
  language = false,
) {
  const headers = session(values)
  const url = detailURL(id, String(values.queryId || "").trim() || undefined, language)
  const res = await fetch(url, {
    method: "GET",
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(18000)]),
    headers: {
      ...headers,
      "user-agent": userAgent,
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
      throw new CardError(
        "X 会话不可用，请检查 Cookie、Authorization、X-CSRF-Token 或访问权限。",
        res.status,
      )
    if (res.status === 429) throw new CardError("X 请求过于频繁，请稍后再试。", res.status)
    if (res.status === 404)
      throw new CardError(
        "X TweetDetail 返回 HTTP 404。请核对帖子链接、查询 ID 和会话。",
        res.status,
      )
    throw new CardError("X 请求失败，HTTP " + res.status, res.status)
  }
  const data = JSON.parse((await readBytes(res, 12 * 1024 * 1024)).toString("utf8"))
  const index = indexPosts(data)
  if (!index.has(id)) throw new CardError("X 未返回可分享的帖子，请检查链接、会话或可见范围。")
  return index
}
