import plugin from "../dist/plugin.js"
import { example } from "./fixture"

export default {
  setup(ctx) {
    const out = []
    const receive = ctx.bot("fixture", (msg) => {
      const img = msg.segments?.[0]
      out.push([msg.quote, msg.thread, img?.name, img?.src?.slice(0, 27), msg.text])
    })
    ctx.action("send", async (text) => {
      out.length = 0
      await receive({ id: "msg", channel: "room", thread: "thread", author: "test", text })
      return out
    })
    return plugin.setup({
      ...ctx,
      async fetch(url, init) {
        if (url.startsWith("https://pbs.twimg.com/")) {
          if (init.headers) throw Error("unexpected media credentials")
          return new Response(
            Buffer.from(
              "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
              "base64",
            ),
            { headers: { "content-type": "image/png" } },
          )
        }
        if (
          init.headers.referer !== "https://x.com/river/status/20?s=20" ||
          !init.headers["user-agent"]?.includes("Chrome/") ||
          init.headers["accept-language"] !== "zh-CN,zh;q=0.9,zh-TW;q=0.8" ||
          !url.includes("%26features%3D") ||
          !url.includes("%26fieldToggles%3D") ||
          init.headers.priority !== "u=1, i" ||
          init.headers["x-csrf-token"] !== "csrf-test" ||
          init.headers.authorization !== "Bearer auth-test" ||
          !init.headers.cookie.includes("session-test")
        )
          throw Error("wrong session headers")
        return new Response(JSON.stringify(example()))
      },
    })
  },
}
