import { h, type Plugin, type Received } from "../pi-bot/sdk"
import { conversation } from "./posts"
import { CardError, detail, images, sharePattern } from "./x"
import { card } from "./render"
import { initTakumi } from "./takumi"
import { mask } from "./mask"
import { fontManager } from "./fonts"
import { mount } from "./font-ui"

function shares(message: Pick<Received, "segments" | "text">) {
  const text =
    message.segments?.map((s) => (s.type === "text" ? s.text : " ")).join("") ?? message.text
  const found = new Map<string, string>()
  for (const [match, id] of text.matchAll(sharePattern)) {
    if (id && !found.has(id)) found.set(id, match.replace(/[.:?]+$/, ""))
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
  mount,
  setup(ctx) {
    initTakumi()
    const fonts = fontManager(ctx)
    const { values } = ctx
    const rendering = { fonts, blurSensitive: values.blurSensitive === true }
    const depth = limit(values.depth, 12, 40, "回复链最多显示帖数")
    const maxLinks = limit(values.maxLinks, 3, 10, "每条消息最多处理的链接数")
    // Serialize heavy renders across incoming messages. A stopped scope cancels queued jobs too.
    let pending = Promise.resolve()
    ctx.action("test-render", async (_, request) => {
      const signal = AbortSignal.any([ctx.signal, request, AbortSignal.timeout(15000)])
      const job = pending.then(async () => {
        const image = await card(
          {
            posts: [
              {
                id: "1",
                handle: "test",
                name: "渲染自检",
                verified: false,
                date: "",
                blocks: [{ text: "简繁體 · 日本語 · 한글 · Pi Bot 👩🏽‍💻 🇯🇵" }],
                stats: [],
              },
            ],
          },
          new Map(),
          signal,
          rendering,
        )
        const data = Buffer.from(image.slice(image.indexOf(",") + 1), "base64")
        if (data.readUInt32BE(0) !== 0x89504e47) throw new CardError("无效的卡片图片")
        return { ok: true, pages: 1, bytes: data.length }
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
        for (const [id, link] of posts) {
          if (signal.aborted) return
          const deadline = AbortSignal.any([signal, AbortSignal.timeout(90000)])
          try {
            const thread = await conversation(
              id,
              (key) => detail(ctx.fetch, values, key, deadline, key === id ? link : undefined),
              depth,
              deadline,
            )
            const media = await images(ctx.fetch, thread, deadline)
            const data = await card(thread, media, deadline, rendering)
            deadline.throwIfAborted()
            const fileId = mask(id).replaceAll("*", "_")
            await message.reply([h.image(data, `x-${fileId}.png`)], { quote: true })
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
