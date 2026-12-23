import test from "node:test"
import assert from "node:assert/strict"
import plugin, { links } from "../src/index"
import { documentHTML } from "../src/card"
import { conversation, indexPosts } from "../src/posts"
import { detail, images, session } from "../src/x"
import { detailURL } from "../src/query"
import { tweet, example, response } from "./fixture"
import type { Context, Received, Meta } from "../pi-bot/sdk"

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
test("TweetDetail 三组 JSON 查询参数独立，Cookie 派生 CSRF 且用户无法改变域名", async () => {
  const posts = await detail(
    async (input, init) => {
      const url = new URL(String(input))
      assert.equal(
        url.origin + url.pathname,
        "https://x.com/i/api/graphql/aUKBHJiWfuwX9tKsR-UKhg/TweetDetail",
      )
      assert.equal(JSON.parse(url.searchParams.get("variables")!).focalTweetId, "20")
      assert.equal(
        JSON.parse(url.searchParams.get("features")!).longform_notetweets_consumption_enabled,
        true,
      )
      assert.equal(
        JSON.parse(url.searchParams.get("fieldToggles")!).withArticleRichContentState,
        true,
      )
      const headers = new Headers(init?.headers)
      assert.equal(headers.get("cookie"), "auth_token=test-session; ct0=test-csrf; lang=en")
      assert.equal(headers.get("authorization"), "Bearer mock-auth")
      assert.equal(headers.get("x-csrf-token"), "test-csrf")
      assert.equal(headers.get("accept"), "*/*")
      assert.equal(
        headers.get("accept-language"),
        "zh-CN,zh;q=0.9,zh-Hans;q=0.8,zh-TW;q=0.7,en;q=0.6",
      )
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
    detail(async () => new Response(null, { status: 429 }), values, "1", signal),
    /频繁/,
  )
})
test("Referer 仅来自合法账号和当前帖 ID", async () => {
  for (const [author, expected] of [
    ["spzblks", "spzblks"],
    ["evil.org/?x=", "i"],
  ] as const) {
    await detail(
      async (_, init) => {
        assert.equal(
          new Headers(init?.headers).get("referer"),
          "https://x.com/" + expected + "/status/20",
        )
        return Response.json(example())
      },
      values,
      "20",
      signal,
      author,
    )
  }
})
test("长文和引用不截断，链条只收父帖，图片保留顺序及替代文字", async () => {
  const thread = await conversation("20", async () => indexPosts(example()), 10, signal)
  assert.deepEqual(
    thread.posts.map((p) => p.id),
    ["10", "20"],
  )
  const html = documentHTML(thread, new Map())
  assert.match(html, /第 46 段/)
  assert.match(html, /记得保留天空/)
  assert.doesNotMatch(html, /无关评论|截断文本/)
  assert.ok(html.indexOf("落日橙") > 0 && html.indexOf("落日橙") < html.indexOf("暮色蓝"))
  assert.match(html, /128493/)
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
test("Article 内容块、内联媒体、URL、投票和转义", () => {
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
  const html = documentHTML({ posts: [...indexPosts(response(post)).values()] }, new Map())
  assert.match(html, /&lt;script&gt;bad&lt;\/script&gt; https:\/\/example.org\/info/)
  assert.match(html, /文章标题.*开头.*test\.jpg.*末尾.*喜欢 · 98 票/s)
  assert.doesNotMatch(html, /<script>/)
  assert.equal(
    indexPosts(
      response({ ...t, core: { user_results: { result: { legacy: { protected: true } } } } }),
    ).size,
    0,
  )
})
test("媒体走无凭据请求、去重、禁止跨域且失败保留文字", async () => {
  const thread = await conversation("20", async () => indexPosts(example()), 10, signal)
  thread.posts[0]!.avatar = "https://pbs.twimg.com/media/a.png"
  thread.posts[1]!.avatar = "https://pbs.twimg.com.example.org/evil.png"
  const calls: string[] = []
  const map = await images(
    async (url, init) => {
      assert.equal(init?.headers, undefined)
      assert.equal(init?.redirect, "error")
      calls.push(String(url))
      return new Response("unused", {
        headers: { "Content-Type": String(url).includes("a.png") ? "image/png" : "image/svg+xml" },
      })
    },
    thread,
    signal,
  )
  assert.equal(calls.length, 2)
  assert.ok(calls.every((x) => x.startsWith("https://pbs.twimg.com/")))
  assert.equal(map.size, 1)
  assert.match(documentHTML(thread, map), /未能加载 https:\/\/pbs.twimg.com\/media\/b\.png/)
})
test("作用域取消时终止外部请求，排队任务不再发送", async () => {
  const controller = new AbortController()
  let handler!: (msg: Received, meta: Meta) => Promise<void>, dispose!: () => Promise<void>
  let count = 0
  const started = Promise.withResolvers<void>()
  plugin.setup({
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
