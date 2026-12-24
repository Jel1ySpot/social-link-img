import test from "node:test"
import assert from "node:assert/strict"
import jsQR from "jsqr"
import { PNG } from "pngjs"
import { h } from "../pi-bot/sdk"
import { links } from "../src/index"
import { fromCard, resolveVideo, videoDetail } from "../src/bili"
import { images } from "../src/media"
import { card } from "../src/render"
import { inspectCard } from "./inspect"
import { indexPosts, type Thread } from "../src/posts"
import { response, tweet } from "./fixture"
import { png } from "./png"

const signal = new AbortController().signal
const bv = "BV17x411w7KC"
const url = "https://www.bilibili.com/video/" + bv
const share = "https://b23.tv/AbcdE"
const mini = JSON.stringify({
  app: "com.tencent.miniapp_01",
  meta: { detail_1: { qqdocurl: share + "?share_source=qq" } },
})

test("视频号、长短链及 QQ 小程序和 X 按消息顺序去重，不扫描无关链接和图片", () => {
  assert.deepEqual(
    links({
      text:
        "【视频】" +
        url +
        "/?p=2&share_source=qq。 m.bilibili.com/video/av170001/  " +
        bv +
        " av170001 bili2233.cn/QrT b23.tv/AbCd",
    }),
    [bv + "?p=2", "av170001", bv, "bili2233.cn/QrT", "b23.tv/AbCd"],
  )
  assert.deepEqual(
    links({
      text: "x.com/i/status/9",
      segments: [
        h.text("x.com/i/status/44 "),
        h.custom("onebot:json", { data: mini }),
        h.text(" b23.tv/AbcdE https://www.bil"),
        h.text("ibili.com/video/" + bv),
        h.custom("onebot:share", { url }),
        h.image(url),
      ],
    }),
    ["44", "b23.tv/AbcdE", bv],
  )
  assert.deepEqual(
    links({
      text:
        "example.bilibili.com/video/" +
        bv +
        " https://badb23.tv/xx https://b23.tv.evil/test https://example.org/?url=" +
        url +
        " https://example.org/" +
        bv +
        " x" +
        bv +
        " " +
        bv +
        "xx av0",
    }),
    [],
  )
})

test("QQ 分享兼容嵌套 JSON、转义斜杠、URL 编码、XML 与视频页路径", () => {
  const parse = (data: string) => fromCard("onebot:json", { data })
  assert.equal(parse(mini.replaceAll("/", "\\/"))?.id, "b23.tv/AbcdE")
  assert.equal(parse(JSON.stringify(mini))?.id, "b23.tv/AbcdE")
  assert.equal(parse(encodeURIComponent(mini))?.id, "b23.tv/AbcdE")
  assert.equal(
    parse(JSON.stringify({ meta: { news: { jumpUrl: encodeURIComponent(url) } } }))?.id,
    bv,
  )
  assert.deepEqual(
    parse(
      JSON.stringify({
        meta: { detail_1: { qqdocurl: share, jumpUrl: "pages/video/video.html?avid=170001&p=2" } },
      }),
    ),
    { id: "av170001", page: 2 },
  )
  assert.equal(parse(JSON.stringify({ meta: { detail_1: { bvid: bv, qqdocurl: share } } }))?.id, bv)
  assert.deepEqual(
    fromCard("onebot:xml", { data: '<msg url="' + url + '?share_source=qq&amp;p=2" />' }),
    { id: bv, page: 2 },
  )
  assert.equal(parse("{bad" + bv), undefined)
  assert.equal(parse(JSON.stringify({ title: bv, preview: url })), undefined)
  assert.equal(fromCard("other:json", { data: mini }), undefined)
})

test("短链逐跳限制 B 站域名，保留分 P，不带 X 会话", async () => {
  const calls: string[] = []
  const target = await resolveVideo(
    async (input, init) => {
      calls.push(String(input))
      assert.equal(init?.redirect, "manual")
      assert.ok(init?.signal)
      assert.deepEqual([...new Headers(init?.headers).keys()].sort(), ["referer", "user-agent"])
      return new Response(null, {
        status: 302,
        headers: { location: calls.length === 1 ? share : url + "/?p=2&share_source=qq" },
      })
    },
    { id: "bili22.cn/aa", page: 1 },
    signal,
  )
  assert.deepEqual(calls, ["https://bili22.cn/aa", share])
  assert.deepEqual(target, { id: bv, page: 2 })
  for (const location of [
    "https://b23.tv.evil/Abc",
    "https://127.0.0.1/video/" + bv,
    "https://evil.com@b23.tv/Abc",
    "https://b23.tv:8443/abc",
    "https://www.bilibili.com/read/cv5678",
  ]) {
    let requests = 0
    await assert.rejects(
      resolveVideo(
        async () => {
          requests++
          return new Response(null, { status: 302, headers: { location } })
        },
        { id: "b23.tv/abc", page: 1 },
        signal,
      ),
      /短链接/,
    )
    assert.equal(requests, 1)
  }
  await assert.rejects(
    resolveVideo(async () => assert.fail(), { id: "b23.tv/abc", page: 1 }, AbortSignal.abort()),
    { name: "AbortError" },
  )
})

