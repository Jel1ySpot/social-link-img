import test from "node:test"
import assert from "node:assert/strict"
import {
  h,
  type Context,
  type Meta,
  type Middleware,
  type Received,
  type Segment,
} from "../pi-bot/sdk"
import { PNG } from "pngjs"
import { strip, png } from "./png"
import plugin from "../src/index"
import { example, response, tweet } from "./fixture"

const signal = new AbortController().signal
const meta = { signal, id: "inbound", origin: "fixture" }
const link = "https://x.com/river/status/20?tracking=secret"
const bv = "BV17x411w7KC"
const mini = h.custom("onebot:json", {
  data: JSON.stringify({ meta: { detail_1: { qqdocurl: "https://b23.tv/demo" } } }),
})
function input(segments: Segment[]): Received {
  return {
    ...h.message(segments),
    bot: "fixture",
    channel: "room",
    author: "user",
    thread: "thread",
    id: "msg",
    quote: "orig",
    raw: { keep: true },
    reply: async () => assert.fail("unexpected reply"),
  }
}
function setup(fetch: typeof globalThis.fetch, values = {}) {
  let use!: Middleware<"bot.message">
  plugin.setup({
    values: {
      middleware: true,
      autoReply: false,
      cookie: "auth_token=mock; ct0=csrf",
      auth: "test",
      ...values,
    },
    signal,
    dataPath: ".test",
    get: () => undefined,
    ui: () => {},
    action: () => {},
    dispose: () => {},
    use: (name: string, fn: typeof use) => {
      assert.equal(name, "bot.message")
      use = fn
    },
    fetch,
  } as unknown as Context)
  return async (message: Received, options: Meta = meta, fail = false) => {
    const deliveries: Received[] = []
    try {
      await use(
        message,
        async (value = message) => {
          deliveries.push(value)
          if (fail) throw Error("downstream")
        },
        options,
      )
    } finally {
      assert.equal(deliveries.length, options.signal.aborted ? 0 : 1)
    }
    return deliveries[0]!
  }
}

test("中间件替换跨段和重复链接，保留标点、提及、表情、附件与消息上下文", async () => {
  let hits = 0
  const run = setup(
    async (url) => {
      if (String(url).startsWith("https://pbs.twimg.com/"))
        return imageResponse(strip(String(url).includes("b.png") ? 60 : 0, 60, 160))
      hits++
      return Response.json(example(true))
    },
    { blurSensitive: true },
  )
  const original = input([
    h.at("42"),
    h.text("看看 https://x.com/ri"),
    h.text("ver/status/20?tracking=secret。"),
    h.face("1"),
    h.text(link + "!"),
    h.image("https://example.org/keep.png"),
  ])
  const out = await run(original)
  assert.equal(hits, 1)
  assert.equal(out.reply, original.reply)
  assert.equal(out.raw, original.raw)
  assert.equal(out.thread, original.thread)
  assert.equal(out.quote, original.quote)
  assert.deepEqual(
    out.segments?.map((s) => s.type),
    ["at", "text", "custom", "image", "text", "face", "custom", "text", "image"],
  )
  const item = out.segments![2]!
  assert.ok(item.type === "custom" && item.kind === "social-link-img:x")
  assert.deepEqual(item, out.segments![6])
  const picture = out.segments![3]!
  assert.ok(picture.type === "image")
  const joined = PNG.sync.read(Buffer.from(picture.src!.split(",")[1]!, "base64"))
  assert.deepEqual([joined.width, joined.height], [120, 160])
  assert.equal(item.data.id, "20")
  assert.equal(item.data.url, "https://x.com/i/status/20")
  assert.match(item.data.text!, /The last word is visible/)
  assert.equal(JSON.parse(item.data.parents!)[0].id, "10")
  assert.deepEqual(JSON.parse(item.data.parents!)[0].media, [])
  assert.equal(JSON.parse(item.data.quote!).id, "6")
  assert.equal(JSON.parse(item.data.stats!).喜欢, "1234")
  assert.doesNotMatch(JSON.stringify(item), /tracking|auth_token|csrf|secret/)
  assert.equal(out.text, h.message(out.segments!).text)
  assert.match(out.text, /看看 .*光线.*。.*!/)
  assert.doesNotMatch(out.text, /x\.com/)
  assert.match(original.text, /tracking/)
})

