import type { Plugin } from "../pi-bot/sdk"
import type { FontStatus } from "./fonts"

export const mount: NonNullable<Plugin["mount"]> = (root, ext, api) => {
  if (ext.id !== "fonts") return
  const title = document.createElement("strong")
  title.textContent = "卡片字体"
  const info = document.createElement("p")
  info.textContent =
    "内置 Noto Sans SC、中日韩补充字形和 Twemoji。下载的字族自动用于补字。主字体立即生效。"
  const primary = document.createElement("select")
  primary.setAttribute("aria-label", "主字体")
  const list = document.createElement("select")
  list.setAttribute("aria-label", "下载字族")
  const status = document.createElement("small")
  status.setAttribute("role", "status")
  const row = document.createElement("div")
  row.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:center"
  function button(text: string) {
    const b = document.createElement("button")
    b.type = "button"
    b.textContent = text
    return b
  }
  const get = button("下载选中字体")
  const all = button("下载全部")
  const stop = button("停止后续下载")
  let closed = false,
    stopped = false,
    busy = false
  let fonts: FontStatus["fonts"] = []
  function update() {
    get.disabled = busy || !list.value
    all.disabled = busy || !list.value
    primary.disabled = busy
    list.disabled = busy || !list.value
    stop.hidden = !busy
  }
  const size = (bytes: number) => (bytes / 1048576).toFixed(1) + " MiB"
  const regions = ["notosansjp", "notosanskr", "notosanstc", "notosanshk"]
  async function refresh(message = "") {
    const state = await api.call<FontStatus>("fonts")
    if (closed) return
    fonts = state.fonts
    const rank = (id: string) => (regions.includes(id) ? regions.indexOf(id) : regions.length)
    fonts.sort((a, b) => rank(a.id) - rank(b.id))
    primary.replaceChildren(new Option("Noto Sans SC（内置）", ""))
    list.replaceChildren()
    let pending = 0
    for (const f of fonts) {
      if (f.installed) primary.add(new Option(f.name, f.id))
      else {
        list.add(new Option(f.name + " · " + size(f.size), f.id))
        pending += f.size
      }
    }
    primary.value = state.primary
    all.textContent = "下载全部剩余 (" + size(pending) + ")"
    status.textContent =
      message + "已下载 " + (fonts.length - list.length) + " / " + fonts.length + " 个可选字族"
    update()
  }
  async function run(task: () => Promise<string>) {
    if (busy) return
    busy = true
    stopped = false
    update()
    try {
      await refresh(await task())
    } catch (e) {
      const msg = e instanceof Error ? e.message : "操作失败"
      try {
        await refresh(msg + " · ")
      } catch {
        status.textContent = msg
      }
    } finally {
      busy = false
      update()
    }
  }
  const download = (ids: string[]) =>
    run(async () => {
      for (const [i, id] of ids.entries()) {
        if (closed || stopped) break
        status.textContent =
          "正在下载 " +
          fonts.find((f) => f.id === id)?.name +
          " (" +
          (i + 1) +
          "/" +
          ids.length +
          ")"
        await api.call("font-download", id)
      }
      return stopped ? "已停止 · " : "下载完成 · "
    })
  primary.onchange = () =>
    run(async () => {
      await api.call("font-primary", primary.value)
      return "主字体已更新 · "
    })
  get.onclick = () => download([list.value])
  all.onclick = () => download(fonts.filter((f) => !f.installed).map((f) => f.id))
  stop.onclick = () => {
    stopped = true
  }
  row.append("主字体", primary, list, get, all, stop)
  root.append(title, info, row, status)
  update()
  refresh().catch(() => {
    status.textContent = "无法读取字体目录"
  })
  return () => {
    closed = true
    root.replaceChildren()
  }
}
