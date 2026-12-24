import type { Received } from "../pi-bot/sdk"
import { fromCard, videoLinks, type VideoTarget } from "./bili"
import { sharePattern } from "./x"

type Share = { platform: "x"; id: string; link: string } | ({ platform: "bili" } & VideoTarget)

export function shares(message: Pick<Received, "segments" | "text">) {
  const found = new Map<string, Share>()
  function add(share: Share) {
    const key =
      share.platform === "x" ? share.id : share.id + (share.page > 1 ? "?p=" + share.page : "")
    if (!found.has(key)) found.set(key, share)
  }
  let text = ""
  function flush() {
    const matches: { index: number; share: Share }[] = []
    for (const m of text.matchAll(sharePattern)) {
      matches.push({
        index: m.index,
        share: { platform: "x", id: m[1]!, link: m[0].replace(/[.:?]+$/, "") },
      })
    }
    for (const { id, page, index } of videoLinks(text))
      matches.push({ index, share: { platform: "bili", id, page } })
    for (const { share } of matches.sort((a, b) => a.index - b.index)) add(share)
    text = ""
  }
  if (!message.segments) text = message.text
  for (const segment of message.segments ?? []) {
    if (segment.type === "text") {
      text += segment.text
      continue
    }
    flush()
    if (segment.type === "custom") {
      const target = fromCard(segment.kind, segment.data)
      if (target) add({ platform: "bili", ...target })
    }
  }
  flush()
  return found
}
