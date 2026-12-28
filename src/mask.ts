import { readAsset } from "./assets"
import type { Post, Thread } from "./posts"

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

export function createMask() {
  let dictionary: TrieNode | undefined
  return function mask(text: string) {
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
}

export function maskThread(thread: Thread, mask: ReturnType<typeof createMask>): Thread {
  function maskPost(post: Post): Post {
    return {
      ...post,
      id: mask(post.id),
      name: mask(post.name),
      handle: mask(post.handle),
      date: Number.isFinite(Date.parse(post.date)) ? post.date : mask(post.date),
      replyingTo: post.replyingTo && mask(post.replyingTo),
      blocks: post.blocks.map((block) =>
        "text" in block
          ? {
              ...block,
              text: mask(block.text),
              translation: block.translation && mask(block.translation),
            }
          : block,
      ),
      quote: post.quote && maskPost(post.quote),
    }
  }

  return { posts: thread.posts.map(maskPost), missing: thread.missing && mask(thread.missing) }
}
