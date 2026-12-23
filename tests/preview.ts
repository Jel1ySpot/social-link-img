import { mkdir, writeFile } from "node:fs/promises"
import { card } from "../src/render"
import { imageSize } from "image-size"
import { indexPosts, conversation } from "../src/posts"
import { example } from "./fixture"

const signal = AbortSignal.timeout(20000)
const thread = await conversation("20", async () => indexPosts(example()), 12, signal)
const photos = new Map(
  ["a", "b"].map((key, i) => [
    "https://pbs.twimg.com/media/" + key + ".png",
    "data:image/png;base64," +
      [
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYPgPAAEDAQAIicLsAAAAAElFTkSuQmCC",
      ][i],
  ]),
)
await mkdir(".test", { recursive: true })
const url = await card(thread, photos, signal)
const data = Buffer.from(url.split(",")[1]!, "base64")
console.log(imageSize(data), data.length)
await writeFile(".test/long-card" + (url.startsWith("data:image/png") ? ".png" : ".jpg"), data)
