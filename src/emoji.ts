import { parse } from "@twemoji/parser"
import { unpack } from "./assets"

let icons: Record<string, string> | undefined
export function emoji(text: string) {
  return parse(text, { buildUrl: (key) => key })
}

// Treat a complete emoji sequence as one glyph for wrapping and avatar initials.
export function characters(text: string) {
  const matches = emoji(text)
  if (!matches.length) return Array.from(text)
  const chars: string[] = []
  let start = 0
  for (const match of matches) {
    for (const c of text.slice(start, match.indices[0])) chars.push(c)
    chars.push(match.text)
    start = match.indices[1]
  }
  for (const c of text.slice(start)) chars.push(c)
  return chars
}
export function graphic(key: string) {
  icons ??= JSON.parse(new TextDecoder().decode(unpack("twemoji.json.gz"))) as Record<
    string,
    string
  >
  return icons[key]
}
