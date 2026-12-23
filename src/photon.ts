import { host, readAsset, unpack } from "./assets"
import { type ImageInfo } from "./edges"
import { theme } from "./style"
import { CardError } from "./x"

// The ABI is implemented in scripts/card.rs. Views into memory must not
// survive another allocating WASM call, which may grow the linear memory.
interface Engine {
  memory: WebAssembly.Memory
  buffer(size: number): number
  add_photo(): number
  source_width(id: number): number
  source_height(id: number): number
  edges(id: number, rows: number, depth: number): number
  add_font(): number
  add_sprite(size: number): number
  begin(w: number, h: number): void
  rect(x: number, y: number, right: number, bottom: number, radius: number, color: number): void
  label(x: number, y: number, size: number, color: number, bold: number, center: number): void
  tile(
    id: number,
    x: number,
    y: number,
    w: number,
    h: number,
    left: number,
    top: number,
    right: number,
    bottom: number,
    r: number,
    mode: number,
  ): void
  png(): number
  output(): number
}

interface Box {
  x: number
  y: number
  w: number
  h: number
  radius: number
}
export type Draw =
  | (Box & { kind: "rect"; fill: string; stroke?: number })
  | (Box & {
      kind: "photo"
      background: string
      mode: "avatar" | "photo" | "rotate"
      images: { image: ImageInfo; width: number }[]
    })
  | { kind: "sprite"; key: string; x: number; y: number; size: number }
  | {
      kind: "text"
      text: string
      x: number
      y: number
      size: number
      color: string
      bold: boolean
      center: boolean
    }

function atlas() {
  const file = readAsset("sprites.bin")
  const base = file.readUInt32LE(0) + 4
  const index: Record<string, [number, number, number]> = JSON.parse(file.toString("utf8", 4, base))
  return { file, base, index }
}
let sprites: ReturnType<typeof atlas> | undefined
export function hasSprite(key: string) {
  return Object.hasOwn((sprites ??= atlas()).index, key)
}

let moduleCache: WebAssembly.Module | undefined
const rgb = (color: string) => parseInt(color.slice(1), 16)
const invalid = () => new CardError("图片无效、格式不支持或尺寸过大，未生成卡片。")

export function photon() {
  moduleCache ??= new WebAssembly.Module(unpack("photon.wasm.gz") as Uint8Array<ArrayBuffer>)
  const api = new WebAssembly.Instance(moduleCache, {}).exports as unknown as Engine
  const loaded = new Map<string, ImageInfo>()
  const icons = new Map<string, number>()
  function input(bytes: Uint8Array) {
    const offset = api.buffer(bytes.length)
    new Uint8Array(api.memory.buffer, offset, bytes.length).set(bytes)
  }
  function photo(data?: string): ImageInfo {
    if (!data || !/^data:image\/(jpeg|png|gif);base64,/.test(data)) throw invalid()
    const known = loaded.get(data)
    if (known) return known
    input(Buffer.from(data.slice(data.indexOf(",") + 1), "base64"))
    let id: number
    try {
      id = api.add_photo()
    } catch {
      throw invalid()
    }
    if (id === -2) throw new CardError("图片解码总量超过 6400 万像素，未生成卡片。")
    if (id < 0) throw invalid()
    const item = { data, id, width: api.source_width(id), height: api.source_height(id) }
    loaded.set(data, item)
    return item
  }
  function sample(item: ImageInfo, rows: number, depth: number) {
    const offset = api.edges(item.id, rows, depth)
    return new Uint8Array(api.memory.buffer, offset, rows * depth * 8).slice()
  }
  function sprite(key: string) {
    const known = icons.get(key)
    if (known !== undefined) return known
    const { file, base, index } = (sprites ??= atlas())
    const [side, start, length] = index[key]!
    input(host!.zlib.inflateRawSync(file.subarray(base + start, base + start + length)))
    const id = api.add_sprite(side)
    icons.set(key, id)
    return id
  }
  function fonts(buffers: Uint8Array[]) {
    for (const bytes of buffers) {
      input(bytes)
      if (!api.add_font()) throw new CardError("卡片字体加载失败。")
    }
  }
  function encode(draw: Draw[], width: number, height: number, signal: AbortSignal) {
    const scale = width / 720
    const px = (n: number) => Math.round(n * scale)
    api.begin(width, Math.max(1, px(height)))
    for (const op of draw) {
      signal.throwIfAborted()
      const x = px(op.x),
        y = px(op.y)
      if (op.kind === "text") {
        input(Buffer.from(op.text))
        api.label(op.x * scale, op.y * scale, op.size * scale, rgb(op.color), +op.bold, +op.center)
        continue
      }
      if (op.kind === "sprite") {
        const size = Math.max(1, px(op.size))
        api.tile(sprite(op.key), x, y, size, size, x, y, x + size, y + size, 0, 3)
        continue
      }
      const right = px(op.x + op.w),
        bottom = px(op.y + op.h)
      const r = Math.min(px(op.radius), Math.floor((right - x) / 2), Math.floor((bottom - y) / 2))
      const inset = op.kind === "rect" ? px(op.stroke ?? 0) : op.mode === "avatar" ? 0 : 1
      if (inset) api.rect(x, y, right, bottom, r, rgb(theme.border))
      const clip = [
        x + inset,
        y + inset,
        right - inset,
        bottom - inset,
        Math.max(0, r - inset),
      ] as const
      if (op.kind === "rect") {
        api.rect(...clip, rgb(op.fill))
        continue
      }
      if (inset && op.images.some(({ image }) => !image.data.startsWith("data:image/jpeg;")))
        api.rect(...clip, rgb(op.background))
      const rotated = op.mode === "rotate"
      // Round cumulative boundaries so neighbouring slices share the same pixel.
      let pos = rotated ? op.y : op.x
      for (const part of op.images) {
        const start = px(pos)
        pos += part.width
        const length = px(pos) - start
        const w = rotated ? right - x : length,
          h = rotated ? length : bottom - y
        if (w < 1 || h < 1) continue
        api.tile(
          part.image.id,
          rotated ? x : start,
          rotated ? start : y,
          w,
          h,
          ...clip,
          rotated ? 2 : op.mode === "avatar" ? 1 : 0,
        )
      }
    }
    const size = api.png()
    return (
      "data:image/png;base64," +
      Buffer.from(api.memory.buffer, api.output(), size).toString("base64")
    )
  }
  return { photo, sample, fonts, encode }
}