test("短链、分 P 和小程序复用详情，失败和超过上限的链接保留原样", async () => {
  const calls: string[] = []
  const run = setup(async (url) => {
    calls.push(String(url))
    if (String(url).startsWith("https://i0.hdslb.com/")) return imageResponse(png(48, 27, 0x334455))
    if (String(url).startsWith("https://b23.tv/"))
      return new Response(null, {
        status: 302,
        headers: { location: "https://www.bilibili.com/video/" + bv + "?p=2" },
      })
    if (String(url).startsWith("https://x.com/")) return new Response(null, { status: 404 })
    return Response.json({
      code: 0,
      data: {
        bvid: bv,
        title: "分集",
        owner: { name: "小林", mid: 123 },
        pages: [{}, { part: "山水", duration: 65 }],
        pic: "https://i0.hdslb.com/cover.jpg",
        desc: "内容",
      },
    })
  })
  const out = await run(
    input([mini, h.text(" https://www.bilibili.com/video/" + bv + "?p=2. " + link + " av170001")]),
  )
  assert.equal(calls.length, 4)
  const part = out.segments![0]!
  assert.ok(part.type === "custom" && part.kind === "social-link-img:bili")
  assert.equal(part.data.page, "2")
  assert.equal(part.data.duration, "01:05")
  assert.match(part.data.text!, /山水/)
  assert.equal(out.segments![1]?.type, "image")
  assert.deepEqual(part, out.segments![3])
  assert.ok(out.text.endsWith(". " + link + " av170001"))
})

test("中间件纯文本输入也可打码，异常和超限完整透传，后续失败不重试", async () => {
  const message = { ...input([h.text(link)]), segments: undefined }
  const run = setup(async () => Response.json(response(tweet("20", "甲习近平乙"))))
  const out = await run(message)
  assert.match(out.text, /甲\*\*\*乙/)
  assert.doesNotMatch(JSON.stringify(out.segments), /习近平/)
  await assert.rejects(run(message, meta, true), /downstream/)
  const pass = setup(async () => {
    throw Error("network")
  })
  assert.equal(await pass(message), message)
  const none = input([h.text("无分享"), h.custom("other:json", { data: link })])
  assert.equal(await pass(none), none)
  const long = setup(async () => Response.json(response(tweet("20", "x".repeat(66000)))))
  assert.equal(await long(message), message)
  const mixed = setup(async () =>
    Response.json(response(tweet("20", "x".repeat(66000)), tweet("21", "可读"))),
  )
  const partial = await mixed(input([h.text(link + " x.com/i/status/21")]))
  assert.ok(partial.text.startsWith(link + " "))
  assert.match(partial.text, /可读/)
  assert.equal(partial.segments![1]!.type, "custom")
})

test("同时启用只请求一次详情，媒体失败仍传递结构化消息", async () => {
  let fetches = 0,
    sent = 0
  const run = setup(
    async (url) => {
      if (String(url).startsWith("https://x.com/")) {
        fetches++
        return Response.json(example())
      }
      return new Response(null, { status: 404 })
    },
    { autoReply: true },
  )
  const msg = input([h.text(link)])
  msg.reply = async (content) => {
    sent++
    assert.match(String(content), /图片加载失败/)
  }
  const out = await run(msg)
  assert.equal(fetches, 1)
  assert.equal(sent, 1)
  assert.equal(out.segments![0]!.type, "custom")
})

test("取消时中止中间件请求，不发送也不继续分发", async () => {
  const controller = new AbortController()
  const run = setup(async (_, init) => {
    controller.abort()
    init!.signal!.throwIfAborted()
    throw Error("not cancelled")
  })
  await run(input([h.text(link)]), { ...meta, signal: controller.signal })
})

function imageResponse(src: string) {
  return new Response(Buffer.from(src.split(",")[1]!, "base64"), {
    headers: { "content-type": "image/png" },
  })
}

