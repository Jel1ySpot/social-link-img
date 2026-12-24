import test from "node:test"
import assert from "node:assert/strict"
import plugin, { links } from "../src/index"
import { card, wrap } from "../src/render"
import { inspectCard } from "./inspect"
import { fitCard } from "../src/size"
import { theme } from "../src/style"
import { imageSize } from "image-size"
import { mediaLimit } from "../pi-bot/sdk"
import { conversation, indexPosts } from "../src/posts"
import { images } from "../src/media"
import { detail, session } from "../src/x"
import { detailURL } from "../src/query"
import { tweet, example, response } from "./fixture"
import type { Context, Received, Meta } from "../pi-bot/sdk"
import { png } from "./png"

const mediaRoot = "https://pbs.twimg.com/media/"
const red = png(1, 1, 0xff0000),
  blue = png(1, 1, 0x0000ff)
const exampleMedia = new Map([
  [mediaRoot + "a.png", red],
  [mediaRoot + "b.png", blue],
])

const values = {
  cookie: "Cookie: auth_token=test-session; ct0=test-csrf; lang=en",
  auth: "Authorization: Bearer mock-auth",
}
const signal = new AbortController().signal

test("中文标点、分享参数、多链接、相册和富消息去重，拒绝域名混淆", () => {
  assert.deepEqual(links({ text: "分享:https://x.com/i/status/120" }), ["120"])
  assert.deepEqual(
    links({
      text: "分享：https://x.com/a/status/123?s=1。x.com/i/web/status/123/photo/2 https://mobile.X.com/i/status/12345678901234567890#test",
    }),
    ["123", "12345678901234567890"],
  )
  assert.deepEqual(
    links({
      text: "https://fake.x.com/a/status/2 https://ax.com/a/status/3 https://x.com.evil/a/status/4 x.com/a/status/5abc https://example.com/?id=x.com/a/status/6",
    }),
    [],
  )
  assert.deepEqual(
    links({
      text: "x.com/a/status/7",
      segments: [
        { type: "text", text: "x.com/a/sta" },
        { type: "text", text: "tus/8" },
        { type: "image", src: "https://x.com/a/status/9" },
      ],
    }),
    ["8"],
  )
})
test("TweetDetail 使用浏览器 UA，分别编码查询参数并从 Cookie 派生 CSRF", async () => {
  const posts = await detail(
    async (input, init) => {
      const url = new URL(String(input))
      assert.equal(
        url.origin + url.pathname,
        "https://x.com/i/api/graphql/aUKBHJiWfuwX9tKsR-UKhg/TweetDetail",
      )
      assert.deepEqual([...url.searchParams.keys()], ["variables", "features", "fieldToggles"])
      assert.equal(JSON.parse(url.searchParams.get("variables")!).focalTweetId, "20")
      assert.equal(
        JSON.parse(url.searchParams.get("features")!).longform_notetweets_consumption_enabled,
        true,
      )
      assert.equal(
        JSON.parse(url.searchParams.get("fieldToggles")!).withArticleRichContentState,
        true,
      )
      assert.equal(init?.method, "GET")
      const headers = new Headers(init?.headers)
      assert.equal([...headers].length, 14)
      assert.equal(
        headers.get("user-agent"),
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
      )
      assert.equal(headers.get("cookie"), "auth_token=test-session; ct0=test-csrf; lang=en")
      assert.equal(headers.get("authorization"), "Bearer mock-auth")
      assert.equal(headers.get("x-csrf-token"), "test-csrf")
      assert.equal(headers.get("accept"), "*/*")
      assert.equal(headers.get("accept-language"), "zh-CN,zh;q=0.9,zh-TW;q=0.8")
      assert.equal(headers.get("cache-control"), "no-cache")
      assert.equal(headers.get("content-type"), "application/json")
      assert.equal(headers.get("pragma"), "no-cache")
      assert.equal(headers.get("priority"), "u=1, i")
      assert.equal(headers.get("referer"), "https://x.com/i/status/20")
      assert.equal(headers.get("x-twitter-active-user"), "yes")
      assert.equal(headers.get("x-twitter-auth-type"), "OAuth2Session")
      assert.equal(headers.get("x-twitter-client-language"), "zh-cn")
      assert.equal(init?.redirect, "error")
      return Response.json(example())
    },
    values,
    "20",
    signal,
  )
  assert.ok(posts.has("20"))
  assert.equal(session({ ...values, xcsrf: "X-CSRF-Token: explicit" })["x-csrf-token"], "explicit")
  assert.equal(session({ ...values, auth: "raw-token" }).authorization, "Bearer raw-token")
  assert.throws(() => session({ ...values, auth: "" }))
  assert.throws(() => session({ ...values, xcsrf: "csrf\r\nbad: value" }))
  assert.throws(() => detailURL("1", "../../evil"))
  assert.throws(() => session({ ...values, cookie: "auth_token=test" }))
  assert.throws(() => session({ ...values, cookie: values.cookie + "\r\nbad: xyz" }))
  await assert.rejects(
    detail(async () => new Response(null, { status: 404 }), values, "1", signal),
    /TweetDetail 返回 HTTP 404/,
  )
  await assert.rejects(
    detail(async () => new Response(null, { status: 429 }), values, "1", signal),
    /频繁/,
  )
})
test("Referer 保留分享参数和媒体路径，拒绝跨域、插入请求头或错配 ID", async () => {
  const link = "https://x.com/spzblks/status/20/photo/2?a=ab_CD&s=46"
  const fallback = "https://x.com/i/status/20"
  for (const [raw, expected] of [
    [link, link],
    ["https://x.com.evil.org/i/status/20", fallback],
    ["https://x.com/i/status/201", fallback],
    [link + "\r\nBad: value", fallback],
  ] as const) {
    await detail(
      async (_, init) => {
        assert.equal(new Headers(init?.headers).get("referer"), expected)
        return Response.json(example())
      },
      values,
      "20",
      signal,
      raw,
    )
  }
})
test("按 tweet-ID 选择主帖，解包可见性结果并读取 legacy.entities.media", async () => {
  const original = tweet("20", "主帖")
  const media = [{ type: "photo", media_url_https: "https://pbs.twimg.com/media/original.jpg" }]
  const wrapped = {
    __typename: "TweetWithVisibilityResults",
    tweet: {
      ...original,
      legacy: { ...original.legacy, extended_entities: { media: [] }, entities: { media } },
    },
  }
  const entry = (entryId: string, result: unknown) => ({
    entryId,
    content: { itemContent: { tweet_results: { result } } },
  })
  const entries = [
    entry("suggestion-1", tweet("20", "推荐部分")),
    entry("tweet-20", wrapped),
    entry("suggestion-2", tweet("20", "重复部分")),
  ]
  const posts = indexPosts({
    data: {
      threaded_conversation_with_injections_v2: {
        instructions: [{ type: "TimelineAddEntries", entries }],
      },
    },
  })
  const { description } = await inspectCard(
    { posts: [...posts.values()] },
    new Map([[media[0]!.media_url_https, red]]),
  )
  assert.ok(
    description.indexOf("主帖") > 0 && description.indexOf(red) > description.indexOf("主帖"),
  )
  assert.doesNotMatch(description, /推荐部分|重复部分/)
})
test("主帖和引用帖都读取长文，跳过所有 Alt 文字并保留正文", async () => {
  function note(id: string, text: string, alt: string) {
    const base = tweet(id, "摘要截断")
    const media = [
      { media_url_https: "https://pbs.twimg.com/media/" + id + ".png", ext_alt_text: alt },
    ]
    return {
      ...base,
      legacy: { ...base.legacy, entities: { media } },
      note_tweet: { note_tweet_results: { result: { text } } },
    }
  }
  const post = {
    ...note("20", "正文提到配图技巧。主帖结尾", " 配图 "),
    quoted_status_result: { result: note("10", "引用帖结尾", "配图：落日余晖") },
  }
  const posts = await detail(
    async (input) => {
      const params = new URL(String(input)).searchParams
      const features = JSON.parse(params.get("features") ?? "{}")
      return Response.json(
        response(features.longform_notetweets_consumption_enabled ? post : tweet("20", "摘要截断")),
      )
    },
    values,
    "20",
    signal,
  )
  const thread = { posts: [posts.get("20")!] }
  const media = new Map([
    [mediaRoot + "20.png", red],
    [mediaRoot + "10.png", blue],
  ])
  const { description: layout } = await inspectCard(thread, media)
  assert.match(layout, /正文提到配图技巧。主帖结尾.*引用帖结尾/s)
  assert.doesNotMatch(layout, /落日余晖/)
  assert.equal(layout.match(/配图/g)?.length, 1)
  assert.doesNotMatch(layout, /摘要截断|帖子详情/)
})
test("中英文换行避开行首标点及短单词内部，过长单词可拆分", () => {
  const text = "甲乙丙丁，甲乙丙丁、甲乙（示例）Claude测试"
  const lines = wrap(text, 85, 20)
  assert.equal(lines.join(""), text)
  assert.ok(lines.some((line) => line.includes("Claude")))
  assert.ok(lines.every((line) => !/^[，、）]|（$/.test(line)))
  const long = "a".repeat(200)
  const parts = wrap(long, 85, 20)
  assert.ok(parts.length > 1)
  assert.equal(parts.join(""), long)
})
test("长文和引用不截断，链条只收父帖，图片保留顺序且无 Alt 文字", async () => {
  const thread = await conversation("20", async () => indexPosts(example()), 10, signal)
  assert.deepEqual(
    thread.posts.map((p) => p.id),
    ["10", "20"],
  )
  const { description } = await inspectCard(thread, exampleMedia)
  assert.match(description, /第 46 段/)
  assert.match(description, /记得保留天空/)
  assert.doesNotMatch(description, /无关评论|截断文本/)
  assert.ok(description.indexOf(red) > 0 && description.indexOf(red) < description.indexOf(blue))
  assert.doesNotMatch(description, /落日橙|暮色蓝/)
  assert.match(description, /128493/)
})
test("深色卡片内嵌原帖，使用图标显示互动数，主图和引用图片都带细边框", async () => {
  const media = new Map<string, string>()
  function illustrated(id: string, text: string) {
    const post = tweet(id, text)
    const url = "https://pbs.twimg.com/media/" + id + ".png"
    media.set(
      url,
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
    )
    return {
      ...post,
      legacy: {
        ...post.legacy,
        favorite_count: 7600,
        entities: { media: [{ type: "photo", media_url_https: url, ext_alt_text: "配图" }] },
      },
    }
  }
  const focal = {
    ...illustrated("21", "主帖内容"),
    quoted_status_result: { result: illustrated("19", "原帖内容") },
  }
  const thread = { posts: [indexPosts(response(focal)).get("21")!] }
  const { description, frames, boxes, draw } = await inspectCard(thread, media)
  assert.equal(boxes.length, 2)
  assert.equal(frames.length, 2)
  assert.ok(description.indexOf(theme.inset) > description.indexOf("主帖内容"))
  assert.match(description, /主帖内容.*原帖内容.*7\.6k.*status\/19.*status\/21/s)
  const visible = draw
    .filter((op) => op.kind === "text")
    .map((op) => op.text)
    .join("")
  assert.doesNotMatch(visible, /引用|分享帖|配图|帖子详情/)
  for (const color of [theme.panel, theme.inset, theme.like]) assert.ok(description.includes(color))
})
test("引用不可用时只保留原帖地址，不加引用提示", () => {
  const post = tweet("24", "可见内容")
  const result = indexPosts(
    response({
      ...post,
      legacy: { ...post.legacy, is_quote_status: true, quoted_status_id_str: "23" },
    }),
  )
  assert.deepEqual(result.get("24")!.blocks, [
    { text: "可见内容" },
    { text: "https://x.com/i/status/23", style: "aside" },
  ])
})
test("整条回复链生成一张长图，保留正文末段、引用和底部链接", async () => {
  const thread = await conversation("20", async () => indexPosts(example()), 10, signal)
  const { description, height } = await inspectCard(thread, exampleMedia)
  assert.ok(height > 3400)
  assert.match(description, /十二月的湖边.*第 46 段.*记得保留天空.*x\.com\/river\/status\/20/s)
  assert.doesNotMatch(description, /id="page"|1 \/ \d/)
  const image = await card(thread, exampleMedia, signal)
  const bytes = Buffer.from(image.split(",")[1]!, "base64")
  const size = imageSize(bytes)
  assert.equal(size.type, "png")
  assert.ok(size.height > 4 * size.width)
  assert.ok(bytes.length <= mediaLimit)
})
test("过长或超出附件限制时等比缩小重试，取消时停止", async () => {
  const widths: number[] = []
  const small = "data:image/png;base64,AA=="
  const result = await fitCard(50000, 900, signal, (width) => {
    widths.push(width)
    return widths.length === 1
      ? "data:image/png;base64," + "A".repeat(Math.ceil(mediaLimit / 3) * 4)
      : small
  })
  assert.equal(result, small)
  assert.equal(widths.length, 2)
  assert.ok(widths[0]! < 900 && widths[1]! < widths[0]!)
  await assert.rejects(() => fitCard(1000, 900, AbortSignal.abort(), () => assert.fail()), {
    name: "AbortError",
  })
})
test("补查缺失上文，限制深度、断链与循环", async () => {
  const calls: string[] = []
  const load = async (id: string) => {
    calls.push(id)
    return indexPosts(response(tweet(id, "", id === "1" ? "2" : "1")))
  }
  const thread = await conversation("1", load, 10, signal)
  assert.deepEqual(calls, ["1", "2"])
  assert.deepEqual(
    thread.posts.map((p) => p.id),
    ["2", "1"],
  )
  assert.equal((await conversation("1", load, 1, signal)).missing, "2")
  assert.equal(
    (
      await conversation(
        "1",
        async (id) => {
          if (id === "2") throw Error()
          return load(id)
        },
        10,
        signal,
      )
    ).missing,
    "2",
  )
})
test("Article 内容块、内联媒体、URL、投票和转义", async () => {
  const t = tweet("12", "<script>bad</script> https://t.co/q")
  const post = {
    ...t,
    legacy: {
      ...t.legacy,
      entities: { urls: [{ url: "https://t.co/q", expanded_url: "https://example.org/info" }] },
    },
    article: {
      article_results: {
        result: {
          title: "文章标题",
          media_entities: [
            {
              media_id: "123",
              media_info: { original_img_url: "https://pbs.twimg.com/media/test.jpg" },
            },
          ],
          content_state: {
            blocks: [
              { text: "开头" },
              { text: " ", type: "atomic", entityRanges: [{ key: 0 }] },
              { text: "末尾" },
            ],
            entityMap: [{ key: "0", value: { data: { mediaItems: [{ mediaId: "123" }] } } }],
          },
        },
      },
    },
    card: {
      legacy: {
        binding_values: [
          { key: "choice1_label", value: { string_value: "喜欢" } },
          { key: "choice1_count", value: { string_value: "98" } },
        ],
      },
    },
  }
  const { description } = await inspectCard(
    { posts: [...indexPosts(response(post)).values()] },
    new Map([[mediaRoot + "test.jpg", red]]),
  )
  assert.ok(description.includes("<script>bad</script> https://example.org/info"))
  assert.match(description, /文章标题.*开头.*"kind":"photo".*末尾.*喜欢 · 98 票/s)

  assert.equal(
    indexPosts(
      response({ ...t, core: { user_results: { result: { legacy: { protected: true } } } } }),
    ).size,
    0,
  )
})
test("媒体走无凭据请求、去重、禁止跨域且有一张失败就报错", async () => {
  const thread = await conversation("20", async () => indexPosts(example()), 10, signal)
  thread.posts[0]!.avatar = "https://pbs.twimg.com/media/a.png"
  thread.posts[1]!.avatar = "https://pbs.twimg.com.example.org/evil.png"
  const calls: string[] = []
  await assert.rejects(
    images(
      async (url, init) => {
        assert.equal(init?.headers, undefined)
        assert.equal(init?.redirect, "error")
        calls.push(String(url))
        return new Response("unused", {
          headers: {
            "Content-Type": String(url).includes("a.png") ? "image/png" : "image/svg+xml",
          },
        })
      },
      thread,
      signal,
    ),
    /图片加载失败/,
  )
  assert.deepEqual(calls, [
    "https://pbs.twimg.com/media/a.png?name=large",
    "https://pbs.twimg.com/media/b.png?name=large",
  ])
})
test("高分辨率头像失败时回退，引用和文章图片统一使用 large，保留原始索引", async () => {
  const avatar = "https://pbs.twimg.com/profile_images/11/avatar_normal.jpg?v=2"
  const big = avatar.replace("_normal", "_400x400")
  const article = "https://pbs.twimg.com/article_images/11/article?format=png&name=orig"
  const photo = "https://pbs.twimg.com/media/photo.jpg:orig"
  const base = {
    id: "11",
    avatar,
    name: "X",
    handle: "test",
    date: "",
    stats: [],
    verified: false,
    blocks: [{ pictures: [{ url: article }] }],
  }
  const thread = {
    posts: [{ ...base, quote: { ...base, id: "12", blocks: [{ pictures: [{ url: photo }] }] } }],
  }
  for (const fail of [false, true]) {
    const calls: string[] = []
    const results = await images(
      async (input, init) => {
        const href = String(input)
        calls.push(href)
        assert.equal(init?.headers, undefined)
        assert.equal(init?.redirect, "error")
        if (fail && href === big) return new Response(null, { status: 404 })
        return new Response("test", { headers: { "Content-Type": "image/jpeg" } })
      },
      thread,
      signal,
    )
    assert.deepEqual(calls, [
      article.replace("name=orig", "name=large"),
      "https://pbs.twimg.com/media/photo.jpg?name=large",
      big,
      ...(fail ? [avatar] : []),
    ])
    assert.deepEqual(new Set(results.keys()), new Set([article, photo, avatar]))
  }
})
test("作用域取消时终止外部请求，排队任务不再发送", async () => {
  const controller = new AbortController()
  let handler!: (msg: Received, meta: Meta) => Promise<void>, dispose!: () => Promise<void>
  let count = 0
  const started = Promise.withResolvers<void>()
  plugin.setup({
    dataPath: ".test",
    get: () => undefined,
    ui: () => {},
    values,
    signal: controller.signal,
    action: () => {},
    on: (_: string, fn: typeof handler) => (handler = fn),
    dispose: (fn: typeof dispose) => (dispose = fn),
    fetch: (_: string, init: RequestInit) => {
      count++
      started.resolve()
      return new Promise((_, reject) =>
        init.signal!.addEventListener("abort", () => reject(Error("aborted")), { once: true }),
      )
    },
  } as unknown as Context)
  const run = () =>
    handler(
      { text: "x.com/i/status/20", reply: () => assert.fail() } as unknown as Received,
      { signal } as Meta,
    )
  const first = run(),
    second = run()
  await started.promise
  controller.abort()
  await Promise.all([first, second, dispose()])
  assert.equal(count, 1)
})

