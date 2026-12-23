import type { Post } from "./posts"

export const theme = {
  canvas: "#000000",
  panel: "#111113",
  inset: "#1a1a1d",
  border: "#343437",
  text: "#f4f4f5",
  muted: "#a4a4aa",
  like: "#ff494f",
}

// Each path uses a 24 × 24 viewBox in both rendering engines.
const paths = {
  x: "M1 1h6.6l5.62 7.54L19.8 1h2.3l-7.8 8.96L23.99 23h-6.6l-6.1-8.2L4.14 23H1.82l8.4-9.64ZM4.45 2.72l13.78 18.56h2.33L6.76 2.72Z",
  回复: "M21.9 11.55c0 4.81-4.38 8.73-9.86 8.73-1.77 0-3.44-.41-4.87-1.14L2 20.66l1.59-4.59a8.02 8.02 0 0 1-1.45-4.52c0-4.82 4.42-8.74 9.9-8.74s9.86 3.92 9.86 8.74Z",
  转帖: "M13.4 3.3 22 11.6l-8.6 8v-4.9c-5.3 0-8.9 2.2-11.4 5.7C3.1 12 6.6 8 13.4 8Z",
  喜欢: "M12 21.6C9.6 19.4 1.5 14.3 1.5 8.3A5.85 5.85 0 0 1 12 4.72 5.85 5.85 0 0 1 22.5 8.3c0 6-8.1 11.1-10.5 13.3Z",
  收藏: "m12 2 3.05 6.55 7.1.94-5.21 4.93 1.29 7.08L12 18.03 5.77 21.5l1.29-7.08-5.21-4.93 7.1-.94Z",
  引用: "M10 6H3v8h4l-2 5 5-5ZM21 6h-7v8h4l-2 5 5-5Z",
  浏览: "M4 19V9m5 10V4m6 15v-6m5 6V7",
  replyTo: "M4 3v8a4 4 0 0 0 4 4h12m-5-5 5 5-5 5",
}

export function icon(key: keyof typeof paths) {
  const paint =
    key === "x" || key === "喜欢"
      ? `fill="${key === "喜欢" ? theme.like : theme.text}" fill-rule="evenodd"`
      : `fill="none" stroke="${key === "引用" || key === "浏览" || key === "replyTo" ? theme.muted : theme.text}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"`
  return `<path d="${paths[key]}" ${paint}/>`
}

const actions = ["回复", "转帖", "喜欢", "收藏"] as const
export function footer(post: Post) {
  const stats = new Map(post.stats)
  const metrics = actions.flatMap((key) => {
    const value = stats.get(key)
    if (value === undefined) return []
    // Abbreviate only when the displayed count stays exact.
    const count =
      value.length >= 4 && value.endsWith("00")
        ? value.slice(0, -3) + (value.at(-3) === "0" ? "" : "." + value.at(-3)) + "k"
        : value
    return [{ key, count }]
  })
  const date = Date.parse(post.date)
  const time = Number.isFinite(date)
    ? new Date(date).toISOString().slice(0, 19).replace("T", " ") + " UTC"
    : post.date
  const info = [time, "x.com/" + (post.handle || "i") + "/status/" + post.id]
    .filter(Boolean)
    .join("  ·  ")
  const extra = (["引用", "浏览"] as const).flatMap((key) => {
    const count = stats.get(key)
    return count === undefined ? [] : [{ key, count }]
  })
  return { metrics, info, extra }
}