const detail = {
  code: 0,
  data: {
    bvid: bv,
    aid: 170001,
    pic: "http://i0.hdslb.com/cover.jpg",
    title: "剪辑教程",
    owner: { name: "小林", mid: 234, face: "//i2.hdslb.com/avatar.jpg" },
    pubdate: 1700000000,
    desc: "第一行\n最后一行",
    pages: [
      { part: "开场", duration: 12 },
      { part: "配色", duration: 3723 },
    ],
    stat: { view: 1000, danmaku: 120, like: 34, coin: 6, favorite: 87, share: 96, reply: 0 },
  },
}
const dummy = async () => Response.json(detail)

async function scanned(thread: Thread, media: Map<string, string>) {
  const { draw } = await inspectCard(thread, media)
  const data = await card(thread, media, signal)
  const img = PNG.sync.read(Buffer.from(data.split(",")[1]!, "base64"))
  const k = img.width / 720
  return draw
    .filter((d) => d.kind === "qr")
    .map((d) => {
      const side = Math.ceil(d.size * k) + 4
      const crop = new PNG({ width: side, height: side })
      PNG.bitblt(img, crop, Math.floor(d.x * k) - 2, Math.floor(d.y * k) - 2, side, side, 0, 0)
      const decoded = jsQR(new Uint8ClampedArray(crop.data), side, side)
      if (thread.posts[0]?.video) {
        // Keep the original header size while softening the white square.
        assert.equal(d.size, 82)
        const red = (x: number, y: number) => crop.data[(y * side + x) * 4]!
        assert.ok(red(3, 3) < 50)
        assert.ok(red(9, Math.floor(side / 2)) > 140 && red(9, Math.floor(side / 2)) < 185)
      }
      return decoded?.data
    })
}

test("公开详情、封面与头像生成完整 B 站卡片，扫码可打开原分 P", async () => {
  const post = await videoDetail(
    async (input, init) => {
      assert.equal(String(input), "https://api.bilibili.com/x/web-interface/view?aid=170001")
      assert.equal(init?.redirect, "error")
      assert.deepEqual([...new Headers(init?.headers).keys()].sort(), ["referer", "user-agent"])
      return dummy()
    },
    { id: "av170001", page: 2 },
    signal,
  )
  const thread = { posts: [post] }
  const media = await images(
    async (input, init) => {
      assert.match(String(input), /^https:\/\/i[02]\.hdslb\.com\//)
      assert.equal(init?.redirect, "error")
      assert.equal(new Headers(init?.headers).get("cookie"), null)
      const data = png(480, 270, 0x335577)
      return new Response(Buffer.from(data.split(",")[1]!, "base64"), {
        headers: { "content-type": "image/png" },
      })
    },
    thread,
    signal,
  )
  assert.equal(media.size, 2)
  const { description } = await inspectCard(thread, media)
  for (const value of [
    "剪辑教程",
    "P2 / 2",
    "配色",
    "1:02:03",
    "小林",
    "UID 234",
    "最后一行",
    "icon-投币",
    "icon-播放",
    "icon-弹幕",
    "icon-回复",
  ])
    assert.ok(description.includes(value), value)
  assert.doesNotMatch(description, /x\.com|icon-x/)
  assert.deepEqual(await scanned(thread, media), [url + "?p=2"])
})

test("上文、X 主帖及引用各自生成可解码二维码，不包含用户名和分享参数", async () => {
  const ids = ["2135270506551288241", "2135630769615958328", "2135646727986434084"]
  const posts = indexPosts(
    response(tweet(ids[0]!, "上文"), {
      ...tweet(ids[1]!, "主帖"),
      quoted_status_result: { result: tweet(ids[2]!, "引用帖") },
    }),
  )
  assert.deepEqual(
    await scanned({ posts: [...posts.values()] }, new Map()),
    ids.map((id) => "https://x.com/i/status/" + id),
  )
})

test("视频失效、分 P 不存在或图片域名不合法时停止生成卡片", async () => {
  const target = { id: bv, page: 1 }
  await assert.rejects(
    videoDetail(async () => Response.json({ code: -404 }), target, signal),
    /视频不可用/,
  )
  await assert.rejects(videoDetail(dummy, { id: bv, page: 3 }, signal), /分 P/)
  const post = await videoDetail(dummy, target, signal)
  post.avatar = undefined
  post.blocks = [{ pictures: [{ url: "https://i0.hdslb.com.evil.example/cover.jpg" }] }]
  await assert.rejects(
    images(async () => assert.fail(), { posts: [post] }, signal),
    /图片加载失败/,
  )
})
