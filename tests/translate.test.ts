import test from "node:test"
import assert from "node:assert/strict"
import type { Context, ModelRequest, DispatchOptions } from "../pi-bot/sdk"
import { conversation, indexPosts, type Thread } from "../src/posts"
import { createTranslator } from "../src/translate"
import { createMask } from "../src/mask"
import { structured } from "../src/structured"
import { tweet, response } from "./fixture"
import { inspectCard } from "./inspect"

const signal = new AbortController().signal
function harness(
  config = {},
  answer: (input: ModelRequest, signal: AbortSignal) => string | Promise<string> = () =>
    '{"0":"你好"}',
) {
  const calls: ModelRequest[] = []
  const logs: string[] = []
  const ctx = {
    values: { translation: { enabled: true, ...config }, cookie: "secret" },
    settings: { get: () => ({ values: { defaultModel: "app/default" } }) },
    log: { warn: (s: string) => logs.push(s), debug: (s: string) => logs.push(s) },
    request: async (name: string, req: ModelRequest, opts: DispatchOptions) => {
      assert.equal(name, "model.generate")
      assert.equal(opts.middleware, false)
      calls.push(req)
      return answer(req, opts.signal!)
    },
  } as unknown as Context
  return { translate: createTranslator(ctx), calls, logs }
}
function threadOf(text: string, source_language?: string): Thread {
  const t = tweet("20", text)
  return {
    posts: [indexPosts(response({ ...t, legacy: { ...t.legacy, source_language } })).get("20")!],
  }
}

test("默认关闭，跳过同语言、未知语言、无正文和链接", async () => {
  assert.equal(harness({ enabled: false }).translate, undefined)
  const { translate, calls } = harness()
  for (const lang of [undefined, "zh", "ZH_tw", "zh-Hans", "Chinese", "und", "zxx", "qme", ""]) {
    await translate!(threadOf("Hello", lang), signal)
  }
  for (const text of ["", "😊 123", "@test https://example.org/path"]) {
    await translate!(threadOf(text, "en"), signal)
  }
  const jp = harness({ primaryLanguage: "ja-JP" })
  await jp.translate!(threadOf("日本語", "ja"), signal)
  assert.equal(jp.calls.length, 0)
  assert.equal(calls.length, 0)
  assert.throws(() => harness({ primaryLanguage: "??" }), /主要语言/)
  assert.throws(() => harness({ advanced: true, request: { maxTokens: 1.5 } }), /整数/)
})

test("X 未提供翻译时回退到 legacy.lang，已有 source_language 时仍以它为准", async () => {
  const t = tweet("20", "Good morning")
  for (const [source, fallback, expected, shouldTranslate] of [
    [undefined, "en", "en", true],
    ["  ", " en ", "en", true],
    [undefined, "zh-TW", "zh-TW", false],
    [undefined, "und", "und", false],
    ["zh", "en", "zh", false],
    ["ja", "zh", "ja", true],
  ] as const) {
    const post = indexPosts(
      response({
        ...t,
        source_language: source,
        is_translatable: true,
        grok_translated_post_with_availability: { is_available: false },
        legacy: { ...t.legacy, lang: fallback },
      }),
    ).get("20")!
    const thread = { posts: [post] }
    const { translate, calls } = harness()
    await translate!(thread, signal)
    assert.equal(calls.length, shouldTranslate ? 1 : 0)
    if (shouldTranslate)
      assert.equal(JSON.parse(calls[0]!.messages[1]!.content)[0].source_language, expected)
    const { data } = structured(thread, createMask(), false)
    assert.equal(data.source_language, expected)
    assert.equal(data.translation, shouldTranslate ? "你好" : undefined)
  }
})

