import { layoutCard } from "../src/render"
import { photon } from "../src/photon"
import type { Thread } from "../src/posts"

export async function inspectCard(thread: Thread, media: Map<string, string>) {
  const { draw, height } = layoutCard(thread, media, photon())
  const photos = draw.filter((d) => d.kind === "photo")
  const frames = photos.filter((p) => p.mode !== "avatar")
  const boxes = photos.flatMap((p) => {
    let x = p.x
    return p.images.map((part) => {
      const box = { x, y: p.y, w: part.width, h: p.h }
      x += part.width
      return box
    })
  })
  return {
    draw,
    height,
    description: JSON.stringify(draw),
    boxes,
    frames,
    rotated: frames.filter((p) => p.mode === "rotate").length,
  }
}
