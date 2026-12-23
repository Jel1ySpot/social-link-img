import { readAsset } from "./assets"
import type { Picture, Post, Thread } from "./posts"

class TrieNode {
  next = new Map<string, TrieNode>()
  terminal = false
}

// Keep a mapping to the original characters. Normalization is for matching only.
function key(text: string) {
  return text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "")
}

function loadWords() {
  const root = new TrieNode()
  for (const word of readAsset("politics.txt").toString("utf8").split(/\r?\n/)) {
    const term = key(word)
    if (!term) continue
    let node = root
    for (const char of term) {
      let child = node.next.get(char)
      if (!child) {
        child = new TrieNode()
        node.next.set(char, child)
      }
      node = child
    }
    node.terminal = true
  }
  if (!root.next.size) throw Error("政治词库为空")
  return root
}

let dictionary: TrieNode | undefined
export function mask(text: string) {
  if (!text) return text
  const root = (dictionary ??= loadWords())
  const chars = Array.from(text)
  const letters: string[] = []
  const positions: number[] = []
  for (let i = 0; i < chars.length; i++) {
    for (const letter of key(chars[i]!)) {
      letters.push(letter)
      positions.push(i)
    }
  }
  // Visit every start, even inside an earlier hit, to cover overlapping phrases.
  for (let i = 0; i < letters.length; i++) {
    let node: TrieNode | undefined = root
    let end = -1
    for (let j = i; j < letters.length; j++) {
      node = node.next.get(letters[j]!)
      if (!node) break
      if (node.terminal) end = positions[j]!
    }
    for (let j = positions[i]!; j <= end; j++) {
      if (chars[j] !== "\n" && chars[j] !== "\r") chars[j] = "*"
    }
  }
  return chars.join("")
}

function maskPost(post: Post): Post {
  return {
    ...post,
    id: mask(post.id),
    name: mask(post.name),
    handle: mask(post.handle),
    date: Number.isFinite(Date.parse(post.date)) ? post.date : mask(post.date),
    replyingTo: post.replyingTo && mask(post.replyingTo),
    blocks: post.blocks.map((block) =>
      "text" in block ? { ...block, text: mask(block.text) } : block,
    ),
    quote: post.quote && maskPost(post.quote),
  }
}

export function maskThread(thread: Thread): Thread {
  return { posts: thread.posts.map(maskPost), missing: thread.missing && mask(thread.missing) }
}

// Look up media with the untouched URL. Only its visible fallback and caption are masked.
export function caption(p: Picture, drawn: boolean) {
  return [
    p.label ? mask(p.label) + " · 预览" : "",
    !drawn ? "未能加载 " + mask(p.url) : "",
    p.alt && mask(p.alt),
  ]
    .filter(Boolean)
    .join(" · ")
}
