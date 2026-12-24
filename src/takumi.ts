import type { Node, ImageNode } from "@takumi-rs/wasm"
import { createBindings } from "./bindings"
import { createMask } from "./mask"
import qrcode from "qrcode-generator"
import { imageSize } from "image-size"
import { unpack } from "./assets"
import type { ImageInfo } from "./edges"
import { icon, paths, theme } from "./style"
import { CardError } from "./media"

export function createResources(mask = createMask()) {
  const { Renderer, initSync } = createBindings()
  try {
    const bytes = unpack("takumi.wasm.gz")
    initSync({ module: new WebAssembly.Module(bytes as Uint8Array<ArrayBuffer>) })
    let paths: Record<string, string> | undefined
    function graphics(): Record<string, string> {
      return (paths ??= JSON.parse(new TextDecoder().decode(unpack("twemoji.json.gz"))))
    }
    return { Renderer, graphics, mask }
  } catch (error) {
    if (/SIMD/i.test(String(error)))
      throw new CardError("当前宿主未启用 WebAssembly SIMD，无法加载 Takumi。")
    throw new CardError("无法初始化 Takumi，请检查插件资源和宿主的 WebAssembly 支持。")
  }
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
      striped?: boolean
      images: { image: ImageInfo; width: number }[]
    })
  | { kind: "qr"; url: string; x: number; y: number; size: number }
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

type Resources = ReturnType<typeof createResources>

function svg(key: string, graphics: Resources["graphics"]) {
  const isIcon = key.startsWith("icon-")
  const view = isIcon ? 24 : 36
  const body = isIcon ? icon(key.slice(5) as keyof typeof paths) : graphics()[key]
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" width="${view}" height="${view}" viewBox="0 0 ${view} ${view}">${body}</svg>`
  return "data:image/svg+xml;base64," + Buffer.from(xml).toString("base64")
}

const invalid = () => new CardError("图片无效、格式不支持或尺寸过大，未生成卡片。")
function dimensions(data: string) {
  const bytes = Buffer.from(data.slice(data.indexOf(",") + 1), "base64")
  try {
    const { width, height, type } = imageSize(bytes)
    const complete =
      (type === "jpg" && bytes.lastIndexOf(Buffer.from([255, 217])) > 0) ||
      (type === "png" && bytes.subarray(-8).equals(Buffer.from("49454e44ae426082", "hex"))) ||
      (type === "gif" && bytes.at(-1) === 0x3b)
    if (!complete || width < 1 || height < 1 || width * height > 20_000_000) throw invalid()
    return { width, height }
  } catch {
    throw invalid()
  }
}

function absolute(left: number, top: number, width: number, height: number) {
  return { position: "absolute" as const, left, top, width, height, flexShrink: 0 }
}

// The intrinsic box determines Takumi's decoded bitmap cache key. Only
// transform the paint, including on retries at a smaller output width.
function original(image: ImageInfo, x: number, y: number, w: number, h: number): ImageNode {
  return {
    type: "image",
    src: image.data,
    style: {
      ...absolute(x, y, image.width, image.height),
      transformOrigin: "top left",
      transform: `scale(${w / image.width},${h / image.height})`,
    },
  }
}

// The card and the standalone attachment use identical source transforms.
// Borders, corners and the optional frosted overlay belong to the card only.
function tileLayer(
  images: { image: ImageInfo; width: number }[],
  rotate: boolean,
  w: number,
  h: number,
  k: number,
): Node {
  const px = (n: number) => Math.round(n * k)
  const [width, height] = rotate ? [h, w] : [w, h]
  let offset = 0
  const tiles: Node[] = []
  for (const [i, part] of images.entries()) {
    const left = px(offset)
    offset += part.width
    const right = i === images.length - 1 ? width : px(offset)
    if (right > left) tiles.push(original(part.image, left, 0, right - left, height))
  }
  return {
    type: "container",
    style: {
      ...absolute(0, 0, width, height),
      ...(rotate
        ? { transformOrigin: "top left", transform: `translateX(${w}px) rotate(90deg)` }
        : {}),
    },
    children: tiles,
  }
}

