import test from "node:test"
import assert from "node:assert/strict"
import { photon, type Draw } from "../src/photon"
import { fontBuffers } from "../src/fonts"
import { png } from "./png"

const signal = new AbortController().signal

// Read back only synthetic fixtures. Asking for both full-width strips
// produces two copies per row, in the exact output pixel format.
function pixels(encoded: string) {
  const engine = photon()
  const image = engine.photo(encoded)
  const bytes = engine.sample(image, image.height, image.width)
  return (x: number, y: number) => {
    const offset = (y * image.width * 2 + x) * 4
    return Array.from(bytes.slice(offset, offset + 3))
  }
}

test("同一原图只加载一次，复用到多次导出，外框恰好 1px，切片无缝且整组顺时针旋转", () => {
  const engine = photon()
  const src = png(10, 10, (_, y) => (y >= 5 ? 0x0000ff : 0xff0000))
  const image = engine.photo(src)
  assert.equal(engine.photo(src), image)
  const next = engine.photo(png(10, 10, 0x00ff00))
  assert.equal(next.id, 1)
  const frame: Draw = {
    kind: "photo",
    mode: "rotate",
    x: 10,
    y: 10,
    w: 30,
    h: 60,
    radius: 6,
    background: "#111113",
    images: [
      { image, width: 30 },
      { image: next, width: 30 },
    ],
  }
  for (const width of [720, 360]) {
    const at = pixels(engine.encode([frame], width, 90, signal))
    const n = width / 720
    assert.deepEqual(at(10 * n, 10 * n), [0, 0, 0])
    assert.deepEqual(at(10 * n, 26 * n), [52, 52, 55])
    assert.deepEqual(at(10 * n + 1, 26 * n), [0, 0, 255])
    assert.deepEqual(at(34 * n, 26 * n), [255, 0, 0])
    assert.deepEqual(at(16 * n, 40 * n - 1), [0, 0, 255])
    assert.deepEqual(at(16 * n, 40 * n), [0, 255, 0])
  }
})

test("直接绘制 CJK 字形、彩色表情和独立图标", () => {
  const engine = photon()
  engine.fonts(fontBuffers(new Set([0x4e2d, 0xd55c])).fontBuffers)
  const encoded = engine.encode(
    [
      {
        kind: "text",
        text: "中한",
        color: "#ffffff",
        x: 0,
        y: 40,
        size: 32,
        bold: false,
        center: false,
      },
      { kind: "sprite", key: "1f600", x: 80, y: 5, size: 40 },
      { kind: "sprite", key: "icon-喜欢", x: 128, y: 5, size: 40 },
    ],
    720,
    60,
    signal,
  )
  const at = pixels(encoded)
  const count = (
    start: number,
    end: number,
    check: (r: number, g: number, b: number) => boolean,
  ) => {
    let hits = 0
    for (let y = 0; y < 52; y++)
      for (let x = start; x < end; x++) {
        const [r, g, b] = at(x, y)
        if (check(r!, g!, b!)) hits++
      }
    return hits
  }
  assert.ok(count(0, 32, (r) => r > 128) > 40)
  assert.ok(count(32, 64, (r) => r > 128) > 40)
  assert.ok(count(80, 120, (r, g, b) => r > 180 && g > 130 && b < 100) > 100)
  assert.ok(count(128, 168, (r, g, b) => r > 200 && g < 100 && b < 100) > 100)
})

test("中英文混排的昵称和正文中，尹字长横穿过两处重叠笔画时保持连续", () => {
  const engine = photon()
  engine.fonts(fontBuffers(new Set([0x5c39, 0x9165])).fontBuffers)
  const draw: Draw[] = [true, false].map((bold, line) => ({
    kind: "text",
    text: "Rocky.尹酥",
    x: 139,
    y: 80.5 + line * 40,
    size: 28,
    color: "#f4f4f5",
    center: false,
    bold,
  }))
  const at = pixels(engine.encode(draw, 1080, 140, signal))
  // Noto Sans SC at 42 px. Look for a continuous bright run across the
  // middle horizontal stroke, allowing for subpixel baseline positioning.
  for (const baseline of [121, 181]) {
    let longest = 0
    for (let y = baseline - 25; y < baseline - 17; y++) {
      let run = 0
      for (let x = 338; x < 383; x++) {
        run = at(x, y)[0]! >= 210 ? run + 1 : 0
        longest = Math.max(longest, run)
      }
    }
    assert.ok(longest >= 34, `长横断裂，最长连续亮像素仅 ${longest} 个`)
  }
})

test("尺寸和尾部标志正常但压缩内容损坏时拒绝出图", () => {
  const raw = Buffer.from(png(30, 40, 0xffffff).split(",")[1]!, "base64")
  raw[raw.indexOf("IDAT") + 4] = 0
  assert.throws(() => photon().photo("data:image/png;base64," + raw.toString("base64")), /图片无效/)
})
