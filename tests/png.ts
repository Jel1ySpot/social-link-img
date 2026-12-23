import { crc32, deflateSync } from "node:zlib"

// Solid RGB fixtures with real dimensions, compressed pixels and valid checksums.
export function png(width: number, height: number, color: number) {
  function chunk(name: string, data: Buffer) {
    const bytes = Buffer.alloc(12 + data.length)
    bytes.writeUInt32BE(data.length)
    bytes.write(name, 4)
    data.copy(bytes, 8)
    bytes.writeUInt32BE(crc32(bytes.subarray(4, -4)), bytes.length - 4)
    return bytes
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 2
  const pixels = Buffer.alloc((1 + 3 * width) * height)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) pixels.writeUIntBE(color, y * (1 + 3 * width) + 1 + x * 3, 3)
  const raw = Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(pixels)),
    chunk("IEND", Buffer.alloc(0)),
  ])
  return "data:image/png;base64," + raw.toString("base64")
}
