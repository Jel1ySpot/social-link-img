import test from "node:test"
import assert from "node:assert/strict"
import { readAsset } from "../src/assets"
import { documentHTML } from "../src/card"
import { mask } from "../src/mask"
import { svgCard } from "../src/render"
import type { Post, Thread } from "../src/posts"

test("词库内每一条都能命中，重叠、重复、繁体、全角及带分隔符的写法全部遮盖", () => {
  const words = readAsset("politics.txt").toString("utf8").trim().split("\n")
  assert.ok(words.length > 1400)
  for (const word of words) assert.match(mask(word), /^\*+$/)
  assert.equal(mask("中共产党，六四、六四！"), "****，**、**！")
  assert.equal(mask("名字：習近平 / 习\u200b近 平"), "名字：*** / *****")
  assert.equal(mask("@Ｘｉ_JinPing88"), "@**********88")
  assert.equal(mask("Xí Jìn Píng"), "***********")
  assert.equal(mask("天安\n门事件"), "**\n***")
  const ordinary = "集合 · YouTube、维基百科、照片🌅 @river_2024 3.14159"
  assert.equal(mask(ordinary), ordinary)
})

test("HTML 与 SVG 同时处理账号、头像首字、文章、引用、上文、图片说明和链接，保留图片索引", () => {
  const url = "https://pbs.twimg.com/media/XiJinping.png"
  const post: Post = {
    id: "123896456",
    handle: "XiJinping",
    name: "习近平",
    verified: false,
    date: "",
    replyingTo: "Mao_Zedong",
    blocks: [
      { style: "title", text: "标题：天安门事件" },
      { text: "第一段，六四。\n第二段，中共。" },
      { pictures: [{ url, alt: "说明：胡锦涛" }] },
    ],
    stats: [["喜欢", "24"]],
  }
  const thread: Thread = {
    missing: "8964",
    posts: [
      { ...post, name: "上文：李克强", blocks: [{ text: "前文里的毛泽东" }] },
      {
        ...post,
        quote: { ...post, name: "引用人：習近平", blocks: [{ text: "引用原文：江泽民" }] },
      },
    ],
  }
  const before = structuredClone(thread)
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC"
  for (const loaded of [false, true]) {
    const media = new Map<string, string>()
    if (loaded) media.set(url, png)
    for (const layout of [documentHTML(thread, media), svgCard(thread, media).svg]) {
      assert.doesNotMatch(
        layout,
        /习|習|XiJinping|Mao_Zedong|中共|六四|天安门|胡锦涛|李克强|毛泽东|江泽民|8964/i,
      )
      for (const text of [
        "上文：***",
        "前文里的***",
        "标题：*****",
        "第一段，**。",
        "说明：***",
        "引用原文：***",
        "@*********",
        "x.com/*********/status/123****56",
      ])
        assert.ok(layout.includes(text), text)
      assert.equal(layout.includes(png), loaded)
      assert.equal(layout.includes("未能加载"), !loaded)
    }
  }
  assert.deepEqual(thread, before)
})
