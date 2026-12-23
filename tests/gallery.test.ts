import test from "node:test"
import assert from "node:assert/strict"
import { card, svgCard } from "../src/render"
import { indexPosts, type Post } from "../src/posts"
import { images } from "../src/x"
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
async function layout(...posts: Post[]) {
  const { svg } = await svgCard({ posts }, media)
  const boxes = Array.from(
    svg.matchAll(/<image x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g),
    (m) => ({ x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), h: Number(m[4]) }),
  )
  return { boxes, svg }
}
const frames = (svg: string) => svg.match(/<rect [^>]*stroke-width="1"/g)?.length

test("四张 3:8 连续切片拼接，共享边框，方向或顺序错误则整帖纵排", async () => {
  const { boxes, svg } = await layout(post("a", "b", "c", "d"))
  assert.equal(frames(svg), 1)
  assert.equal(boxes.length, 4)
  assert.ok(boxes.every((b) => b.y === boxes[0]!.y))
  for (let i = 1; i < 4; i++) assert.equal(boxes[i]!.x, boxes[i - 1]!.x + boxes[i - 1]!.w)
  for (const p of [
    post("d", "c", "b", "a"),
    post("a", "c", "b", "d"),
    post("a", "b", "c", "flat"),
  ]) {
    const mixed = await layout(p)
    assert.equal(frames(mixed.svg), 4)
    for (let i = 1; i < 4; i++)
      assert.ok(mixed.boxes[i]!.y >= mixed.boxes[i - 1]!.y + mixed.boxes[i - 1]!.h)
  }
})
test("不同宽度和高度的连续切片归一高度且保持各自比例", async () => {
  const {
    boxes: [a, b],
    svg,
  } = await layout(post("a", "more"))
  assert.equal(frames(svg), 1)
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
    const { svg } = await svgCard(
      { posts: [post("l", "r")] },
      new Map([
        ["l", a],
        ["r", b],
      ]),
    )
    assert.equal(frames(svg), 2)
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
    svgCard({ posts: [p] }, new Map(keys.map((k, i) => [k, strip(i * 40, 40, height)])))
  const rotated = await render(143)
  const edge = await render(144)
  assert.equal(frames(rotated.svg), 1)
  assert.match(rotated.svg, /rotate\(90\)/)
  assert.equal(frames(edge.svg), 1)
  assert.doesNotMatch(edge.svg, /rotate\(90\)/)
  assert.doesNotMatch((await render(145)).svg, /rotate\(90\)/)
  assert.ok(rotated.height > edge.height + 1000)
  const quote = await render(143, { ...post(), quote: gallery })
  assert.equal(quote.svg.match(/rotate\(90\)/g)?.length, 1)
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
  const { svg } = await svgCard(thread, downloaded)
  assert.equal(svg.match(/<image /g)?.length, 8)
  assert.match(svg, /rotate\(90\)/)
  assert.doesNotMatch(svg, /不应渲染的 Alt/)
  let last = -1
  for (const photo of photos) {
    const at = svg.indexOf(downloaded.get(photo.media_url_https)!)
    assert.ok(at > last)
    last = at
  }
  downloaded.set(photos[7]!.media_url_https, png(10, 30, 0xffffff))
  const { svg: mixed } = await svgCard(thread, downloaded)
  assert.match(
    await card(
      thread,
      new Map(photos.map((p, i) => [p.media_url_https, strip(i * 40, 40, 140)])),
      new AbortController().signal,
    ),
    /^data:image\/png;base64,iVBO/,
  )
  assert.doesNotMatch(mixed, /rotate\(90\)/)
  assert.equal(mixed.match(/stroke-width="1"/g)?.length, 8)
})
