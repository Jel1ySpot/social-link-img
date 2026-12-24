import { h, type Plugin, type Received } from "../pi-bot/sdk"
import { conversation } from "./posts"
import { detail } from "./x"
import { CardError, images } from "./media"
import { resolveVideo, videoDetail } from "./bili"
import { shares } from "./shares"
import { card } from "./render"
import { createResources } from "./takumi"
import { fontManager } from "./fonts"
import { mount } from "./font-ui"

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
    const fonts = fontManager(ctx)
    const { values } = ctx
    const depth = limit(values.depth, 12, 40, "回复链最多显示帖数")
    const maxLinks = limit(values.maxLinks, 3, 10, "每条消息最多处理的链接数")
    let resources: ReturnType<typeof createResources> | undefined = createResources()
    const rendering = () => {
      ctx.signal.throwIfAborted()
      if (!resources) throw Error("卡片渲染器已关闭")
      return { resources, fonts, blurSensitive: values.blurSensitive === true }
    }
    // Drain queued work before dropping the binding, sprites, dictionary and font buffers.
    let pending = Promise.resolve()
    ctx.dispose(async () => {
      await pending
      resources = undefined
      fonts.bundled.clear()
    })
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
          rendering(),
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
      const posts = [...shares(message).values()].slice(0, maxLinks)
      if (!posts.length) return
      const signal = AbortSignal.any([ctx.signal, meta.signal])
      const job = pending.then(async () => {
        const seen = new Set<string>()
        for (const share of posts) {
          if (signal.aborted) return
          const deadline = AbortSignal.any([signal, AbortSignal.timeout(90000)])
          try {
            let thread
            let id = share.id
            if (share.platform === "bili") {
              const target = await resolveVideo(ctx.fetch, share, deadline)
              if (seen.has(target.id + ":" + target.page)) continue
              const post = await videoDetail(ctx.fetch, target, deadline)
              const key = post.id + ":" + target.page
              if (seen.has(key)) continue
              seen.add(key)
              id = post.id + (target.page > 1 ? "-p" + target.page : "")
              thread = { posts: [post] }
            } else {
              thread = await conversation(
                share.id,
                (key) =>
                  detail(
                    ctx.fetch,
                    values,
                    key,
                    deadline,
                    key === share.id ? share.link : undefined,
                  ),
                depth,
                deadline,
              )
            }
            const media = await images(ctx.fetch, thread, deadline)
            const options = rendering()
            const data = await card(thread, media, deadline, options)
            deadline.throwIfAborted()
            const fileId = options.resources.mask(id).replaceAll("*", "_")
            await message.reply([h.image(data, `${share.platform}-${fileId}.png`)], { quote: true })
          } catch (error) {
            if (signal.aborted) return
            const reason =
              error instanceof CardError
                ? error.message
                : deadline.aborted
                  ? "处理超时。"
                  : "获取或发送图片失败。"
            await message.reply((share.platform === "x" ? "X" : "B 站") + " 卡片 · " + reason, {
              quote: true,
            })
          }
        }
      })
      pending = job.catch(() => {})
      await job
    })
  },
} satisfies Plugin
