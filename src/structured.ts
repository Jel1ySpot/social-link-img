import { imageBytes } from "./size"
import {
  h,
  hasMedia,
  mediaLimit,
  type CustomSegment,
  type Received,
  type Segment,
} from "../pi-bot/sdk"
import { maskThread, type createMask } from "./mask"
import type { Post, Thread } from "./posts"
import type { Part } from "./shares"
import { sourceUrl } from "./style"

export function structured(thread: Thread, mask: ReturnType<typeof createMask>, blur: boolean) {
  const { posts, missing } = maskThread(thread, mask)
  const main = posts.at(-1)!
  function fields(post: Post) {
    const video = post.video
    const text: string[] = []
    const translations: string[] = []
    const media: string[] = []
    for (const block of post.blocks) {
      if ("text" in block) {
        text.push(block.text)
        if (block.translation) translations.push(block.translation)
      } else if (!(blur && post.sensitive)) {
        for (const { url } of block.pictures) {
          if (
            video
              ? /^https:\/\/i\d+\.hdslb\.com\//.test(url)
              : url.startsWith("https://pbs.twimg.com/")
          )
            media.push(url)
        }
      }
    }
    return {
      id: post.id,
      url: post.id.includes("*") ? undefined : sourceUrl(post),
      author: post.name,
      handle: post.handle,
      verified: post.verified,
      date: post.date,
      text: text.join("\n"),
      source_language: post.sourceLanguage,
      translation: translations.join("\n") || undefined,
      media,
      stats: Object.fromEntries(post.stats),
      sensitive: post.sensitive === true,
      replyingTo: post.replyingTo || undefined,
      page: video?.page,
      duration: video?.duration,
    }
  }
  function nested(post: Post): Record<string, unknown> {
    return { ...fields(post), quote: post.quote && nested(post.quote) }
  }
  const platform = main.video ? "bili" : "x"
  const info = fields(main)
  const data: Record<string, string> = { platform }
  // The SDK permits only string attributes. Serialize nested values, never the raw API response.
  for (const [key, value] of Object.entries(info)) {
    if (value !== undefined) data[key] = typeof value === "string" ? value : JSON.stringify(value)
  }
  if (posts.length > 1) data.parents = JSON.stringify(posts.slice(0, -1).map(nested))
  if (main.quote) data.quote = JSON.stringify(nested(main.quote))
  if (missing) data.missing = missing
  const clean = (value: string) => value.replace(/[\s\x00-\x1f\x7f]+/g, " ").trim()
  const author = clean(main.name || main.handle).slice(0, 80)
  const name = (main.video ? "B 站视频" : "X 帖子") + (author ? " · " + author : "")
  const first = main.blocks[0]
  data.title =
    main.video && first && "text" in first
      ? clean(first.text)
      : clean(info.translation || info.text).slice(0, 60) || (info.media.length ? "图片" : "分享")
  return h.custom("social-link-img:" + platform, data, name)
}

function compose(message: Received, parts: Part[], replacements: Map<string, CustomSegment>) {
  const segments: Segment[] = []
  const positions = new Map<CustomSegment, number>()
  for (const { original, key } of parts) {
    const custom = key ? replacements.get(key) : undefined
    if (custom && !positions.has(custom)) positions.set(custom, segments.length)
    const part = custom ?? original
    const prev = segments.at(-1)
    if (part.type === "text" && prev?.type === "text") prev.text += part.text
    else segments.push(part.type === "text" ? h.text(part.text) : part)
  }
  return { output: { ...message, ...h.message(segments) }, positions }
}

// Validate the complete message with the SDK. If it exceeds a shared limit, keep
// only the replacements that fit, in message order (at most ten distinct targets).
export function replaceShares(
  message: Received,
  parts: Part[],
  replacements: Map<string, CustomSegment>,
) {
  let result = { output: message, positions: new Map<CustomSegment, number>() }
  if (!replacements.size) return { ...result, count: 0 }
  try {
    return { ...compose(message, parts, replacements), count: replacements.size }
  } catch {
    const accepted = new Map<string, CustomSegment>()
    if (replacements.size > 1) {
      for (const [key, part] of replacements) {
        accepted.set(key, part)
        try {
          result = compose(message, parts, accepted)
        } catch {
          accepted.delete(key)
        }
      }
    }
    return { ...result, count: accepted.size }
  }
}

// Positions refer to this message's validated segments, never to user-supplied IDs.
export function attachments(output: Received, positions: Map<CustomSegment, number>) {
  const segments = output.segments ?? []
  const existing = segments.filter(hasMedia)
  const budget = {
    slots: Math.min(
      12 - existing.length,
      128 - segments.length,
      Math.floor((16000 - output.text.length) / 4),
    ),
    bytes:
      mediaLimit -
      existing.reduce(
        (sum, s) => sum + (s.src?.startsWith("data:") ? (s.size ?? imageBytes(s.src)) : 0),
        0,
      ),
  }
  const extras = new Map<number, Segment[]>()
  return {
    budget(part?: CustomSegment) {
      if (part && positions.has(part) && budget.slots > 0 && budget.bytes > 0) return budget
    },
    add(part: CustomSegment, pictures: string[]) {
      const index = positions.get(part)
      if (index === undefined || !pictures.length) return
      extras.set(
        index,
        pictures.map((src) => {
          budget.slots--
          budget.bytes -= imageBytes(src)
          return h.image(src)
        }),
      )
    },
    message() {
      if (!extras.size) return output
      const parts = segments.flatMap((segment, index) => [segment, ...(extras.get(index) ?? [])])
      return { ...output, ...h.message(parts) }
    },
  }
}