test("按帖判断上文、Note、嵌套引用，保留原文，译文在卡片、摘要和消息段中打码", async () => {
  const main = tweet("20", "short", "10")
  const body = response(
    {
      tweet: {
        ...main,
        legacy: { ...main.legacy, possibly_sensitive: true, lang: "zh" },
        grok_translated_post_with_availability: {
          data: { source_language: "en", translation: "不要使用" },
        },
        note_tweet: { note_tweet_results: { result: { text: "Full post" } } },
        quoted_status_result: {
          result: {
            ...tweet("9", "日文"),
            source_language: "ja",
            quoted_status_result: { result: { ...tweet("8", "原文"), source_language: "zh" } },
          },
        },
      },
    },
    { ...tweet("10", "Bonjour"), source_language: "fr" },
  )
  const thread = await conversation("20", async () => indexPosts(body), 10, signal)
  const { translate, calls, logs } = harness(
    {
      model: "custom/name",
      advanced: true,
      request: {
        sampling: true,
        temperature: 0,
        topP: 0.8,
        topK: 50,
        frequencyPenalty: -0.1,
        presencePenalty: 0.1,
        instructions: "术语不翻译",
        reasoning: "low",
        attempts: 1,
        maxTokens: 512,
        jsonMode: true,
      },
    },
    () => JSON.stringify({ 0: "你好", 1: "译文习近平", 2: "引文" }),
  )
  await translate!(thread, signal)
  assert.equal(calls.length, 1)
  const req = calls[0]!
  assert.equal(req.model, "custom/name")
  assert.deepEqual(req.options, {
    temperature: 0,
    topP: 0.8,
    topK: 50,
    frequencyPenalty: -0.1,
    presencePenalty: 0.1,
    reasoning: "low",
    maxRetries: 0,
    maxTokens: 512,
    response_format: { type: "json_object" },
  })
  assert.deepEqual(req.tools, [])
  assert.deepEqual(req.skills, [])
  assert.match(req.messages[0]!.content, /zh-CN.*\n.*\n术语不翻译/)
  assert.deepEqual(JSON.parse(req.messages[1]!.content), {
    0: { source_language: "fr", text: "Bonjour" },
    1: { source_language: "en", text: "Full post" },
    2: { source_language: "ja", text: "日文" },
  })
  assert.doesNotMatch(JSON.stringify(req), /wildnotes|secret|river|可能包含敏感内容|原文内容/)
  const { data } = structured(thread, createMask(), true)
  assert.equal(data.source_language, "en")
  assert.equal(data.text, "可能包含敏感内容\nFull post")
  assert.equal(data.title, "译文***")
  assert.equal(data.translation, "译文***")
  assert.equal(JSON.parse(data.parents!)[0].translation, "你好")
  assert.equal(JSON.parse(data.quote!).translation, "引文")
  assert.equal(JSON.parse(data.quote!).quote.translation, undefined)
  const { description } = await inspectCard(thread, new Map())
  assert.match(description, /Bonjour.*你好.*Full post.*译文\*\*\*.*日文.*引文.*原文/s)
  assert.doesNotMatch(description, /习近平|不要使用/)
  assert.doesNotMatch(logs.join(" "), /习近平|Bonjour|Full post|secret/)
})

test("关闭保留原文时主帖、上文、引用只显示一次译文，未翻译内容和打码保持不变", async () => {
  const thread = threadOf("English main", "en")
  const main = thread.posts[0]!
  main.blocks.push({ text: "print(123)", style: "code" })
  main.quote = threadOf("Quoted post", "en").posts[0]!
  main.quote.id = "6"
  main.quote.quote = threadOf("同语言", "zh").posts[0]!
  main.quote.quote.id = "5"
  const parent = threadOf("Parent post", "en").posts[0]!
  parent.id = "10"
  thread.posts.unshift(parent)
  const { translate, calls } = harness({ keepOriginal: false }, () =>
    JSON.stringify({ 0: "上文译文", 1: "正文译文习近平", 2: "引用译文" }),
  )
  await translate!(thread, signal)
  assert.equal(calls.length, 1)
  const { data } = structured(thread, createMask(), false)
  assert.equal(data.text, "正文译文***\nprint(123)")
  assert.equal(data.translation, "正文译文***")
  assert.equal(JSON.parse(data.parents!)[0].text, "上文译文")
  assert.equal(JSON.parse(data.quote!).text, "引用译文")
  assert.equal(JSON.parse(data.quote!).quote.text, "同语言")
  const { draw } = await inspectCard(thread, new Map())
  const visible = draw
    .filter((d) => d.kind === "text")
    .map((d) => d.text)
    .join("")
  assert.doesNotMatch(visible + JSON.stringify(data), /Parent post|English main|Quoted post|习近平/)
  for (const text of ["上文译文", "正文译文***", "引用译文", "同语言", "print(123)"]) {
    assert.equal(visible.split(text).length, 2, text)
  }
})