test("仅匹配分享时记录阶段和状态，不记录链接、会话、响应体或原始异常", async () => {
  const logs: string[] = []
  const record = (level: string) => (message: string) => {
    logs.push(level + " " + message)
  }
  let handler!: (msg: Received, meta: Meta) => Promise<void>
  let fetch: typeof globalThis.fetch = async () => new Response("私密响应", { status: 429 })
  plugin.setup({
    dataPath: ".test",
    get: () => undefined,
    ui: () => {},
    values,
    signal,
    log: {
      debug: record("debug"),
      info: record("info"),
      warn: record("warn"),
      error: record("error"),
    },
    action: () => {},
    on: (_: string, fn: typeof handler) => (handler = fn),
    dispose: () => {},
    fetch: (...args: Parameters<typeof fetch>) => fetch(...args),
  } as unknown as Context)
  logs.length = 0
  const send = (text: string) =>
    handler({ text, reply: async () => {} } as unknown as Received, { signal } as Meta)
  await send("聊天正文")
  assert.deepEqual(logs, [])
  const link = "聊天正文 https://x.com/privateUser/status/987654321?s=secret-param"
  await send(link)
  assert.match(logs.join("\n"), /warn X 卡片获取帖子失败.*HTTP 429/)
  fetch = async () => {
    throw Error("私密异常 " + values.cookie + values.auth)
  }
  await send("https://www.bilibili.com/video/BV17x411w7KC")
  assert.match(logs.join("\n"), /error B 站 卡片获取视频详情失败/)
  fetch = async () => {
    throw new DOMException("私密异常", "TimeoutError")
  }
  await send(link)
  assert.match(logs.join("\n"), /warn X 卡片获取帖子失败.*超时/)
  fetch = async () => Response.json(response(tweet("987654321", "私密帖子")))
  await send(link)
  const all = logs.join("\n")
  assert.match(all, /debug X 卡片渲染完成，用时 \d+ ms/)
  assert.match(all, /info X 卡片已发送.*耗时 \d+ ms/)
  assert.doesNotMatch(
    all,
    /私密|聊天正文|privateUser|987654321|secret-param|https?:|BV17x411w7KC|test-session|test-csrf|mock-auth|wildnotes|林野笔记/,
  )
})
