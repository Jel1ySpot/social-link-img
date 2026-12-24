import { mediaLimit } from "../pi-bot/sdk"
import { CardError } from "./media"

export function imageBytes(data: string) {
  return (
    ((data.length - data.indexOf(",") - 1) * 3) / 4 -
    (data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0)
  )
}

// The card has a fixed layout width of 720 units.
export async function fitCard(
  height: number,
  preferredWidth: number,
  signal: AbortSignal,
  encode: (width: number) => string | Promise<string>,
  limit = mediaLimit,
) {
  // Limit the long edge and the RGBA buffer (about 64 MiB) independently.
  const ratio = height / 720
  let width = Math.floor(Math.min(preferredWidth, 32000 / ratio, Math.sqrt(16000000 / ratio)))
  while (width > 0) {
    signal.throwIfAborted()
    const data = await encode(width)
    signal.throwIfAborted()
    const bytes = imageBytes(data)
    if (bytes <= limit) return data
    width = Math.floor(width * 0.9 * Math.sqrt(limit / bytes))
  }
  throw new CardError("内容过长，无法生成符合附件大小限制的长图。")
}
