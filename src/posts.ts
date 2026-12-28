export type Picture = { url: string; label?: string }
export type Block =
  | {
      text: string
      translation?: string
      style?: "title" | "heading" | "aside" | "code" | "blockquote"
    }
  | { pictures: Picture[] }
export interface Post {
  id: string
  parent?: string
  replyingTo?: string
  name: string
  handle: string
  avatar?: string
  verified: boolean
  sensitive?: boolean
  sourceLanguage?: string
  video?: { page: number; duration: string }
  date: string
  blocks: Block[]
  quote?: Post
  stats: [string, string][]
}
export interface Thread {
  posts: Post[]
  missing?: string
}

// Only the decoder touches X's varying GraphQL shapes. IDs never pass through Number.
type XObject = Record<string, any>
const list = (value: unknown): XObject[] =>
  Array.isArray(value) ? value.filter((x) => x && typeof x === "object") : []
const str = (x: unknown) => (typeof x === "string" ? x : "")
const statusId = (x: unknown) => (/^[1-9]\d{0,19}$/.test(str(x)) ? str(x) : undefined)
const unescapeText = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")

function articleBlocks(article: XObject): Block[] {
  const out: Block[] = []
  if (article.title) out.push({ style: "title", text: str(article.title) })
  const state = article.content_state
  const media = new Map<string, Picture>()
  const shown = new Set<string>()
  function picture(m?: XObject) {
    const info = m?.media_info
    const url = str(info?.original_img_url || info?.preview_image?.original_img_url)
    if (url) return { url }
  }
  const cover = picture(article.cover_media)
  if (cover) {
    out.push({ pictures: [cover] })
    shown.add(cover.url)
  }
  for (const item of list(article.media_entities)) {
    const image = picture(item)
    if (image) media.set(String(item.media_id ?? item.id), image)
  }
  const entities = new Map(list(state?.entityMap).map((e) => [String(e.key), e.value]))
  let ordinal = 0
  for (const block of list(state?.blocks)) {
    let text = str(block.text)
    const pictures: Picture[] = []
    for (const range of list(block.entityRanges).reverse()) {
      const data = entities.get(String(range.key))?.data
      if (!data) continue
      for (const m of list(data.mediaItems)) {
        const p = media.get(String(m.mediaId))
        if (p) {
          pictures.push(p)
          shown.add(p.url)
        }
      }
      if (data.url) {
        const end = range.offset + range.length
        if (text.slice(range.offset, end) !== data.url)
          text = text.slice(0, end) + " (" + str(data.url) + ")" + text.slice(end)
      }
      if (statusId(data.tweetId)) text += " https://x.com/i/status/" + data.tweetId
      if (data.markdown) text += str(data.markdown)
    }
    const kind = str(block.type)
    if (kind === "ordered-list-item") text = ++ordinal + ". " + text
    else ordinal = 0
    if (kind === "unordered-list-item") text = "• " + text
    if (text.trim() || !pictures.length)
      out.push({
        text,
        style: kind.startsWith("header")
          ? "heading"
          : kind === "blockquote"
            ? "blockquote"
            : kind === "code-block"
              ? "code"
              : undefined,
      })
    if (pictures.length) out.push({ pictures })
  }
  if (!state?.blocks?.length) {
    const text = str(article.plain_text || article.preview_text)
    if (text) out.push({ text })
    if (!article.plain_text)
      out.push({ text: "文章正文未返回，请打开原帖阅读全文", style: "aside" })
  }
  for (const p of media.values()) if (!shown.has(p.url)) out.push({ pictures: [p] })
  return out
}

function cardBlocks(card?: XObject): Block[] {
  const values = new Map(list(card?.legacy?.binding_values).map((b) => [b.key, b.value]))
  const text = (key: string) => str(values.get(key)?.string_value)
  const out: Block[] = []
  const preview = str(
    values.get("thumbnail_image_large")?.image_value?.url ||
      values.get("photo_image_full_size_large")?.image_value?.url,
  )
  if (preview) out.push({ pictures: [{ url: preview }] })
  const lines = [text("title"), text("description"), text("vanity_url")]
  for (let n = 1; n <= 4; n++) {
    const label = text(`choice${n}_label`),
      count = text(`choice${n}_count`)
    if (label) lines.push(label + (count ? " · " + count + " 票" : ""))
  }
  if (text("end_datetime_utc")) lines.push("截止 " + text("end_datetime_utc"))
  if (lines.some(Boolean)) out.push({ text: lines.filter(Boolean).join("\n"), style: "aside" })
  return out
}

