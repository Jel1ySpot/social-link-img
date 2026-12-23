import test from "node:test"
import assert from "node:assert/strict"
import { card, svgCard } from "../src/render"
import { indexPosts, type Post } from "../src/posts"
import { images } from "../src/x"
import { tweet, response } from "./fixture"
import { png } from "./png"

const media = new Map([
  ["a", png(10, 40, 0xca523d)],
  ["b", png(10, 50, 0x5288ec)],
  ["boundary", png(10, 30, 0x438877)],
  ["normal", png(10, 10, 0x433361)],
  ["other", png(11, 40, 0xbfaa15)],
])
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
function boxes(...posts: Post[]) {
  const { svg } = svgCard({ posts }, media)
  return Array.from(
    svg.matchAll(/<image x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g),
    (m) => ({ x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), h: Number(m[4]) }),
  )
}

test("所有图等宽且严格窄于 1:3 时等比拼接，同一行共享细边框", () => {
  const p = post("a", "b")
  const [a, b] = boxes(p)
  assert.ok(a && b)
  assert.equal(a.y, b.y)
  assert.equal(a.x + a.w, b.x)
  assert.equal(a.w, b.w)
  assert.equal(a.h, 4 * a.w)
  assert.equal(b.h, 5 * b.w)
  const { svg } = svgCard({ posts: [p] }, media)
  assert.ok(svg.indexOf(media.get("a")!) < svg.indexOf(media.get("b")!))
  assert.equal(svg.match(/stroke-width="1"/g)?.length, 1)
  assert.equal(boxes(post("a"))[0]?.w, 2 * a.w)
})
test("有普通图、正好 1:3 或宽度不一，所有图片都纵排，跨内容块也不拼子集", () => {
  for (const url of ["normal", "boundary", "other"]) {
    const p = post("a", "b", "a")
    p.blocks.push({ text: "间隔" }, { pictures: [{ url }] })
    for (const item of [p, post("a", "b", url, "a")]) {
      const list = boxes(item)
      assert.equal(list.length, 4)
      for (let i = 1; i < 4; i++) assert.ok(list[i]!.y >= list[i - 1]!.y + list[i - 1]!.h)
    }
  }
})
test("忽略头像，按上文、主帖和嵌套引用分别判断", () => {
  const list = boxes(post("a", "b"), {
    ...post("a", "normal"),
    avatar: "other",
    quote: post("b", "a"),
  })
  assert.equal(list.length, 7)
  assert.equal(list[0]!.y, list[1]!.y)
  assert.ok(list[3]!.y < list[4]!.y)
  assert.equal(list[5]!.y, list[6]!.y)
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

test("仅当整组拼图宽高比严格超过 20:9 时顺时针旋转，旋转后的高度用于排版", async () => {
  const pictures = Array(8).fill("strip")
  const gallery = post(...pictures)
  function layout(height: number, p = gallery) {
    const map = new Map(media)
    map.set("strip", png(10, height, 0x497ea4))
    return svgCard({ posts: [p] }, map)
  }
  const rotated = layout(35)
  const edge = layout(36)
  assert.match(rotated.svg, /rotate\(90\)/)
  assert.equal(rotated.svg.match(/<image /g)?.length, 8)
  assert.doesNotMatch(edge.svg, /rotate\(90\)/)
  assert.doesNotMatch(layout(37).svg, /rotate\(90\)/)
  assert.doesNotMatch(layout(35, post(...pictures, "normal")).svg, /rotate\(90\)/)
  assert.ok(rotated.height > edge.height + 1000)
  const quote = layout(35, { ...post("normal"), quote: gallery })
  assert.equal(quote.svg.match(/rotate\(90\)/g)?.length, 1)
  assert.match(
    await card(
      { posts: [gallery] },
      new Map([["strip", png(10, 35, 0x497ea4)]]),
      new AbortController().signal,
    ),
    /^data:image\/png;base64,iVBO/,
  )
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
      const data = png(10, 35, 0x444400 + i)
      return new Response(Buffer.from(data.split(",")[1]!, "base64"), {
        headers: { "Content-Type": "image/png" },
      })
    },
    thread,
    new AbortController().signal,
  )
  assert.equal(downloaded.size, 8)
  const { svg } = svgCard(thread, downloaded)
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
  const mixed = svgCard(thread, downloaded).svg
  assert.doesNotMatch(mixed, /rotate\(90\)/)
  assert.equal(mixed.match(/stroke-width="1"/g)?.length, 8)
})
