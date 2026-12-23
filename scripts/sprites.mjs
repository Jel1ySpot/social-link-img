// Offline only. Rasterize the original paths at release resolution.
import { readFileSync, writeFileSync } from "node:fs"
import { gunzipSync, deflateRawSync } from "node:zlib"
import { initWasm, Resvg } from "@resvg/resvg-wasm"
import { icon, paths } from "../src/style.ts"

await initWasm(readFileSync("node_modules/@resvg/resvg-wasm/index_bg.wasm"))
const index = {}
const chunks = []
let offset = 0
function add(key, size, view, content) {
  const svg = new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${view} ${view}">${content}</svg>`,
  )
  const img = svg.render()
  // Store premultiplied RGBA separately for random access and clean translucent edges.
  const bytes = deflateRawSync(img.pixels, { level: 9 })
  img.free()
  svg.free()
  index[key] = [size, offset, bytes.length]
  chunks.push(bytes)
  offset += bytes.length
}
const emojis = JSON.parse(gunzipSync(readFileSync(".test/twemoji.json.gz")))
for (const [key, body] of Object.entries(emojis)) add(key, 48, 36, body)
for (const key of Object.keys(paths)) add("icon-" + key, 96, 24, icon(key))
const header = Buffer.from(JSON.stringify(index))
const length = Buffer.alloc(4)
length.writeUInt32LE(header.length)
const data = Buffer.concat([length, header, ...chunks])
writeFileSync("assets/sprites.bin", data)
console.log(Object.keys(index).length, data.length)
