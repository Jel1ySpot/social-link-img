import { spawn } from "node:child_process"
import { existsSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { layout } from "./card"
import { fitCard } from "./size"
import { CardError } from "./x"

// A private profile per job. Only local HTML is painted, without an X session or remote page.
export async function render(html: string, signal: AbortSignal) {
  signal.throwIfAborted()
  const profile = await mkdtemp(join(tmpdir(), "social-link-img-"))
  try {
    return await capture(html, profile, signal)
  } finally {
    await rm(profile, { force: true, recursive: true, maxRetries: 3 })
  }
}

async function capture(html: string, profile: string, signal: AbortSignal) {
  const env: NodeJS.ProcessEnv = {}
  for (const key of [
    "PATH",
    "HOME",
    "LANG",
    "LD_LIBRARY_PATH",
    "FONTCONFIG_FILE",
    "FONTCONFIG_PATH",
    "XDG_RUNTIME_DIR",
  ])
    if (process.env[key]) env[key] = process.env[key]
  const browser =
    process.env.SOCIAL_LINK_CHROMIUM ||
    [
      "/usr/bin/chromium",
      "/usr/bin/chromium-browser",
      "/usr/bin/google-chrome",
      "/usr/bin/chrome-headless-shell",
    ].find((path) => existsSync(path)) ||
    "chromium"
  const child = spawn(
    browser,
    [
      "--headless",
      "--disable-gpu",
      "--disable-background-networking",
      "--disable-extensions",
      "--no-first-run",
      "--host-resolver-rules=MAP * ~NOTFOUND",
      "--remote-debugging-port=0",
      "--user-data-dir=" + profile,
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"], env },
  )
  let ws: WebSocket | undefined
  const closed = new Promise<void>((resolve) => child.once("close", () => resolve()))
  let rejectCurrent: (reason: unknown) => void = () => {}
  const failed = () => rejectCurrent(new CardError("无法渲染卡片，请检查 Chromium 和字体安装。"))
  const abort = () => {
    rejectCurrent(signal.reason)
    child.kill()
  }
  child.on("error", (error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") rejectCurrent(new CardError("未找到 Chromium。"))
    else failed()
  })
  child.on("exit", failed)
  signal.addEventListener("abort", abort, { once: true })
  try {
    signal.throwIfAborted()
    const address = await new Promise<string>((resolve, reject) => {
      rejectCurrent = reject
      let log = ""
      child.stderr.on("data", (chunk) => {
        log = (log + chunk.toString()).slice(-4096)
        const url = log.match(
          /DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[\da-f-]{36})/,
        )
        if (url) resolve(url[1]!)
      })
    })
    const socket = (ws = new WebSocket(address))
    await new Promise<void>((resolve, reject) => {
      rejectCurrent = reject
      socket.onopen = () => resolve()
      socket.onerror = socket.onclose = failed
    })
    let id = 0
    let sessionId: string | undefined
    // All commands are sequential. Ignore unsolicited lifecycle events.
    function send(method: string, params: object = {}) {
      signal.throwIfAborted()
      if (socket.readyState !== WebSocket.OPEN) throw new CardError("浏览器已关闭。")
      return new Promise<Record<string, any>>((resolve, reject) => {
        rejectCurrent = reject
        socket.onmessage = (event) => {
          const message = JSON.parse(event.data)
          if (message.id !== id) return
          if (message.error) failed()
          else resolve(message.result)
        }
        socket.send(JSON.stringify({ id: ++id, sessionId, method, params }))
      })
    }
    const { targetId } = await send("Target.createTarget", { url: "about:blank" })
    sessionId = (await send("Target.attachToTarget", { targetId, flatten: true })).sessionId
    await send("Emulation.setDeviceMetricsOverride", {
      width: 720,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    })
    const { frameTree } = await send("Page.getFrameTree")
    await send("Page.setDocumentContent", { frameId: frameTree.frame.id, html })
    async function evaluate(expression: string): Promise<number> {
      const { result, exceptionDetails } = await send("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: true,
      })
      if (exceptionDetails || !Number.isSafeInteger(result.value))
        throw new CardError("卡片排版失败。")
      return result.value
    }
    const height = await evaluate(layout)
    return await fitCard(height, 1080, signal, async (width) => {
      const { data } = await send("Page.captureScreenshot", {
        format: "jpeg",
        quality: 93,
        captureBeyondViewport: true,
        clip: { x: 0, y: 0, width: 720, height, scale: width / 720 },
      })
      return "data:image/jpeg;base64," + data
    })
  } finally {
    signal.removeEventListener("abort", abort)
    ws?.close()
    if (child.exitCode === null) child.kill()
    const timer = setTimeout(() => child.kill("SIGKILL"), 1500)
    await closed
    clearTimeout(timer)
  }
}
