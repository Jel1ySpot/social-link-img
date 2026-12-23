import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, rmSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fontManager, fontBuffers, type FontStatus } from "../src/fonts"
import { characters } from "../src/emoji"
import { wrap } from "../src/render"
import { inspectCard } from "./inspect"
import type { Context } from "../pi-bot/sdk"

test("内置 SC 按需补韩文，Twemoji 组合不换行拆分，重复图形只嵌入一次", async () => {
  assert.equal(fontBuffers(new Set([0x4e2d])).fontBuffers.length, 1)
  assert.ok(fontBuffers(new Set([0xd55c])).fontBuffers.length > 1)
  const sequence = ["👩🏽‍💻", "👨‍👩‍👧‍👦", "🇭🇰", "🏳️‍🌈", "❤️", "1️⃣"]
  const text = sequence.join("")
  assert.deepEqual(characters(text), sequence)
  assert.deepEqual(wrap(text, 25, 20), sequence)
  const post = {
    name: sequence[0]!,
    handle: "test",
    id: "1",
    verified: false,
    date: "",
    blocks: [{ text }],
    stats: [],
  }
  const { draw, description } = await inspectCard({ posts: [{ ...post, quote: post }] }, new Map())
  const icons = draw
    .filter((d) => d.kind === "sprite")
    .map((d) => d.key)
    .filter((k) => !k.startsWith("icon-"))
  assert.equal(new Set(icons).size, sequence.length)
  assert.equal(icons.length, 2 * (sequence.length + 2))
  assert.doesNotMatch(description, /👩|🇭|cdn\.jsdelivr|<script/)
})

test("下载只允许目录内字族，不附加凭据并拒绝损坏或超大文件", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cards-font-"))
  const actions = new Map<string, Parameters<Context["action"]>[1]>()
  const signal = new AbortController().signal
  let count = 0
  try {
    fontManager({
      dataPath: dir,
      signal,
      ui: () => {},
      get: () => undefined,
      set: () => {},
      action: (name, fn) => {
        actions.set(name, fn)
      },
      fetch: async (url, init) => {
        count++
        assert.match(
          String(url),
          /^https:\/\/raw\.githubusercontent\.com\/google\/fonts\/[0-9a-f]{40}\/ofl\/notosansjp\/NotoSansJP%5Bwght%5D.ttf$/,
        )
        assert.equal(init?.credentials, "omit")
        assert.equal(init?.redirect, "error")
        assert.equal(init?.headers, undefined)
        return new Response(
          "broken",
          count === 2 ? { headers: { "Content-Length": "99999999" } } : {},
        )
      },
    })
    const call = async (name: string, id?: string) => actions.get(name)!(id, signal)
    const { fonts } = (await call("fonts")) as FontStatus
    assert.ok(fonts.length > 150 && fonts.every((f) => !f.installed))
    await assert.rejects(call("font-download", "../../file"), /未知/)
    await assert.rejects(call("font-primary", "notosansjp"), /先下载/)
    assert.equal(count, 0)
    await assert.rejects(call("font-download", "notosansjp"), /校验失败/)
    await assert.rejects(call("font-download", "notosansjp"), /过大/)
    assert.equal(count, 2)
    assert.ok(!existsSync(join(dir, "fonts", "notosansjp.ttf")))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
