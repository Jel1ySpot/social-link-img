import test from "node:test"
import assert from "node:assert/strict"
import { takumi, type Draw } from "../src/takumi"
import { fontBuffers } from "../src/fonts"
import { png, strip } from "./png"
import { PNG } from "pngjs"
import { canJoin } from "../src/edges"

const signal = new AbortController().signal
function pixels(encoded: string) {
  const { width, data } = PNG.sync.read(Buffer.from(encoded.split(",")[1]!, "base64"))
  return (x: number, y: number) => {
    const offset = (y * width + x) * 4
    return Array.from(data.subarray(offset, offset + 3))
  }
}
test("同一原图只加载一次，复用到多次导出，外框恰好 1px，切片无缝且整组顺时针旋转", async (t) => {
  const engine = takumi()
  t.after(engine.free)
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
    const at = pixels(await engine.encode([frame], width, 90, signal))
    const n = width / 720
    // The antialiased outer corner can cover a fraction of a pixel.
    assert.ok(at(10 * n, 10 * n).every((v) => v <= 1))
    assert.deepEqual(at(10 * n, 26 * n), [52, 52, 55])
    assert.deepEqual(at(10 * n + 1, 26 * n), [0, 0, 255])
    assert.deepEqual(at(34 * n, 26 * n), [255, 0, 0])
    assert.deepEqual(at(16 * n, 40 * n - 1), [0, 0, 255])
    assert.deepEqual(at(16 * n, 40 * n), [0, 255, 0])
  }
})

test("直接绘制 CJK 字形、彩色表情和独立图标", async (t) => {
  const engine = takumi()
  t.after(engine.free)
  await engine.fonts(fontBuffers(new Set([0x4e2d, 0xd55c])).fontBuffers)
  const encoded = await engine.encode(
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

test("中英文混排的昵称和正文中，尹字长横穿过两处重叠笔画时保持连续", async (t) => {
  const engine = takumi()
  t.after(engine.free)
  await engine.fonts(fontBuffers(new Set([0x5c39, 0x9165])).fontBuffers)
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
  const at = pixels(await engine.encode(draw, 1080, 140, signal))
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

test("仅条纹内模糊且间隔保留原图细节，跨拼缝连续，旋转和缩小后保留边框", async (t) => {
  const engine = takumi()
  t.after(engine.free)
  const image = engine.photo(png(200, 400, (x) => ((x >> 3) % 2 ? 0xf0f0f0 : 0x101010)))
  for (const mode of ["photo", "rotate"] as const) {
    const frame: Draw = {
      kind: "photo",
      x: 20,
      y: 20,
      w: 400,
      h: 400,
      radius: 20,
      mode,
      striped: true,
      background: "#111113",
      images: [
        { image, width: 200 },
        { image, width: 200 },
      ],
    }
    for (const width of [720, 360]) {
      const at = pixels(await engine.encode([frame], width, 450, signal))
      const red = (x: number, y: number) => at((x * width) / 720, (y * width) / 720)[0]!
      assert.deepEqual(at(width / 4, (20 * width) / 720), [52, 52, 55])
      assert.equal(red(16, 220), 0)
      const original = pixels(
        await engine.encode([{ ...frame, striped: false }], width, 450, signal),
      )
      const stripeAt = (x: number, y: number) => {
        const base = original((x * width) / 720, (y * width) / 720)[0]!
        const value = red(x, y)
        if (value === base) return false
        assert.ok(Math.abs(value - 128) <= 20, `条纹像素偏离黑白交替图的均值，得到 ${value}`)
        return true
      }
      const row = Array.from({ length: 51 }, (_, i) => stripeAt(120 + 4 * i, 220))
      assert.ok(row.includes(true) && row.includes(false))
      for (let i = 0; i < row.length; i++) {
        assert.equal(row[i], stripeAt(100 + 4 * i, 240))
      }
    }
  }
})

test("尺寸和尾部标志正常但压缩内容损坏时拒绝出图", async (t) => {
  const raw = Buffer.from(png(30, 40, 0xffffff).split(",")[1]!, "base64")
  raw[raw.indexOf("IDAT") + 4] = 0
  const engine = takumi()
  t.after(engine.free)
  const image = engine.photo("data:image/png;base64," + raw.toString("base64"))
  await assert.rejects(engine.sample(image, 768, 10, signal), /图片无效/)
  const op: Draw = {
    kind: "photo",
    mode: "photo",
    background: "#111113",
    x: 0,
    y: 0,
    w: 30,
    h: 40,
    radius: 4,
    images: [{ image, width: 30 }],
  }
  await assert.rejects(engine.encode([op], 720, 50, signal), /图片无效/)
})

test("原图边缘采样与横拼、纵排、旋转和降尺寸重试复用同一份像素缓存", async (t) => {
  const engine = takumi()
  t.after(engine.free)
  const items = [0, 60, 120, 180].map((x) => engine.photo(strip(x, 60, 160)))
  assert.ok(await canJoin(items, engine.sample, signal))
  assert.equal(await canJoin([...items].reverse(), engine.sample, signal), false)
  const before = engine.stats()
  assert.ok(before.misses > 0)
  const panel: Draw = {
    kind: "photo",
    x: 0,
    y: 0,
    w: 120,
    h: 80,
    background: "#111113",
    radius: 4,
    mode: "photo",
    images: items.map((image) => ({ image, width: 30 })),
  }
  const vertical: Draw[] = items.map((image, i) => ({
    ...panel,
    y: i * 80,
    w: 30,
    images: [{ image, width: 30 }],
  }))
  for (const ops of [[panel], vertical, [{ ...panel, mode: "rotate" as const, w: 80, h: 120 }]]) {
    for (const width of [720, 360]) {
      const result = await engine.encode(ops, width, 320, signal)
      assert.ok(result.startsWith("data:image/png;base64,iVBO"))
      const stats = engine.stats()
      assert.equal(stats.misses, before.misses)
      assert.equal(stats.evictions, 0)
      assert.ok(stats.hits > before.hits)
    }
  }
})
