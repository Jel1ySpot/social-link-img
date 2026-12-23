import { h, type Plugin, type Received } from "../pi-bot/sdk"
import { conversation } from "./posts"
import { CardError, detail, images } from "./x"
import { documentHTML } from "./card"
import { render } from "./browser"

export function links(message: Pick<Received, "segments" | "text">) {
  const text =
    message.segments?.map((s) => (s.type === "text" ? s.text : " ")).join("") ?? message.text
  const re =
    /(?<![\w./@%?=&-])(?:https?:\/\/)?(?:(?:www|mobile)\.)?x\.com\/(?:[a-z0-9_]{1,15}\/status(?:es)?|i\/web\/status)\/([1-9]\d{0,19})(?![\w-])/gi
  return [...new Set(Array.from(text.matchAll(re), (m) => m[1]!))]
}

export default {
  setup(ctx) {
    const { values } = ctx
    // Serialize heavy renders across incoming messages. A stopped scope cancels queued jobs too.
    let pending = Promise.resolve()
    ctx.on("bot.message", async (message, meta) => {
      const ids = links(message).slice(0, Number(values.maxLinks ?? 3))
      if (!ids.length) return
      const signal = AbortSignal.any([ctx.signal, meta.signal])
      const job = pending.then(async () => {
        for (const id of ids) {
          if (signal.aborted) return
          const deadline = AbortSignal.any([signal, AbortSignal.timeout(90000)])
          try {
            const thread = await conversation(
              id,
              (key) => detail(ctx.fetch, values, key, deadline),
              Number(values.depth ?? 12),
              deadline,
            )
            const media = await images(ctx.fetch, thread, deadline)
            const html = documentHTML(thread, media)
            let page = 0
            for await (const data of render(html, deadline)) {
              deadline.throwIfAborted()
              await message.reply([h.image(data, `x-${id}-${++page}.jpg`)], { quote: true })
            }
          } catch (error) {
            if (signal.aborted) return
            const reason =
              error instanceof CardError
                ? error.message
                : deadline.aborted
                  ? "处理超时。"
                  : "获取或发送图片失败。"
            await message.reply("X 卡片 · " + reason, { quote: true })
          }
        }
      })
      pending = job.catch(() => {})
      await job
    })
    ctx.dispose(() => pending)
  },
} satisfies Plugin
