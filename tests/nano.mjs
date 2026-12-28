import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { createHash, randomUUID } from "node:crypto"
import { once } from "node:events"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { createServer } from "node:net"
import { join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { build } from "vite"
import { strip } from "./png.ts"
import { httpClient } from "../../pi-bot/src/remote.ts"

const server = createServer().listen(0, "127.0.0.1")
await once(server, "listening")
const { port } = server.address()
await new Promise((resolve) => server.close(resolve))
const key = randomUUID()
const client = httpClient("http://127.0.0.1:" + port + "/api/", key)
const root = await mkdtemp(join(tmpdir(), "social-card-test-"))
const child = spawn(
  resolve(process.env.PI_BOT_BINARY ?? "../pi-bot/dist-nano/pi-bot"),
  ["--port", String(port), "--data_path", root],
  {
    cwd: root,
    env: {
      ...process.env,
      NODE_OPTIONS: "--expose-gc",
      PI_BOT_KEY: key,
      NANOJS_EXTRACT_DIR: join(root, "cache"),
    },
    stdio: ["ignore", "pipe", "inherit"],
  },
)
const exit = once(child, "close")
const timer = setTimeout(() => child.kill("SIGKILL"), 360000)
try {
  await Promise.race([
    once(child.stdout, "data"),
    exit.then(() => {
      throw Error("宿主已退出")
    }),
  ])
  const manifest = JSON.parse(await readFile("dist/manifest.json", "utf8"))
  const { id } = manifest
  const { token } = await client.plugins.develop(id)
  async function install(js) {
    const files = { "plugin.cjs": js }
    for (const name of Object.keys(manifest.files))
      if (name.startsWith("assets/")) files[name] = await readFile("dist/" + name)
    manifest.files["plugin.cjs"] = createHash("sha256").update(js).digest("hex")
    assert.ok((await client.plugins.push(token, { manifest, files })).running)
  }
  // Observe the host from a separate fixture so the real plugin can be stopped and collected.
  const observer = await client.plugins.develop("memory-probe")
  const js = Buffer.from(`module.exports = {setup(ctx){
    ctx.action("sample", () => {
      globalThis.gc()
      return process.memoryUsage()
    })
  }}`)
  await client.plugins.push(observer.token, {
    manifest: {
      id: observer.id,
      name: observer.id,
      api: 1,
      version: "1.0.0",
      description: "",
      files: { "plugin.cjs": createHash("sha256").update(js).digest("hex") },
    },
    files: { "plugin.cjs": js },
  })
  async function sample(label) {
    const { heapUsed, rss } = await client.call(observer.id, "sample")
    const mib = (n) => (n / 1048576).toFixed(1)
    console.log(`${label} 堆 ${mib(heapUsed)} MiB，RSS ${mib(rss)} MiB`)
    return heapUsed
  }
  const baseline = await sample("加载前")
  await install(await readFile("dist/plugin.cjs"))
  const probe = await client.call(id, "test-render", {})
  assert.ok(probe.ok && probe.pages === 1 && probe.bytes > 0)
  const first = await sample("首次渲染")
  // Allow for temporary allocations between renders. RSS can include reusable allocator pages.
  const tolerance = 12 * 1024 * 1024
  for (let i = 1; i <= 4; i++) {
    await client.plugins.reload(id)
    assert.deepEqual(await client.call(id, "test-render", {}), probe)
    assert.ok((await sample(`重载渲染 ${i}`)) < first + tolerance, "旧渲染资源仍被持有")
  }
  await client.plugins.disable(id)
  assert.ok((await sample("停用后")) < baseline + tolerance, "停用未释放渲染资源")
  await client.plugins.enable(id)
  const catalog = await client.call(id, "fonts")
  assert.equal(catalog.primary, "")
  assert.ok(catalog.fonts.some((f) => f.id === "notosansjp" && !f.installed))
  await assert.rejects(client.call(id, "font-download", "https://example.org/font.ttf"))
  if (process.env.TEST_NOTO_DOWNLOAD === "1") {
    const family = "notosansthai"
    await client.call(id, "font-download", family)
    await client.call(id, "font-primary", family)
    await client.plugins.reload(id)
    const savedFonts = await client.call(id, "fonts")
    assert.equal(savedFonts.primary, family)
    assert.ok(savedFonts.fonts.some((f) => f.id === family && f.installed))
    assert.ok((await client.call(id, "test-render", {})).ok)
    await client.call(id, "font-primary", "")
    console.log("NanoJS 字体下载、切换和重载通过")
  }
  const { revision, schema } = await client.settings.get(id)
  const { blurSensitive, autoReply, middleware, translation, ...fields } = schema
  assert.equal(autoReply.type, "boolean")
  assert.equal(autoReply.default, true)
  assert.equal(middleware.type, "boolean")
  assert.equal(middleware.default, false)
  assert.equal(translation.properties.enabled.default, false)
  assert.equal(translation.properties.keepOriginal.default, true)
  assert.equal(translation.properties.primaryLanguage.default, "zh-CN")
  assert.equal(Object.keys(fields).length, 6)
  assert.ok(Object.values(fields).every((field) => field.type === "text" && !field.secret))
  assert.equal(blurSensitive.type, "boolean")
  assert.equal(blurSensitive.default, false)
  await client.settings.update(
    id,
    {
      cookie: "auth_token=session-test; ct0=ct0-test",
      auth: "Bearer auth-test",
      xcsrf: "csrf-test",
      depth: "10",
      maxLinks: "2",
      blurSensitive: true,
    },
    revision,
  )
  const saved = await client.settings.get(id)
  assert.equal(saved.values.cookie, "auth_token=session-test; ct0=ct0-test")
  assert.equal(saved.values.auth, "Bearer auth-test")
  assert.equal(saved.values.xcsrf, "csrf-test")
  assert.equal(saved.values.depth, "10")
  assert.equal(saved.values.maxLinks, "2")
  assert.equal(saved.values.blurSensitive, true)
  await assert.rejects(client.settings.update(id, { depth: "41" }, saved.revision))
  assert.equal((await client.settings.get(id)).values.depth, "10")
  const result = await build({
    configFile: false,
    logLevel: "warn",
    define: {
      __EDGE_SAMPLES__: JSON.stringify([0, 60].map((x) => strip(x, 60, 160).split(",")[1])),
    },
    build: {
      write: false,
      lib: { entry: "tests/adapter.mjs", formats: ["cjs"] },
      rolldownOptions: { external: /^node:/ },
    },
  })
  await install(Buffer.from((Array.isArray(result) ? result[0] : result).output[0].code))
  assert.deepEqual(await client.call(id, "send", "hello"), [])
  const bili = await client.call(id, "miniapp", {})
  assert.equal(bili.length, 1, JSON.stringify(bili))
  assert.deepEqual(bili[0].slice(0, 3), ["qq", "thread", "bili-BV17x411w7KC-p2.png"])
  assert.match(bili[0][3], /^data:image\/png;base64,iVBORw0KGgo/)
  console.log("QQ 小程序短链、分 P、跨格式去重与图片回复通过")
  const pages = await client.call(id, "send", "https://x.com/river/status/20?s=20")
  assert.equal(pages.length, 1, JSON.stringify(pages))
  for (const [quote, thread, name, src] of pages) {
    assert.equal(quote, "msg")
    assert.equal(thread, "thread")
    assert.equal(name, "x-20.png")
    assert.match(src, /^data:image\/png;base64,iVBORw0KGgo/)
  }
  const reversed = await client.call(id, "reverse-images", {})
  assert.ok(pages[0][6] > 0 && reversed > pages[0][6], "连续切片横拼后应比反序纵排更矮")
  const errors = await client.call(id, "broken-image", {})
  assert.equal(errors.length, 1)
  assert.equal(errors[0][3], null)
  assert.match(errors[0][4], /图片加载失败/)
  const masked = await client.call(id, "mask-test", false)
  assert.match(masked, /^[0-9a-f]{64}$/)
  assert.equal(masked, await client.call(id, "mask-test", true))
  const { entries } = await client.call("webui", "logs", { limit: 200 })
  const logs = entries.filter((entry) => entry.source === id)
  for (const platform of ["X", "B 站"])
    assert.ok(
      logs.some(
        (entry) => entry.level === "info" && entry.message.startsWith(platform + " 卡片已发送"),
      ),
    )
  assert.ok(
    logs.some(
      (entry) => entry.level === "warn" && /X 卡片下载图片失败.*HTTP 404/.test(entry.message),
    ),
  )
  assert.ok(!logs.some((entry) => entry.level === "debug"))
  assert.doesNotMatch(
    JSON.stringify(logs),
    /https?:|session-test|csrf-test|auth-test|ct0-test|river|BV17x411w7KC|小林|相机测试|日落|XJP_demo/,
  )
  console.log("运行日志来源、等级、失败阶段和隐私检查通过")
  async function switches(autoReply, middleware) {
    const { values, revision } = await client.settings.get(id)
    await client.settings.update(id, { ...values, autoReply, middleware }, revision)
  }
  const link = "https://x.com/river/status/20?s=20"
  assert.equal((await client.call(id, "incoming")).text, link)
  await switches(false, true)
  assert.deepEqual(await client.call(id, "miniapp"), [])
  const incoming = await client.call(id, "incoming")
  assert.equal(incoming.channel, "room")
  assert.equal(incoming.thread, "thread")
  assert.deepEqual(
    incoming.segments.map((s) => s.type),
    ["custom", "image", "custom"],
  )
  assert.match(incoming.segments[1].src, /^data:image\/png;base64,iVBOR/)
  for (const part of incoming.segments.filter((s) => s.type === "custom")) {
    assert.equal(part.kind, "social-link-img:bili")
    assert.equal(part.data.page, "2")
    assert.equal(part.data.title, "相机测试")
  }
  assert.match(incoming.text, /相机测试/)
  assert.doesNotMatch(incoming.text, /https?:/)
  await switches(true, true)
  assert.equal((await client.call(id, "send", "看看 " + link)).length, 1)
  const combined = await client.call(id, "incoming")
  assert.equal(combined.segments[1].kind, "social-link-img:x")
  assert.ok(combined.segments[1].data.text.includes("The last word is visible."))
  assert.match(combined.text, /^看看 .*光线/)
  assert.deepEqual(
    combined.segments.map((s) => s.type),
    ["text", "custom", "image"],
  )
  const joined = Buffer.from(combined.segments[2].src.split(",")[1], "base64")
  assert.deepEqual([joined.readUInt32BE(16), joined.readUInt32BE(20)], [120, 160])
  assert.ok((await client.call(id, "translation-models")).includes("fixture/translator"))
  const config = await client.settings.get(id)
  await client.settings.update(
    id,
    {
      ...config.values,
      translation: {
        enabled: true,
        model: "fixture/translator",
        advanced: true,
        request: { sampling: true, temperature: 0, maxTokens: 500, jsonMode: true },
      },
    },
    config.revision,
  )
  const cards = await client.call(id, "send", link)
  assert.equal(cards.length, 1)
  assert.match(cards[0][3], /^data:image\/png;base64,/)
  const translated = await client.call(id, "incoming")
  assert.equal(translated.segments[0].data.source_language, "en")
  assert.equal(translated.segments[0].data.text, "Good morning")
  assert.equal(translated.segments[0].data.translation, "早上好")
  assert.match(translated.text, /早上好/)
  assert.equal(await client.call(id, "translations"), 1)
  const bilingual = await client.settings.get(id)
  assert.equal(bilingual.values.translation.keepOriginal, true)
  await client.settings.update(
    id,
    {
      ...bilingual.values,
      translation: { ...bilingual.values.translation, keepOriginal: false },
    },
    bilingual.revision,
  )
  const [only] = await client.call(id, "send", link)
  assert.ok(only[6] > 0 && only[6] < cards[0][6])
  const translatedOnly = await client.call(id, "incoming")
  assert.equal(translatedOnly.segments[0].data.text, "早上好")
  assert.equal(translatedOnly.segments[0].data.translation, "早上好")
  assert.doesNotMatch(JSON.stringify(translatedOnly), /Good morning/)
  console.log("NanoJS 翻译模型选择、请求参数、双语与仅译文卡片和中间件复用通过")
  await switches(false, false)
  assert.deepEqual(await client.call(id, "send", link), [])
  assert.equal((await client.call(id, "incoming")).text, link)
  console.log("两个开关的四种组合、下游摘要和消息段通过")
  await client.plugins.reload(id)
  await client.plugins.disable(id)
  console.log("NanoJS 通过，模拟会话返回", pages.length, "张图片")
} finally {
  child.kill()
  await exit
  clearTimeout(timer)
  await rm(root, { recursive: true, force: true })
}
