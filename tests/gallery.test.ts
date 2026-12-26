import test from "node:test"
import assert from "node:assert/strict"
import { compare } from "../src/edges"
import { card } from "../src/render"
import { inspectCard } from "./inspect"
import { indexPosts, type Post } from "../src/posts"
import { images } from "../src/media"
import { tweet, response } from "./fixture"
import { png, strip } from "./png"

function post(...urls: string[]): Post {
  return {
    id: "20",
    date: "",
    name: "Sky",
    handle: "sky",
    stats: [],
    verified: false,
    blocks: [{ pictures: urls.map((url) => ({ url })) }],
  }
}
const media = new Map([
  ["a", strip(0, 60, 160)],
  ["b", strip(60, 60, 160)],
  ["c", strip(120, 60, 160)],
  ["d", strip(180, 60, 160)],
  ["flat", png(60, 160, 0xeeeeee)],
  ["more", strip(60, 90, 320)],
])
const layout = (...posts: Post[]) => inspectCard({ posts }, media)

test("四张 3:8 连续切片拼接，共享边框，方向或顺序错误则整帖纵排", async () => {
  const { boxes, frames } = await layout(post("a", "b", "c", "d"))
  assert.equal(frames.length, 1)
  assert.equal(boxes.length, 4)
  assert.ok(boxes.every((b) => b.y === boxes[0]!.y))
  for (let i = 1; i < 4; i++) assert.equal(boxes[i]!.x, boxes[i - 1]!.x + boxes[i - 1]!.w)
  for (const p of [
    post("d", "c", "b", "a"),
    post("a", "c", "b", "d"),
    post("a", "b", "c", "flat"),
  ]) {
    const mixed = await layout(p)
    assert.equal(mixed.frames.length, 4)
    for (let i = 1; i < 4; i++)
      assert.ok(mixed.boxes[i]!.y >= mixed.boxes[i - 1]!.y + mixed.boxes[i - 1]!.h)
  }
})
test("不同宽度和高度的连续切片归一高度且保持各自比例", async () => {
  const {
    boxes: [a, b],
    frames,
  } = await layout(post("a", "more"))
  assert.equal(frames.length, 1)
  assert.ok(a && b)
  assert.equal(a.h, b.h)
  assert.equal(a.x + a.w, b.x)
  assert.ok(Math.abs(a.w / a.h - 60 / 160) < 0.00001)
  assert.ok(Math.abs(b.w / b.h - 90 / 320) < 0.00001)
})
test("相同的白边、纯色、无关噪声和重复图不构成拼接依据", async () => {
  const noise = (seed: number) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 8
  const random = noise(9)
  for (const [a, b] of [
    [png(30, 160, 0xffffff), png(30, 160, 0xfefefe)],
    [
      png(30, 160, (x) => (x === 29 ? 0xffffff : random())),
      png(30, 160, (x) => (x === 0 ? 0xffffff : random())),
    ],
    [png(30, 160, random), png(30, 160, random)],
    [media.get("a")!, media.get("a")!],
  ] as const) {
    const { frames } = await inspectCard(
      { posts: [post("l", "r")] },
      new Map([
        ["l", a],
        ["r", b],
      ]),
    )
    assert.equal(frames.length, 2)
  }
})
test("忽略头像，按上文、主帖和嵌套引用独立判断，不能跨块只拼接部分", async () => {
  const main = { ...post("a", "b"), avatar: "flat", quote: post("b", "c") }
  main.blocks.push({ text: "间隔" }, { pictures: [{ url: "flat" }] })
  const { boxes } = await layout(post("a", "b"), main)
  assert.equal(boxes.length, 8)
  assert.equal(boxes[0]!.y, boxes[1]!.y)
  assert.ok(boxes[3]!.y < boxes[4]!.y && boxes[4]!.y < boxes[5]!.y)
  assert.equal(boxes[6]!.y, boxes[7]!.y)
})
test("敏感开关按上文、主帖和引用分别生效，同一图片可清晰复用，头像始终清晰", async () => {
  function photoPost(id: string, sensitive?: boolean) {
    const base = tweet(id, "保留正文")
    return {
      ...base,
      legacy: {
        ...base.legacy,
        possibly_sensitive: sensitive,
        possibly_sensitive_editable: true,
        extended_entities: { media: ["a", "b"].map((media_url_https) => ({ media_url_https })) },
      },
    }
  }
  const posts = indexPosts(
    response(
      photoPost("10", true),
      {
        ...photoPost("20", false),
        quoted_status_result: { result: { tweet: photoPost("30", true) } },
      },
      photoPost("40"),
    ),
  )
  const parent = posts.get("10")!
  parent.avatar = "a"
  const thread = { posts: [...posts.values()] }
  const off = await inspectCard(thread, media)
  const on = await inspectCard(thread, media, true)
  assert.ok(off.frames.every((f) => !f.striped))
  assert.equal(on.height, off.height)
  assert.deepEqual(
    on.frames.map((f) => f.striped),
    [true, false, true, false],
  )
  assert.ok(on.frames.every((f) => f.images.length === 2))
  assert.ok(on.draw.some((d) => d.kind === "photo" && d.mode === "avatar" && !d.striped))
  assert.match(on.description, /可能包含敏感内容/)
  assert.match(on.description, /保留正文/)
})

