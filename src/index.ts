import { h, type Plugin, type Received } from "../pi-bot/sdk"
import { conversation } from "./posts"
import { CardError, detail, images } from "./x"
import { cards } from "./render"

function shares(message: Pick<Received, "segments" | "text">) {
  const text =
    message.segments?.map((s) => (s.type === "text" ? s.text : " ")).join("") ?? message.text
  const re =
    /(?<![\w./@%?=&-])(?:https?:\/\/)?(?:(?:www|mobile)\.)?x\.com\/(?:([a-z0-9_]{1,15})\/status(?:es)?|i\/web\/status)\/([1-9]\d{0,19})(?![\w-])/gi
  const found = new Map<string, string>()
  for (const [, handle, id] of text.matchAll(re)) {
    if (id && !found.has(id)) found.set(id, handle ?? "i")
  }
  return found
}

export function links(message: Pick<Received, "segments" | "text">) {
  return [...shares(message).keys()]
}

function limit(value: unknown, fallback: number, maximum: number, label: string) {
  const text = String(value ?? "").trim()
  if (!text) return fallback
  const count = Number(text)
  if (!/^\d+$/.test(text) || count < 1 || count > maximum)
    throw Error(`${label}需填写 1 至 ${maximum} 的整数`)
  return count
}

export default {
  setup(ctx) {
    const { values } = ctx
    const depth = limit(values.depth, 12, 40, "回复链最多显示帖数")
    const maxLinks = limit(values.maxLinks, 3, 10, "每条消息最多处理的链接数")
    // Serialize heavy renders across incoming messages. A stopped scope cancels queued jobs too.
    let pending = Promise.resolve()
    ctx.action("test-render", async (_, request) => {
      const signal = AbortSignal.any([ctx.signal, request, AbortSignal.timeout(15000)])
      const job = pending.then(async () => {
        const sample = cards(
          {
            posts: [
              {
                id: "1",
                handle: "test",
                name: "渲染自检",
                verified: false,
                date: "",
                blocks: [{ text: "中文排版 · Pi Bot" }],
                stats: [],
              },
            ],
          },
          new Map(),
          signal,
        )
        let pages = 0,
          bytes = 0
        for await (const image of sample) {
          const data = Buffer.from(image.slice(image.indexOf(",") + 1), "base64")
          if (!((data[0] === 255 && data[1] === 216) || (data[0] === 137 && data[1] === 80)))
            throw new CardError("无效的卡片图片")
          pages++
          bytes += data.length
        }
        return { ok: pages === 1 && bytes > 0, pages, bytes }
      })
      pending = job.then(
        () => {},
        () => {},
      )
      return job
    })
    ctx.on("bot.message", async (message, meta) => {
      const posts = [...shares(message)].slice(0, maxLinks)
      if (!posts.length) return
      const signal = AbortSignal.any([ctx.signal, meta.signal])
      const job = pending.then(async () => {
        for (const [id, handle] of posts) {
          if (signal.aborted) return
          const deadline = AbortSignal.any([signal, AbortSignal.timeout(90000)])
          try {
            const thread = await conversation(
              id,
              (key) => detail(ctx.fetch, values, key, deadline, key === id ? handle : "i"),
              depth,
              deadline,
            )
            const media = await images(ctx.fetch, thread, deadline)
            let page = 0
            for await (const data of cards(thread, media, deadline)) {
              deadline.throwIfAborted()
              const ext = data.startsWith("data:image/png") ? "png" : "jpg"
              await message.reply([h.image(data, `x-${id}-${++page}.${ext}`)], { quote: true })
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