function gallery(op: Extract<Draw, { kind: "photo" }>, k: number): Node {
  const px = (n: number) => Math.round(n * k)
  const x = px(op.x),
    y = px(op.y)
  const w = Math.max(1, px(op.x + op.w) - x),
    h = Math.max(1, px(op.y + op.h) - y)
  const radius = Math.min(px(op.radius), w / 2, h / 2)
  const box = absolute(x, y, w, h)
  const children: Node[] = []
  if (op.mode === "avatar") {
    const image = op.images[0]!.image
    const zoom = Math.max(w / image.width, h / image.height)
    const iw = image.width * zoom,
      ih = image.height * zoom
    children.push(original(image, (w - iw) / 2, (h - ih) / 2, iw, ih))
  } else {
    const rotate = op.mode === "rotate"
    children.push(tileLayer(op.images, rotate, w, h, k))
    // Mask the backdrop after joining and rotating the tiles. Keep the border outside the mask.
    if (op.striped) {
      const stripe = Math.max(1, Math.round(40 * k))
      const blur = Math.max(1, Math.round(24 * k))
      children.push({
        type: "container",
        style: {
          ...absolute(0, 0, w, h),
          backdropFilter: `blur(${blur}px)`,
          maskImage: `repeating-linear-gradient(135deg, #ffffff00 0px, #ffffff00 ${stripe}px, #fff ${stripe}px, #fff ${stripe * 2}px)`,
        },
      })
    }
    children.push({
      type: "container",
      style: {
        ...absolute(0, 0, w, h),
        borderRadius: radius,
        border: "1px solid " + theme.border,
      },
    })
  }
  return {
    type: "container",
    style: { ...box, overflow: "hidden", borderRadius: radius, backgroundColor: op.background },
    children,
  }
}

function scene(
  draw: Draw[],
  width: number,
  height: number,
  family: string,
  graphics: Resources["graphics"],
): Node {
  const k = width / 720
  const sprites = new Map<string, string>()
  const children = draw.map((op): Node => {
    const x = op.x * k,
      y = op.y * k
    if (op.kind === "photo") return gallery(op, k)
    if (op.kind === "rect")
      return {
        type: "container",
        style: {
          ...absolute(x, y, op.w * k, op.h * k),
          backgroundColor: op.fill,
          borderRadius: op.radius * k,
          ...(op.stroke
            ? { border: `${Math.max(1, Math.round(op.stroke * k))}px solid ${theme.border}` }
            : {}),
        },
      }
    const size = op.size * k
    if (op.kind === "qr") {
      const code = qrcode(0, "M")
      code.addData(op.url)
      code.make()
      // Four quiet modules on each edge. Use integral pixels at normal card sizes.
      const units = code.getModuleCount() + 8
      const step = Math.max(2, Math.floor(size / units))
      const side = Math.min(step * units, Math.round(size))
      const offset = (size - side) / 2
      const svg = code.createSvgTag(step)
      return {
        type: "image",
        src: "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64"),
        style: {
          ...absolute(Math.round(x + offset), Math.round(y + offset), side, side),
          borderRadius: Math.round(side * 0.11),
          opacity: 0.62,
        },
      }
    }
    if (op.kind === "sprite") {
      if (!sprites.has(op.key)) sprites.set(op.key, svg(op.key, graphics))
      return { type: "image", src: sprites.get(op.key)!, style: absolute(x, y, size, size) }
    }
    const lineWidth = op.center ? size * 2 : Math.max(1, width - x)
    return {
      type: "text",
      text: op.text,
      style: {
        ...absolute(op.center ? x - size : x, y - size * 0.94, lineWidth, size * 1.4),
        fontSize: size,
        fontWeight: op.bold ? 700 : 400,
        color: op.color,
        lineHeight: 1,
        whiteSpace: "pre",
        textAlign: op.center ? "center" : "left",
      },
    }
  })
  return {
    type: "container",
    style: {
      width,
      height,
      position: "relative",
      fontFamily: family,
      backgroundColor: theme.canvas,
    },
    children,
  }
}