test("引用缺图、头像丢失、损坏或截断时不生成 PNG", async () => {
  const invalid = new Map(media)
  invalid.set("bad", "data:image/png;base64,AQID")
  invalid.set("truncated", media.get("a")!.slice(0, -24))
  for (const p of [
    { ...post("a"), quote: post("b", "missing") },
    { ...post("a"), avatar: "missing" },
    post("a", "bad"),
    post("a", "truncated"),
  ]) {
    await assert.rejects(card({ posts: [p] }, invalid, new AbortController().signal), /图片无效/)
  }
})

test("边缘连续后才判断 20:9 旋转阈值，含嵌套引用", async () => {
  const keys = Array.from({ length: 8 }, (_, i) => "part" + i)
  const gallery = post(...keys)
  const render = (height: number, p = gallery) =>
    inspectCard({ posts: [p] }, new Map(keys.map((k, i) => [k, strip(i * 40, 40, height)])))
  const rotated = await render(143)
  const edge = await render(144)
  assert.equal(rotated.frames.length, 1)
  assert.equal(rotated.rotated, 1)
  assert.equal(edge.frames.length, 1)
  assert.equal(edge.rotated, 0)
  assert.equal((await render(145)).rotated, 0)
  assert.ok(rotated.height > edge.height + 1000)
  const quote = await render(143, { ...post(), quote: gallery })
  assert.equal(quote.rotated, 1)
})

test("TweetDetail 八张独立图片全部按原顺序下载排版，最后一张也参与整组判断", async () => {
  const base = tweet("20", "八张长条")
  const photos = Array.from({ length: 8 }, (_, i) => ({
    type: "photo",
    media_url_https: "https://pbs.twimg.com/media/part" + i + ".png",
    ext_alt_text: "不应渲染的 Alt " + i,
  }))
  const posts = indexPosts(
    response({
      ...base,
      legacy: {
        ...base.legacy,
        entities: { media: photos.slice(0, 1) },
        extended_entities: { media: photos },
      },
    }),
  )
  const thread = { posts: [posts.get("20")!] }
  const downloaded = await images(
    async (url) => {
      const i = photos.findIndex((p) => String(url) === p.media_url_https + "?name=large")
      if (i < 0) throw Error("请求地址异常")
      const data = strip(i * 40, 40, 140)
      return new Response(Buffer.from(data.split(",")[1]!, "base64"), {
        headers: { "Content-Type": "image/png" },
      })
    },
    thread,
    new AbortController().signal,
  )
  assert.equal(downloaded.size, 8)
  const { description, boxes, rotated } = await inspectCard(thread, downloaded)
  assert.equal(boxes.length, 8)
  assert.equal(rotated, 1)
  assert.doesNotMatch(description, /不应渲染的 Alt/)
  let last = -1
  for (const photo of photos) {
    const at = description.indexOf(downloaded.get(photo.media_url_https)!)
    assert.ok(at > last)
    last = at
  }
  downloaded.set(photos[7]!.media_url_https, png(10, 30, 0xffffff))
  const mixed = await inspectCard(thread, downloaded)
  assert.match(
    await card(
      thread,
      new Map(photos.map((p, i) => [p.media_url_https, strip(i * 40, 40, 140)])),
      new AbortController().signal,
    ),
    /^data:image\/png;base64,iVBO/,
  )
  assert.equal(mixed.rotated, 0)
  assert.equal(mixed.frames.length, 8)
})

test("接缝连续率达到 75% 时允许拼接，少一个连续块则拒绝", () => {
  // 128 blocks of six rows. Alternating brightness makes every block informative.
  function sample(mismatched: number) {
    const pixels = new Uint8Array(768 * 20 * 4)
    for (let row = 0; row < 768; row++) {
      const value = (row % 2 ? 160 : 32) + (row < mismatched * 6 ? 30 : 0)
      for (let x = 0; x < 20; x++) pixels.set([value, value, value, 255], (row * 20 + x) * 4)
    }
    return pixels
  }
  const left = sample(0)
  for (const smooth of [95, 96, 98]) {
    const result = compare(left, sample(128 - smooth))
    assert.equal(result.valid, 128)
    assert.equal(result.smooth, smooth)
    assert.equal(result.match, smooth >= 96)
  }
})
