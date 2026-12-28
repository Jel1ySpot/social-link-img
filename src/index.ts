import {
  h,
  type Plugin,
  type Received,
  type CustomSegment,
  type Meta,
  type Middleware,
} from "../pi-bot/sdk"
import { conversation, type Thread } from "./posts"
import { createTranslator } from "./translate"
import { detail } from "./x"
import { CardError, images, mediaUrls } from "./media"
import { resolveVideo, videoDetail } from "./bili"
import { shares, scanShares } from "./shares"
import { structured, replaceShares, attachments } from "./structured"
import { createMask } from "./mask"
import { card, renderShare } from "./render"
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
    const { values, log } = ctx
    const depth = limit(values.depth, 12, 40, "回复链最多显示帖数")
    const maxLinks = limit(values.maxLinks, 3, 10, "每条消息最多处理的链接数")
    const middleware = values.middleware === true
    const autoReply = values.autoReply !== false
    const translate = createTranslator(ctx)
    ctx.action("translation-models", () => ctx.models())
    const mask = createMask()
    let resources: ReturnType<typeof createResources> | undefined = autoReply
      ? createResources(mask)
      : undefined
    const rendering = () => {
      ctx.signal.throwIfAborted()
      resources ??= createResources(mask)
      return { resources, fonts, blurSensitive: values.blurSensitive === true }
    }
    log?.debug("卡片插件已就绪")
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
        ({ bytes }) => log?.debug(`渲染自检通过，PNG ${bytes} 字节`),
        () => {
          if (!ctx.signal.aborted && !request.aborted)
            log?.error(signal.aborted ? "渲染自检超时" : "渲染自检失败")
        },
      )
      return job
    })
    function enqueue(work: () => Promise<void>) {
      const queued = Date.now()
      const job = pending.then(() => {
        log?.debug(`卡片任务排队 ${Date.now() - queued} ms`)
        return work()
      })
      pending = job.catch(() => {})
      return job
    }

    async function handle(
      message: Received,
      meta: Meta,
      { matches, parts }: ReturnType<typeof scanShares>,
      next?: Parameters<Middleware<"bot.message">>[1],
    ) {
      if (!matches.size) return next?.()
      const posts = [...matches].slice(0, maxLinks)
      log?.debug(`识别到 ${matches.size} 条分享链接，处理 ${posts.length} 条`)
      const signal = AbortSignal.any([ctx.signal, meta.signal])
      const replacements = new Map<string, CustomSegment>()
      const seen = new Map<string, string>()
      const renders: ((
        timeout: AbortSignal,
        target: ReturnType<typeof attachments>,
      ) => Promise<void>)[] = []
      const replies = new Map<string, () => Promise<void>>()
      // Bound the time downstream listeners wait for all lookups in this message.
      const lookup = middleware ? AbortSignal.any([signal, AbortSignal.timeout(45000)]) : signal
      for (const [key, share] of posts) {
        if (lookup.aborted) break
        const platform = share.platform === "x" ? "X" : "B 站"
        const start = Date.now()
        let stage = share.platform === "x" ? "获取帖子" : "解析视频链接"
        let since = start
        function advance(nextStage: string) {
          const now = Date.now()
          log?.debug(`${platform} 卡片${stage}完成，用时 ${now - since} ms`)
          stage = nextStage
          since = now
        }
        function duplicate(canonical: string) {
          const prior = seen.get(canonical)
          if (!prior) return false
          const part = replacements.get(prior)
          if (part) replacements.set(key, part)
          log?.debug("B 站卡片跳过重复视频分集")
          return true
        }
        async function failed(error: unknown, deadline: AbortSignal) {
          if (signal.aborted) {
            log?.debug(`${platform} 卡片在${stage}阶段取消`)
            return
          }
          const failure = `${platform} 卡片${stage}失败，耗时 ${Date.now() - start} ms`
          if (deadline.aborted || (error instanceof Error && error.name === "TimeoutError"))
            log?.warn(`${failure}，处理超时`)
          else if (error instanceof CardError) {
            const code = error.diagnostic
            const detail =
              typeof code === "number" ? "HTTP " + code : code === "会话配置无效" ? code : undefined
            log?.warn(detail ? failure + "，" + detail : failure)
          } else log?.error(failure)
          if (!autoReply) return
          const reason =
            error instanceof CardError
              ? error.message
              : deadline.aborted
                ? "处理超时。"
                : "获取或发送图片失败。"
          try {
            await message.reply(platform + " 卡片 · " + reason, { quote: true })
          } catch (replyError) {
            if (!signal.aborted) log?.error(`${platform} 卡片错误提示发送失败`)
            throw replyError
          }
        }

        const deadline = AbortSignal.any([lookup, AbortSignal.timeout(90000)])
        let thread: Thread
        let id = share.id
        try {
          if (share.platform === "bili") {
            const target = await resolveVideo(ctx.fetch, share, deadline)
            const targetKey = target.id + ":" + target.page
            if (duplicate(targetKey)) continue
            advance("获取视频详情")
            const post = await videoDetail(ctx.fetch, target, deadline)
            const canonical = post.id + ":" + target.page
            if (duplicate(canonical)) continue
            seen.set(canonical, key)
            seen.set(targetKey, key)
            id = post.id + (target.page > 1 ? "-p" + target.page : "")
            thread = { posts: [post] }
          } else {
            thread = await conversation(
              share.id,
              (target) =>
                detail(
                  ctx.fetch,
                  values,
                  target,
                  deadline,
                  target === share.id ? share.link : undefined,
                  !!translate,
                ),
              depth,
              deadline,
            )
          }
          deadline.throwIfAborted()
          if (share.platform === "x" && translate) {
            advance("翻译")
            // If the shared lookup budget expires here, keep the already fetched post.
            await translate(thread, signal, deadline)
          }
        } catch (error) {
          if (middleware && autoReply) replies.set(key, () => failed(error, deadline))
          else await failed(error, deadline)
          continue
        }
        if (middleware) {
          try {
            replacements.set(key, structured(thread, mask, values.blurSensitive === true))
          } catch {
            log?.warn(`${platform} 分享信息转换失败，保留原内容`)
          }
        }
        const part = replacements.get(key)
        if (!autoReply && (!part || !mediaUrls(thread, false).size)) continue
        if (middleware) advance("等待图片队列")
        const render = async (timeout: AbortSignal, target?: ReturnType<typeof attachments>) => {
          const budget = target?.budget(part)
          if (timeout.aborted || (!autoReply && !budget)) return
          advance("下载图片")
          try {
            const media = await images(ctx.fetch, thread, timeout, autoReply)
            advance("渲染")
            const options = rendering()
            const { pictures, png } = await renderShare(
              thread,
              media,
              timeout,
              options,
              autoReply,
              budget,
            )
            timeout.throwIfAborted()
            if (part) target?.add(part, pictures)
            if (!png) return
            const fileId = options.resources.mask(id).replaceAll("*", "_")
            const mediaCount = media.size
            const reply = async () => {
              if (signal.aborted) return
              advance("发送")
              try {
                await message.reply([h.image(png, `${share.platform}-${fileId}.png`)], {
                  quote: true,
                })
                log?.info(
                  `${platform} 卡片已发送，${thread.posts.length} 条内容，${mediaCount} 个图片资源，耗时 ${Date.now() - start} ms`,
                )
              } catch (error) {
                await failed(error, signal)
              }
            }
            if (middleware) replies.set(key, reply)
            else return reply()
          } catch (error) {
            if (middleware && autoReply) replies.set(key, () => failed(error, timeout))
            else await failed(error, timeout)
          }
        }
        if (middleware) renders.push(render)
        else await render(deadline)
      }
      if (!next || signal.aborted) return
      const { output, count, positions } = replaceShares(message, parts, replacements)
      if (count) log?.info(`已转换 ${count} 条分享链接`)
      if (count < replacements.size) log?.warn("部分分享信息超出宿主限制或格式无效，已保留相应原文")
      const target = attachments(output, positions)
      if (renders.length) {
        const timeout = AbortSignal.any([signal, AbortSignal.timeout(90000)])
        await enqueue(async () => {
          for (const render of renders) await render(timeout, target)
        })
      }
      if (signal.aborted) return
      // Keep downstream handlers outside the serialized renderer, including nested bot events.
      const sending = async () => {
        for (const [key] of posts) await replies.get(key)?.()
      }
      await Promise.all([next(target.message()), sending()])
    }
    if (middleware) {
      ctx.use("bot.message", (message, next, meta) =>
        handle(message, meta, scanShares(message), next),
      )
    } else if (autoReply) {
      ctx.on("bot.message", (message, meta) => {
        const scan = scanShares(message)
        if (scan.matches.size) return enqueue(() => handle(message, meta, scan))
      })
    }
  },
} satisfies Plugin
