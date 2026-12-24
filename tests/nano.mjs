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
    env: { ...process.env, PI_BOT_KEY: key, NANOJS_EXTRACT_DIR: join(root, "cache") },
    stdio: ["ignore", "pipe", "inherit"],
  },
)
const exit = once(child, "close")
const timer = setTimeout(() => child.kill("SIGKILL"), 90000)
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
    const files = { "plugin.js": js }
    for (const name of Object.keys(manifest.files))
      if (name.startsWith("assets/")) files[name] = await readFile("dist/" + name)
    manifest.files["plugin.js"] = createHash("sha256").update(js).digest("hex")
    assert.ok((await client.plugins.push(token, { manifest, files })).running)
  }
  await install(await readFile("dist/plugin.js"))
  const probe = await client.call(id, "test-render", {})
  assert.ok(probe.ok && probe.pages === 1 && probe.bytes > 0)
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
  const { blurSensitive, ...fields } = schema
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
      lib: { entry: "tests/adapter.mjs", formats: ["es"] },
      rolldownOptions: { external: /^node:/ },
    },
  })
  await install(Buffer.from((Array.isArray(result) ? result[0] : result).output[0].code))
  assert.deepEqual(await client.call(id, "send", "hello"), [])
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
  await client.plugins.reload(id)
  await client.plugins.disable(id)
  console.log("NanoJS 通过，模拟会话返回", pages.length, "张图片")
} finally {
  child.kill()
  await exit
  clearTimeout(timer)
  await rm(root, { recursive: true, force: true })
}