function decode(result: XObject | undefined, depth = 0): Post | undefined {
  const t = result?.tweet ?? result
  const l = t?.legacy,
    u = t?.core?.user_results?.result
  const id = statusId(t?.rest_id ?? l?.id_str)
  // Do not automatically redistribute protected-account content to a group.
  if (
    !t ||
    !l ||
    !id ||
    !u ||
    u.privacy?.protected ||
    u.legacy?.protected ||
    u.__typename === "UserUnavailable"
  )
    return
  const note = t.note_tweet?.note_tweet_results?.result
  const article = t.article?.article_results?.result
  const entities = note?.entity_set ?? l.entities
  let text = str(note?.text || l.full_text)
  const extended = list(l.extended_entities?.media)
  const media = extended.length ? extended : list(l.entities?.media)
  const pictures: Picture[] = []
  for (const m of media) {
    const url = str(m.media_url_https)
    if (!url) continue
    pictures.push({
      url,
      label: m.type === "video" ? "视频" : m.type === "animated_gif" ? "GIF" : undefined,
    })
    if (m.url) text = text.replaceAll(str(m.url), "")
  }
  for (const entity of list(entities?.urls)) {
    if (entity.url && entity.expanded_url)
      text = text.replaceAll(str(entity.url), () => str(entity.expanded_url))
  }
  const blocks: Block[] = []
  const sensitive = l.possibly_sensitive === true
  const labels = [
    str(t.community_results?.result?.name),
    str(l.place?.full_name),
    t.edit_control?.edit_tweet_ids?.length > 1 ? "已编辑" : "",
    sensitive ? "可能包含敏感内容" : "",
  ].filter(Boolean)
  if (labels.length) blocks.push({ text: labels.join(" · "), style: "aside" })
  if (text.trim()) blocks.push({ text: unescapeText(text.trimEnd()) })
  if (pictures.length) blocks.push({ pictures })
  if (article) blocks.push(...articleBlocks(article))
  blocks.push(...cardBlocks(t.card))
  const quote = depth < 3 ? decode(t.quoted_status_result?.result, depth + 1) : undefined
  if (l.is_quote_status && !quote) {
    const quotedId = statusId(l.quoted_status_id_str)
    const link =
      str(l.quoted_status_permalink?.expanded) ||
      (quotedId ? "https://x.com/i/status/" + quotedId : "")
    if (link && !text.includes(link)) blocks.push({ text: link, style: "aside" })
  }
  const noteText = str(t.birdwatch_pivot?.subtitle?.text)
  if (noteText) blocks.push({ style: "aside", text: "社区附注 · " + noteText })
  const counts = {
    回复: l.reply_count,
    转帖: l.retweet_count,
    引用: l.quote_count,
    喜欢: l.favorite_count,
    收藏: l.bookmark_count,
    浏览: t.views?.count,
  }
  const stats: [string, string][] = []
  for (const [label, value] of Object.entries(counts))
    if (/^\d+$/.test(String(value))) stats.push([label, String(value)])
  return {
    id,
    sensitive,
    sourceLanguage: [
      t.grok_translated_post_with_availability?.data?.source_language,
      t.source_language,
      l.source_language,
      note?.source_language,
      article?.source_language,
      l.lang,
    ]
      .map(str)
      .map((s) => s.trim())
      .find((s) => s && s.length <= 64 && !/[\x00-\x1f\x7f]/.test(s)),
    parent: statusId(l.in_reply_to_status_id_str),
    replyingTo: str(l.in_reply_to_screen_name),
    name: str(u.core?.name || u.legacy?.name),
    handle: str(u.core?.screen_name || u.legacy?.screen_name),
    avatar: str(u.avatar?.image_url || u.legacy?.profile_image_url_https),
    verified: !!(u.is_blue_verified || u.verification?.verified || u.legacy?.verified),
    date: str(l.created_at),
    blocks,
    quote,
    stats,
  }
}

export function indexPosts(body: XObject) {
  const posts = new Map<string, Post>()
  const data = body.data
  const timeline =
    data?.threaded_conversation_with_injections_v2 ?? data?.threaded_conversation_with_injections
  function add(item?: XObject, entryId?: string) {
    if (item?.promotedMetadata) return
    const post = decode(item?.tweet_results?.result)
    if (post && (entryId === "tweet-" + post.id || !posts.has(post.id))) posts.set(post.id, post)
  }
  for (const step of list(timeline?.instructions)) {
    for (const entry of [...list(step.entries), step.entry]) {
      const content = entry?.content
      add(content?.itemContent, step.type === "TimelineAddEntries" ? entry?.entryId : undefined)
      for (const child of list(content?.items)) add(child.item?.itemContent)
    }
    for (const child of list(step.moduleItems)) add(child.item?.itemContent)
  }
  return posts
}

export async function conversation(
  id: string,
  load: (id: string) => Promise<Map<string, Post>>,
  limit: number,
  signal: AbortSignal,
): Promise<Thread> {
  signal.throwIfAborted()
  const index = await load(id)
  const posts: Post[] = []
  let next: string | undefined = id
  const seen = new Set<string>()
  while (next && !seen.has(next) && posts.length < limit) {
    signal.throwIfAborted()
    seen.add(next)
    if (!index.has(next) && next !== id) {
      try {
        for (const [key, post] of await load(next)) if (!index.has(key)) index.set(key, post)
      } catch {
        signal.throwIfAborted()
        break
      }
    }
    const post: Post | undefined = index.get(next)
    if (!post) break
    posts.unshift(post)
    next = post.parent
  }
  return { posts, missing: next }
}
