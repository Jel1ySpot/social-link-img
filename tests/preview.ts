import { mkdir, writeFile } from "node:fs/promises"
import { render } from "../src/browser"
import { documentHTML } from "../src/card"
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
let page = 0
for await (const url of render(documentHTML(thread, photos), signal)) {
  const data = Buffer.from(url.split(",")[1]!, "base64")
  console.log(++page, data.length)
  await writeFile(".test/page" + page + ".jpg", data)
}