// No third-party requests. All source images come from the host fetch layer.
const offline = {
  sources: [],
  fetch: async (): Promise<Response> => {
    throw invalid()
  },
}
export function takumi({ Renderer, graphics, mask } = createResources()) {
  const renderer = new Renderer()
  const loaded = new Map<string, ImageInfo>()
  const samples = new Map<number, Uint8Array>()
  let pixels = 0
  let family = "Noto Sans SC"
  function photo(data?: string): ImageInfo {
    if (!data || !/^data:image\/(jpeg|png|gif);base64,/.test(data)) throw invalid()
    const known = loaded.get(data)
    if (known) return known
    const { width, height } = dimensions(data)
    pixels += width * height
    if (pixels > 64_000_000) throw new CardError("图片解码总量超过 6400 万像素，未生成卡片。")
    const item = { data, id: loaded.size, width, height }
    loaded.set(data, item)
    return item
  }
  async function sample(item: ImageInfo, rows: number, depth: number, signal?: AbortSignal) {
    const known = samples.get(item.id)
    if (known) return known
    const width = depth * 2,
      height = item.height
    const strip = (left: number): ImageNode => ({
      type: "image",
      src: item.data,
      style: absolute(left, 0, item.width, height),
    })
    const tree: Node = {
      type: "container",
      style: { width, height, overflow: "hidden", position: "relative" },
      children: [strip(depth - item.width), strip(depth)],
    }
    let raw
    try {
      raw = await renderer.render(tree, { width, height, format: "raw", signal, images: offline })
    } catch {
      signal?.throwIfAborted()
      throw invalid()
    }
    const stride = width * 4
    const out = new Uint8Array(rows * stride)
    for (let row = 0; row < rows; row++) {
      const start = Math.floor(((row + 0.5) * height) / rows) * stride
      out.set(raw.subarray(start, start + stride), row * stride)
    }
    samples.set(item.id, out)
    return out
  }
  async function fonts(buffers: Uint8Array[], primary = "Noto Sans SC") {
    for (const bytes of buffers) await renderer.registerFont(bytes)
    family = primary === "Noto Sans SC" ? primary : primary + ", Noto Sans SC"
  }
  async function encode(draw: Draw[], width: number, layoutHeight: number, signal: AbortSignal) {
    signal.throwIfAborted()
    const height = Math.max(1, Math.round((layoutHeight * width) / 720))
    return png(scene(draw, width, height, family, graphics), width, height, signal)
  }
  function stitch(
    images: { image: ImageInfo; width: number }[],
    rotate: boolean,
    width: number,
    height: number,
    k: number,
    signal: AbortSignal,
  ) {
    const tree: Node = {
      type: "container",
      style: { width, height, position: "relative", overflow: "hidden" },
      children: [tileLayer(images, rotate, width, height, k)],
    }
    return png(tree, width, height, signal)
  }
  async function png(tree: Node, width: number, height: number, signal: AbortSignal) {
    try {
      const data = await renderer.render(tree, {
        width,
        height,
        format: "png",
        signal,
        images: offline,
      })
      return "data:image/png;base64," + Buffer.from(data).toString("base64")
    } catch (error) {
      signal.throwIfAborted()
      if (/image resolution|decode|malformed/i.test(String(error))) throw invalid()
      throw new CardError("Takumi 渲染失败，未生成卡片。")
    }
  }
  return {
    mask,
    hasSprite: (key: string) => Object.hasOwn(graphics(), key),
    photo,
    sample,
    fonts,
    encode,
    stitch,
    stats: () => renderer.cacheStats().images,
    free: () => renderer.free(),
  }
}
