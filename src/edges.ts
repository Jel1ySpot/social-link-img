import { Resvg } from "@resvg/resvg-wasm"

export interface ImageInfo {
  data: string
  width: number
  height: number
}
const depth = 10
const blocks = 128
const rows = blocks * 6
const stride = 2 * depth * 4

// Render just the two ten-pixel strips. The right edge ends at column 9,
// the left edge starts at column 10. Normalize height, not horizontal detail.
export function sampleEdges({ width, data }: ImageInfo) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${2 * depth}" height="${rows}">
  <defs><image id="source" width="${width}" height="${rows}" preserveAspectRatio="none" xlink:href="${data}"/></defs>
  <use xlink:href="#source" x="${depth - width}"/><use xlink:href="#source" x="${depth}"/></svg>`
  const source = new Resvg(svg)
  try {
    const image = source.render()
    try {
      return image.pixels.slice()
    } finally {
      image.free()
    }
  } finally {
    source.free()
  }
}

function color(a: Uint8Array, i: number, b: Uint8Array, j: number) {
  return (
    (Math.abs(a[i]! - b[j]!) + Math.abs(a[i + 1]! - b[j + 1]!) + Math.abs(a[i + 2]! - b[j + 2]!)) /
    3
  )
}
function luma(a: Uint8Array, i: number) {
  return (a[i]! + 2 * a[i + 1]! + a[i + 2]!) / 4
}

// Compare the true seam with nearby horizontal changes and with deliberately
// misaligned rows. Flat borders should not count as evidence of continuity.
export function compare(a: Uint8Array, b: Uint8Array) {
  const blockHeight = rows / blocks
  let valid = 0,
    smooth = 0,
    informative = 0,
    aligned = 0
  let gap = 0,
    control = 0
  for (let base = 0; base < rows; base += blockHeight) {
    let samples = 0,
      seam = 0,
      local = 0,
      slope = 0,
      shifted = 0,
      texture = 0
    for (let row = base; row < base + blockHeight; row++) {
      const left = row * stride + (depth - 1) * 4,
        right = left + 4
      if (a[left + 3]! < 240 || b[right + 3]! < 240) continue
      samples++
      seam += color(a, left, b, right)
      for (let d = 0; d < depth - 1; d++) {
        const x = left - 4 * d,
          y = right + 4 * d
        local += (color(a, x, a, x - 4) + color(b, y, b, y + 4)) / (2 * (depth - 1))
      }
      const prev = row ? -stride : stride
      const dyA = luma(a, left) - luma(a, left + prev)
      const dyB = luma(b, right) - luma(b, right + prev)
      slope += Math.abs(dyA - dyB)
      texture += (Math.abs(dyA) + Math.abs(dyB)) / 2
      // Two offsets in opposite directions reduce accidental matches on repeated patterns.
      const above = (row >= 53 ? -53 : 53) * stride
      const below = (row + 155 < rows ? 155 : -155) * stride
      shifted += (color(a, left, b, right + above) + color(a, left + below, b, right)) / 2
    }
    if (samples < blockHeight / 2) continue
    valid++
    seam /= samples
    local /= samples
    slope /= samples
    shifted /= samples
    texture /= samples
    // Allow small JPEG errors, with extra tolerance in textured regions.
    const continuous = seam <= 7 + 2.2 * local && slope <= 8 + 1.6 * local + texture
    if (continuous) smooth++
    if (shifted < 9 && texture < 3) continue
    informative++
    gap += seam
    control += shifted
    if (continuous && seam + 3 < shifted * 0.8) aligned++
  }
  // Require sustained evidence, not just a few coincidentally similar rows.
  const match =
    valid >= blocks / 2 &&
    informative >= blocks / 8 &&
    smooth >= 0.78 * valid &&
    aligned >= 0.55 * informative &&
    gap < 0.62 * control
  return {
    match,
    valid,
    smooth,
    informative,
    aligned,
    meanGap: gap / (informative || 1),
    meanShifted: control / (informative || 1),
  }
}

export function canJoin(items: ImageInfo[], signal?: AbortSignal) {
  if (items.length < 2 || items.some((d) => d.width < depth || d.height < 16)) return false
  let previous: Uint8Array | undefined
  for (const [i, item] of items.entries()) {
    signal?.throwIfAborted()
    if (item.data === items[i - 1]?.data) return false
    const edges = sampleEdges(item)
    if (previous && !compare(previous, edges).match) return false
    previous = edges
  }
  return true
}
