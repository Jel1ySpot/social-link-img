import bundle from "../dist/plugin.cjs"
import { createHash } from "node:crypto"
import { example, response, tweet } from "./fixture"

export default {
  setup(ctx) {
    const out = []
    let translations = 0
    ctx.provider("fixture", ["translator"], (req) => {
      translations++
      const input = JSON.parse(req.messages.at(-1).content)
      if (
        req.options?.temperature !== 0 ||
        req.options?.maxTokens !== 500 ||
        req.options?.response_format?.type !== "json_object" ||
        input[0].text !== "Good morning" ||
        input[0].source_language !== "en"
      )
        throw Error("translation input")
      return JSON.stringify({ 0: "早上好" })
    })
    ctx.action("translations", () => translations)
    let incoming
    ctx.on("bot.message", ({ text, segments, channel, thread }) => {
      incoming = { text, segments, channel, thread }
    })
    ctx.action("incoming", () => incoming)
    let sample,
      reverse = false,
      broken = false
    const receive = ctx.bot("fixture", (msg) => {
      const img = msg.segments?.[0]
      const digest = img?.src && createHash("sha256").update(img.src).digest("hex")
      const height = img?.src && Buffer.from(img.src.slice(22, 54), "base64").readUInt32BE(20)
      out.push([msg.quote, msg.thread, img?.name, img?.src?.slice(0, 34), msg.text, digest, height])
    })
    ctx.action("send", async (text) => {
      out.length = 0
      await receive({ id: "msg", channel: "room", thread: "thread", author: "test", text })
      return out
    })
    ctx.action("miniapp", async () => {
      out.length = 0
      const data = JSON.stringify({
        app: "com.tencent.miniapp_01",
        meta: { detail_1: { qqdocurl: "https://b23.tv/AbCde" } },
      })
      await receive({
        id: "qq",
        channel: "room",
        thread: "thread",
        author: "test",
        text: "[小程序]",
        segments: [
          { type: "custom", kind: "onebot:json", data: { data } },
          { type: "text", text: "https://www.bilibili.com/video/BV17x411w7KC?p=2" },
        ],
      })
      return out
    })
    ctx.action("reverse-images", async () => {
      reverse = true
      out.length = 0
      try {
        await receive({
          id: "reverse",
          channel: "room",
          thread: "thread",
          author: "test",
          text: "https://x.com/river/status/20?s=20",
        })
        return out[0]?.[6] ?? 0
      } finally {
        reverse = false
      }
    })
    ctx.action("broken-image", async () => {
      broken = true
      out.length = 0
      try {
        await receive({
          id: "broken",
          channel: "room",
          thread: "thread",
          author: "test",
          text: "https://x.com/river/status/20?s=20",
        })
        return out
      } finally {
        broken = false
      }
    })
    ctx.action("mask-test", async (masked) => {
      const post = tweet("20", masked ? "前***后" : "前习近平后")
      post.core.user_results.result.core = {
        name: masked ? "姓名***" : "姓名習近平",
        screen_name: masked ? "***_demo" : "XJP_demo",
      }
      sample = response(post)
      out.length = 0
      try {
        await receive({
          id: "mock",
          channel: "room",
          author: "test",
          text: "https://x.com/river/status/20?s=20",
        })
        return out[0]?.[5] ?? ""
      } finally {
        sample = undefined
      }
    })
    return (bundle.default ?? bundle).setup({
      ...ctx,
      async fetch(url, init) {
        if (
          !url.startsWith("https://x.com/") &&
          (init.headers?.cookie || init.headers?.authorization || init.headers?.["x-csrf-token"])
        )
          throw Error("unexpected X session")
        if (url === "https://b23.tv/AbCde" && init.redirect === "manual")
          return new Response(null, {
            status: 302,
            headers: {
              location: "https://www.bilibili.com/video/BV17x411w7KC?p=2&share_source=qq",
            },
          })
        if (url === "https://api.bilibili.com/x/web-interface/view?bvid=BV17x411w7KC")
          return Response.json({
            code: 0,
            data: {
              bvid: "BV17x411w7KC",
              title: "相机测试",
              owner: { name: "小林", mid: 12 },
              pages: [{}, { duration: 83, part: "日落" }],
              pic: "http://i0.hdslb.com/bfs/archive/demo.jpg",
              stat: { coin: 12, view: 450 },
            },
          })
        if (url === "https://i0.hdslb.com/bfs/archive/demo.jpg")
          return new Response(Buffer.from(__EDGE_SAMPLES__[0], "base64"), {
            headers: { "content-type": "image/png" },
          })
        if (url.startsWith("https://pbs.twimg.com/")) {
          if (init.headers) throw Error("unexpected media credentials")
          if (broken && url.includes("/b.png")) return new Response(null, { status: 404 })
          return new Response(
            Buffer.from(__EDGE_SAMPLES__[Number(url.includes("/b.png") !== reverse)], "base64"),
            { headers: { "content-type": "image/png" } },
          )
        }
        if (
          init.headers.referer !== "https://x.com/river/status/20?s=20" ||
          !init.headers["user-agent"]?.includes("Chrome/") ||
          init.headers["accept-language"] !== "zh-CN,zh;q=0.9,zh-TW;q=0.8" ||
          !url.includes("&features=") ||
          !url.includes("&fieldToggles=") ||
          init.headers.priority !== "u=1, i" ||
          init.headers["x-csrf-token"] !== "csrf-test" ||
          init.headers.authorization !== "Bearer auth-test" ||
          !init.headers.cookie.includes("session-test")
        )
          throw Error("wrong session headers")
        if (
          !sample &&
          JSON.parse(new URL(url).searchParams.get("features"))
            .responsive_web_grok_show_grok_translated_post
        ) {
          return Response.json(
            response({
              ...tweet("20", "Good morning"),
              grok_translated_post_with_availability: { data: { source_language: "en" } },
            }),
          )
        }
        return new Response(JSON.stringify(sample ?? example(true)))
      },
    })
  },
}
