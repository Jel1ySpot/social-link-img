export const queryId = "aUKBHJiWfuwX9tKsR-UKhg"

export function detailURL(id: string, operation = queryId, language = false) {
  if (!/^[1-9]\d{0,19}$/.test(id) || !/^[\w-]{8,64}$/.test(operation)) throw Error("无效的查询参数")
  const url = new URL(`https://x.com/i/api/graphql/${operation}/TweetDetail`)
  const variables = {
    focalTweetId: id,
    referrer: "home",
    controller_data:
      "DAACDAABDAABCgABAMAAAkoCAAEKAAKAAAAAAAEBAAoACdEaLDATTBAnCgAKAAABnNzAQpwIAAsAAAAADwAMAwAAACABAAJKAgDAAAABAQAAAACAAAAAAAAAAAAAAAAAAADgAQoADmHMNDeDe8YtCgAQYcw0N4N7xi0AAAAA",
    with_rux_injections: false,
    rankingMode: "Relevance",
    includePromotedContent: true,
    withCommunity: false,
    withQuickPromoteEligibilityTweetFields: true,
    withBirdwatchNotes: true,
    withVoice: true,
  }
  const features = {
    rweb_video_screen_enabled: false,
    profile_label_improvements_pcf_label_in_post_enabled: true,
    responsive_web_profile_redirect_enabled: false,
    rweb_tipjar_consumption_enabled: false,
    verified_phone_label_enabled: false,
    creator_subscriptions_tweet_preview_api_enabled: true,
    responsive_web_graphql_timeline_navigation_enabled: true,
    responsive_web_graphql_skip_user_profile_image_extensions_enabled: false,
    premium_content_api_read_enabled: false,
    communities_web_enable_tweet_community_results_fetch: true,
    c9s_tweet_anatomy_moderator_badge_enabled: true,
    responsive_web_grok_analyze_button_fetch_trends_enabled: false,
    responsive_web_grok_analyze_post_followups_enabled: true,
    responsive_web_jetfuel_frame: true,
    responsive_web_grok_share_attachment_enabled: true,
    responsive_web_grok_annotations_enabled: true,
    articles_preview_enabled: true,
    responsive_web_edit_tweet_api_enabled: true,
    graphql_is_translatable_rweb_tweet_is_translatable_enabled: true,
    view_counts_everywhere_api_enabled: true,
    longform_notetweets_consumption_enabled: true,
    responsive_web_twitter_article_tweet_consumption_enabled: true,
    tweet_awards_web_tipping_enabled: false,
    content_disclosure_indicator_enabled: true,
    content_disclosure_ai_generated_indicator_enabled: true,
    responsive_web_grok_show_grok_translated_post: language,
    responsive_web_grok_analysis_button_from_backend: true,
    post_ctas_fetch_enabled: false,
    freedom_of_speech_not_reach_fetch_enabled: true,
    standardized_nudges_misinfo: true,
    tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled: true,
    longform_notetweets_rich_text_read_enabled: true,
    longform_notetweets_inline_media_enabled: false,
    responsive_web_grok_image_annotation_enabled: false,
    responsive_web_grok_imagine_annotation_enabled: false,
    responsive_web_grok_community_note_auto_translation_is_enabled: false,
    responsive_web_enhance_cards_enabled: false,
  }
  const fieldToggles = {
    withArticleRichContentState: true,
    withArticlePlainText: false,
    withArticleSummaryText: false,
    withArticleVoiceOver: false,
    withGrokAnalyze: false,
    withDisallowedReplyControls: false,
  }
  // X only returns note_tweet on long posts when features is a separate parameter.
  for (const [key, value] of Object.entries({ variables, features, fieldToggles }))
    url.searchParams.set(key, JSON.stringify(value))
  return url.href
}