test("多张连续切片超过 20:9 顺时针旋转，附件保持清晰且不加卡片边框", async () => {
  const pieces = Array.from({ length: 7 }, (_, i) => strip(i * 60, 60, 160))
  const base = tweet("20", "全景")
  const media = pieces.map((_, i) => ({
    type: "photo",
    media_url_https: "https://pbs.twimg.com/media/" + i + ".png",
  }))
  const post = {
    ...base,
    legacy: { ...base.legacy, possibly_sensitive: true, extended_entities: { media } },
  }
  const calls: string[] = []
  const run = setup(
    async (url) => {
      calls.push(String(url))
      if (String(url).startsWith("https://x.com/")) return Response.json(response(post))
      return imageResponse(pieces[Number(String(url).match(/(\d+)\.png/)![1])]!)
    },
    { blurSensitive: true, autoReply: true },
  )
  const msg = input([h.text(link)])
  let replies = 0
  msg.reply = async (parts) => {
    replies++
    assert.ok(typeof parts !== "string" && parts[0]?.type === "image")
  }
  const out = await run(msg)
  assert.equal(calls.length, 8)
  assert.equal(replies, 1)
  assert.equal(out.segments!.length, 2)
  const img = out.segments![1]!
  assert.ok(img.type === "image")
  const actual = PNG.sync.read(Buffer.from(img.src!.split(",")[1]!, "base64"))
  const source = PNG.sync.read(Buffer.from(strip(0, 420, 160).split(",")[1]!, "base64"))
  assert.deepEqual([actual.width, actual.height], [160, 420])
  let diff = 0
  for (let y = 0; y < 160; y++)
    for (let x = 0; x < 420; x++)
      for (let i = 0; i < 4; i++) {
        diff = Math.max(
          diff,
          Math.abs(source.data[(y * 420 + x) * 4 + i]! - actual.data[(x * 160 + 159 - y) * 4 + i]!),
        )
      }
  assert.ok(diff <= 2, "最大通道偏差 " + diff)
})

test("不连续的图片保持原样，排除头像，保留原附件并遵守宿主媒体上限", async () => {
  const a = png(20, 30, 0x111111),
    b = png(20, 30, 0xeeeeee)
  const base = tweet("20", "内容")
  const user = base.core.user_results.result
  const media = ["a", "b"].map((key) => ({
    type: "photo",
    media_url_https: "https://pbs.twimg.com/media/" + key + ".png",
  }))
  const post = {
    ...base,
    core: {
      user_results: {
        result: {
          ...user,
          avatar: {
            image_url_https: "https://pbs.twimg.com/profile_images/1/a.jpg",
            image_url: "https://pbs.twimg.com/profile_images/1/a.jpg",
          },
        },
      },
    },
    legacy: { ...base.legacy, extended_entities: { media } },
  }
  const calls: string[] = []
  const run = setup(async (url) => {
    calls.push(String(url))
    if (String(url).startsWith("https://x.com/")) return Response.json(response(post))
    return imageResponse(String(url).includes("a.png") ? a : b)
  })
  const msg = await run(input([h.text(link)]))
  assert.deepEqual(
    msg.segments!.slice(1).map((s) => s.type === "image" && s.src),
    [a, b],
  )
  const original = Array.from({ length: 11 }, (_, i) =>
    h.image("https://example.com/" + i + ".png"),
  )
  const limited = await run(input([h.text(link), ...original]))
  assert.equal(limited.segments!.length, 13)
  assert.deepEqual(limited.segments!.slice(2), h.message(original).segments)
  assert.equal(calls.length, 6)
  assert.ok(!calls.some((c) => c.includes("profile_images")))
})

test("原消息已占用大部分内嵌容量时缩小拼图，保留原有附件和消息顺序", async () => {
  const run = setup(async (url) => {
    if (String(url).startsWith("https://x.com/")) return Response.json(example())
    return imageResponse(strip(String(url).includes("b.png") ? 60 : 0, 60, 160))
  })
  const remaining = 4096
  const file =
    "data:application/octet-stream;base64," +
    Buffer.alloc(8 * 1024 * 1024 - remaining).toString("base64")
  const out = await run(input([h.text(link), h.file(file, "keep.bin")]))
  assert.deepEqual(
    out.segments!.map((s) => s.type),
    ["custom", "image", "file"],
  )
  const img = out.segments![1]!
  const original = out.segments![2]!
  assert.ok(original.type === "file" && original.src === file)
  assert.ok(img.type === "image" && img.size! <= remaining)
  const joined = PNG.sync.read(Buffer.from(img.src!.split(",")[1]!, "base64"))
  assert.ok(joined.width > 0 && joined.width < 120)
  assert.equal(joined.height, Math.round((joined.width * 160) / 120))
})