test("仅译文模式遇到空译文时，卡片和中间件仍保留原文", async () => {
  const thread = threadOf("Good morning", "en")
  const { translate } = harness({ keepOriginal: false }, () => '{"0":"  "}')
  await translate!(thread, signal)
  const { data } = structured(thread, createMask(), false)
  assert.equal(data.text, "Good morning")
  assert.equal(data.translation, undefined)
  assert.match((await inspectCard(thread, new Map())).description, /Good morning/)
})

test("文章按段翻译，跳过代码，长文分批且不拆开代理对，默认模型沿用服务参数", async () => {
  const long = "a".repeat(5999) + "😀End"
  const thread = threadOf("", "en")
  thread.posts[0]!.blocks = [
    { text: "Title", style: "title" },
    { text: "print()", style: "code" },
    { text: long },
  ]
  const { translate, calls } = harness(
    { advanced: false, request: { sampling: true, temperature: 1 } },
    () => '{"0":"结果"}',
  )
  await translate!(thread, signal)
  assert.equal(calls.length, 3)
  const parts = calls.map((c) => JSON.parse(c.messages[1]!.content)[0].text)
  assert.deepEqual(parts, ["Title", "a".repeat(5999), "😀End"])
  assert.ok(calls.every((c) => c.model === "app/default"))
  assert.deepEqual(calls[0]!.options, {})
  assert.equal(structured(thread, createMask(), false).data.translation, "结果\n结果\n结果")
})

test("异常、空值和缺少译文都回退到原文，不记录原始异常", async () => {
  for (const output of ["", "not JSON", '{"0":"only"}', '{"0":null}']) {
    const t = threadOf("private", "en")
    t.posts[0]!.blocks.push({ text: "extra" })
    const before = structuredClone(t)
    const { translate, logs } = harness({}, () => {
      if (!output) throw Error("private")
      return output
    })
    await translate!(t, signal)
    assert.deepEqual(t, before)
    assert.match(logs.join(" "), /翻译失败/)
    assert.doesNotMatch(logs.join(" "), /private|only/)
  }
})

test("翻译请求继承取消信号，独立超时仍可继续处理原文", async () => {
  const t = threadOf("Hello", "en")
  const controller = new AbortController()
  const { translate, logs } = harness(
    { advanced: true, request: { timeout: 1 } },
    (_, active) =>
      new Promise((_, reject) => {
        active.addEventListener("abort", () => reject(active.reason), { once: true })
      }),
  )
  const task = translate!(t, controller.signal)
  controller.abort()
  await assert.rejects(task, { name: "AbortError" })
  const deadline = new AbortController()
  const late = translate!(t, signal, deadline.signal)
  deadline.abort()
  await late
  assert.match(logs.join(" "), /翻译超时/)
  assert.equal(structured(t, createMask(), false).data.text, "Hello")
  logs.length = 0
  const timer = setTimeout(() => {}, 2000)
  try {
    await translate!(t, signal)
  } finally {
    clearTimeout(timer)
  }
  assert.match(logs.join(" "), /翻译超时/)
  assert.equal(structured(t, createMask(), false).data.translation, undefined)
})
