export function tweet(id: string, text: string, parent?: string) {
  return {
    rest_id: id,
    core: {
      user_results: {
        result: {
          core: { name: parent ? "南川" : "林野笔记", screen_name: parent ? "river" : "wildnotes" },
          is_blue_verified: !parent,
        },
      },
    },
    legacy: {
      created_at: "Fri Oct 28 03:49:11 +0000 2022",
      full_text: text,
      in_reply_to_status_id_str: parent,
      in_reply_to_screen_name: parent ? "wildnotes" : undefined,
      favorite_count: 1234,
      reply_count: 8,
      retweet_count: 21,
      quote_count: 0,
      bookmark_count: 126,
    },
    views: { count: "128493" },
  }
}
export function response(...posts: unknown[]) {
  const entry = (result: unknown) => ({ itemContent: { tweet_results: { result } } })
  return {
    data: {
      threaded_conversation_with_injections_v2: {
        instructions: [
          {
            entries: [
              { content: entry(posts[0]) },
              { content: { items: posts.slice(1).map((p) => ({ item: entry(p) })) } },
            ],
          },
        ],
      },
    },
  }
}
export function example(sensitive = false) {
  const parent = tweet("10", "十二月的湖边，日落前后相隔半小时的两种颜色。")
  const media = ["a", "b"].map((key, i) => ({
    type: "photo",
    media_url_https: "https://pbs.twimg.com/media/" + key + ".png",
    ext_alt_text: i ? "暮色蓝" : "落日橙",
  }))
  const post = tweet("20", "截断文本", "10")
  const text =
    "光线从暖到冷，树影却越来越清楚。整理了几条拍摄笔记，附在下面。\n\n" +
    Array.from(
      { length: 46 },
      (_, i) =>
        `第 ${i + 1} 段　这是一段连续的长文，用来检查中英文混排、换行和分页时的可读性。The last word is visible.`,
    ).join("\n")
  return response(
    {
      __typename: "TweetWithVisibilityResults",
      tweet: {
        ...post,
        note_tweet: { note_tweet_results: { result: { text } } },
        quoted_status_result: { result: tweet("6", "记得保留天空的层次，别让暗部失去细节。") },
      },
    },
    {
      ...parent,
      legacy: { ...parent.legacy, possibly_sensitive: sensitive, extended_entities: { media } },
    },
    tweet("40", "无关评论", "20"),
  )
}
