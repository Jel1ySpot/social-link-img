import { host, readAsset, unpack } from "./assets"
import { readBytes } from "./media"
import type { Context } from "../pi-bot/sdk"

interface Face {
  name: string
  ranges: number[]
}
interface Download extends Face {
  id: string
  path: string
  size: number
  sha256: string
}
interface Catalog {
  revision: string
  fonts: Download[]
  extras: (Face & { file: string })[]
}
export interface FontStatus {
  primary: string
  fonts: { id: string; name: string; size: number; installed: boolean }[]
}
function directory(): Catalog {
  return JSON.parse(readAsset("noto.json").toString("utf8"))
}

// The generated ranges omit glyphs already available from the bundled fonts.
function needed(face: Face, points: Set<number>) {
  const ranges = face.ranges
  for (const cp of points) {
    let low = 0,
      high = ranges.length / 2
    while (low < high) {
      const mid = (low + high) >>> 1
      if (cp < ranges[2 * mid]!) high = mid
      else if (cp > ranges[2 * mid + 1]!) low = mid + 1
      else return true
    }
  }
  return false
}
export function fontBuffers(points: Set<number>, manager?: ReturnType<typeof fontManager>) {
  const { bundled, extras } = manager ?? {
    bundled: new Map<string, Uint8Array>(),
    extras: directory().extras,
  }
  function builtin(file: string) {
    if (!bundled.has(file)) bundled.set(file, unpack(file))
    return bundled.get(file)!
  }
  const primary = manager?.primary()
  const buffers: Uint8Array[] = []
  if (primary) buffers.push(primary.bytes)
  buffers.push(builtin("NotoSansSC.ttf.gz"))
  for (const face of extras)
    if (primary?.name !== face.name && needed(face, points)) buffers.push(builtin(face.file))
  manager?.fallbacks(points, buffers, primary?.name)
  return { fontBuffers: buffers, defaultFontFamily: primary?.name ?? "Noto Sans SC" }
}

export function fontManager(
  ctx: Pick<Context, "action" | "ui" | "signal" | "fetch" | "dataPath" | "get" | "set">,
) {
  const { fs, path, crypto } = host!
  const { revision, fonts, extras } = directory()
  const folder = path.join(ctx.dataPath, "fonts")
  const file = (f: Download) => path.join(folder, f.id + ".ttf")
  const valid = (bytes: Uint8Array, f: Download) =>
    bytes.length === f.size && crypto.createHash("sha256").update(bytes).digest("hex") === f.sha256
  const installed = new Set(fonts.filter((f) => fs.existsSync(file(f))).map((f) => f.id))
  let selected = ctx.get<string>("noto-primary") ?? ""
  const find = (id: unknown) => {
    const face = fonts.find((f) => f.id === id)
    if (!face) throw Error("未知的 Noto Sans 字族")
    return face
  }
  const read = (face: Download) => {
    if (!installed.has(face.id)) return
    try {
      const bytes = fs.readFileSync(file(face))
      if (valid(bytes, face))
        return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    } catch {}
    installed.delete(face.id)
  }
  let downloading = false
  ctx.ui({ id: "fonts", slot: "settings", title: "卡片字体" })
  ctx.action(
    "fonts",
    () =>
      ({
        primary: installed.has(selected) ? selected : "",
        fonts: fonts.map(({ id, name, size }) => ({
          id,
          name,
          size,
          installed: installed.has(id),
        })),
      }) satisfies FontStatus,
  )
  ctx.action("font-primary", (id) => {
    const face = id === "" ? undefined : find(id)
    if (face && !read(face)) throw Error("请先下载该字体")
    ctx.set("noto-primary", face?.id ?? "")
    selected = face?.id ?? ""
    return true
  })
  ctx.action("font-download", async (id, request) => {
    const face = find(id)
    if (downloading) throw Error("另一个字体正在下载")
    if (read(face)) return true
    downloading = true
    const signal = AbortSignal.any([ctx.signal, request, AbortSignal.timeout(90000)])
    try {
      const url = "https://raw.githubusercontent.com/google/fonts/" + revision + "/" + face.path
      const res = await ctx.fetch(url, { signal, redirect: "error", credentials: "omit" })
      if (!res.ok) throw Error("字体下载失败 HTTP " + res.status)
      const bytes = await readBytes(res, face.size)
      if (!valid(bytes, face)) throw Error("字体校验失败")
      signal.throwIfAborted()
      fs.mkdirSync(folder, { recursive: true })
      const dest = file(face)
      const temp = dest + ".part"
      try {
        fs.writeFileSync(temp, bytes)
        fs.renameSync(temp, dest)
      } finally {
        fs.rmSync(temp, { force: true })
      }
      installed.add(face.id)
      return true
    } finally {
      downloading = false
    }
  })
  return {
    extras,
    bundled: new Map<string, Uint8Array>(),
    primary() {
      if (!installed.has(selected)) return
      const face = find(selected)
      const bytes = read(face)
      return bytes && { name: face.name, bytes }
    },
    fallbacks(points: Set<number>, buffers: Uint8Array[], primary?: string) {
      // Cap memory even for pathological posts spanning many writing systems.
      let remaining = 24 * 1024 * 1024
      for (const face of fonts) {
        if (
          !installed.has(face.id) ||
          face.name === primary ||
          face.size > remaining ||
          !needed(face, points)
        )
          continue
        const bytes = read(face)
        if (bytes) {
          buffers.push(bytes)
          remaining -= bytes.length
        }
      }
    },
  }
}
