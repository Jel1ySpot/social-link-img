import { h, type Received, type Segment } from "../pi-bot/sdk"
import { fromCard, videoLinks, type VideoTarget } from "./bili"
import { sharePattern } from "./x"

type Share = { platform: "x"; id: string; link: string } | ({ platform: "bili" } & VideoTarget)
export type Part = { original: Segment; key?: string }

// Keep each occurrence for in-place replacement, but fetch only once per distinct target.
export function scanShares(message: Pick<Received, "segments" | "text">) {
  const matches = new Map<string, Share>()
  const parts: Part[] = []
  function add(original: Segment, share: Share) {
    const key =
      share.platform === "x" ? share.id : share.id + (share.page > 1 ? "?p=" + share.page : "")
    if (!matches.has(key)) matches.set(key, share)
    parts.push({ original, key })
  }
  let text = ""
  function flush() {
    if (!text) return
    const hits: { index: number; raw: string; share: Share }[] = []
    for (const m of text.matchAll(sharePattern)) {
      const link = m[0].replace(/[.:?]+$/, "")
      hits.push({ index: m.index, raw: link, share: { platform: "x", id: m[1]!, link } })
    }
    for (const { id, page, index, raw } of videoLinks(text))
      hits.push({ index, raw, share: { platform: "bili", id, page } })
    let cursor = 0
    for (const { index, raw, share } of hits.sort((a, b) => a.index - b.index)) {
      if (index < cursor) continue
      if (cursor < index) parts.push({ original: h.text(text.slice(cursor, index)) })
      add(h.text(raw), share)
      cursor = index + raw.length
    }
    if (cursor < text.length) parts.push({ original: h.text(text.slice(cursor)) })
    text = ""
  }
  if (!message.segments) text = message.text
  for (const segment of message.segments ?? []) {
    if (segment.type === "text") {
      text += segment.text
      continue
    }
    flush()
    const target = segment.type === "custom" && fromCard(segment.kind, segment.data)
    if (target) add(segment, { platform: "bili", ...target })
    else parts.push({ original: segment })
  }
  flush()
  return { matches, parts }
}

export function shares(message: Pick<Received, "segments" | "text">) {
  return scanShares(message).matches
}
