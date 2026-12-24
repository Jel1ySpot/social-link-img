// \0rolldown/runtime.js
var e = (e, t) => () => (t || (e((t = { exports: {} }).exports, t, t.exports), e = null), t.exports), t = 8388608, n = (e) => e.type === "image" || e.type === "audio" || e.type === "video" || e.type === "file";
function r(e) {
	switch (e.type) {
		case "custom": return "[" + (e.name || e.kind) + (e.data.title ? " · " + e.data.title.slice(0, 60) : "") + "]";
		case "text": return e.text;
		case "at": return "@" + (e.id === "all" ? "全体成员" : e.name || e.id);
		case "face": return "[" + (e.name || "表情 " + e.id) + "]";
		case "file": return "[文件" + (e.name ? " " + e.name : "") + "]";
		case "audio": return "[语音]";
		case "image": return "[图片]";
		case "video": return "[视频]";
	}
}
function i(e, t, n = !1) {
	if (e !== void 0 || n) {
		if (typeof e != "string" || !e || e.length > t || /[\0-\x1f\x7f]/.test(e)) throw Error("消息段属性无效");
		return e;
	}
}
function a(e, t) {
	if (typeof e != "string") throw Error("缺少媒体数据");
	if (e.startsWith("https://") && e.length <= 8192) {
		let t = new URL(e);
		if (!t.username && !t.password && t.hostname) return t.href;
	}
	if (e.startsWith("data:") && e.length <= 0xaaab2c) {
		let n = e.indexOf(","), r = e.slice(5, n).match(/^([a-z]+\/[a-z0-9.+_-]+);base64$/i)?.[1]?.toLowerCase(), i = e.slice(n + 1);
		if (r && (t === "file" || r.startsWith(t + "/")) && r !== "image/svg+xml" && i.length % 4 == 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(i)) return e;
	}
	throw Error("媒体必须使用 HTTPS 或有效的 Base64 Data URL");
}
function o(e) {
	if (!e || typeof e != "object" || Array.isArray(e) || Object.keys(e).length > 32) throw Error("消息段属性无效");
	let t = {};
	for (let [n, r] of Object.entries(e)) {
		if (!/^[a-z][\w.-]{0,63}$/i.test(n) || Object.hasOwn(Object.prototype, n) || typeof r != "string" || r.includes("\0")) throw Error("消息段属性无效");
		t[n] = r;
	}
	return t;
}
function s(e) {
	if (!Array.isArray(e) || !e.length || e.length > 128) throw Error("消息需要 1 至 128 个消息段");
	let t = 0, r = 0, s = 0;
	return e.map((e) => {
		if (!e || typeof e != "object") throw Error("消息段无效");
		let c = e.type;
		if (c === "text") {
			if (typeof e.text != "string" || !e.text || e.text.length > 16e3 || e.text.includes("\0")) throw Error("文本段无效");
			return {
				type: c,
				text: e.text
			};
		}
		let l = i(e.name, 255), u = (e) => {
			let t = o(e);
			if ((r += JSON.stringify(t).length) > 65536) throw Error("扩展消息段数据过大");
			return t;
		};
		if (c === "custom") {
			let t = i(e.kind, 100, !0);
			if (!/^[a-z][\w-]*:[\w.-]+$/i.test(t)) throw Error("扩展消息段需要命名空间");
			return {
				type: c,
				kind: t,
				name: l,
				data: u(e.data),
				expandable: e.expandable === !0
			};
		}
		if (c === "at" || c === "face") {
			let t = i(e.id, 128, !0);
			if (!t.trim()) throw Error("无效的消息段 ID");
			return c === "at" ? {
				type: c,
				id: t,
				name: l
			} : {
				type: c,
				id: t,
				name: l,
				emoji: i(e.emoji, 32)
			};
		}
		if (!n(e)) throw Error("未知的消息段类型");
		let d = i(e.ref, 2048), f = e.src === void 0 ? void 0 : a(e.src, e.type);
		if (!f && !d) throw Error("缺少媒体来源");
		let p = e.size;
		if (f?.startsWith("data:") && (p = (f.length - f.indexOf(",") - 1) * 3 / 4 - (f.endsWith("==") ? 2 : +!!f.endsWith("=")), t += p), p !== void 0 && (!Number.isSafeInteger(p) || p < 0)) throw Error("无效的文件大小");
		if (++s > 12 || t > 8388608) throw Error("每条消息最多 12 个附件，内嵌数据合计不超过 8 MiB");
		return {
			type: e.type,
			src: f,
			ref: d,
			name: l,
			size: p,
			options: e.options ? u(e.options) : void 0
		};
	});
}
var c = {
	custom: (e, t = {}, n) => ({
		type: "custom",
		kind: e,
		data: t,
		name: n
	}),
	text: (e) => ({
		type: "text",
		text: e
	}),
	at: (e, t) => ({
		type: "at",
		id: e,
		name: t
	}),
	face: (e, t, n) => ({
		type: "face",
		id: e,
		name: t,
		emoji: n
	}),
	image: (e, t) => ({
		type: "image",
		src: e,
		name: t
	}),
	audio: (e, t) => ({
		type: "audio",
		src: e,
		name: t
	}),
	video: (e, t) => ({
		type: "video",
		src: e,
		name: t
	}),
	file: (e, t) => ({
		type: "file",
		src: e,
		name: t
	}),
	message: function(e) {
		let t = s(e), n = t.map(r).join("");
		if (!n.trim() || n.length > 16e3) throw Error("消息为空或过长");
		return {
			segments: t,
			text: n
		};
	}
}, l = (e) => Array.isArray(e) ? e.filter((e) => e && typeof e == "object") : [], u = (e) => typeof e == "string" ? e : "", d = (e) => /^[1-9]\d{0,19}$/.test(u(e)) ? u(e) : void 0, f = (e) => e.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
function p(e) {
	let t = [];
	e.title && t.push({
		style: "title",
		text: u(e.title)
	});
	let n = e.content_state, r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Set();
	function a(e) {
		let t = e?.media_info, n = u(t?.original_img_url || t?.preview_image?.original_img_url);
		if (n) return { url: n };
	}
	let o = a(e.cover_media);
	o && (t.push({ pictures: [o] }), i.add(o.url));
	for (let t of l(e.media_entities)) {
		let e = a(t);
		e && r.set(String(t.media_id ?? t.id), e);
	}
	let s = new Map(l(n?.entityMap).map((e) => [String(e.key), e.value])), c = 0;
	for (let e of l(n?.blocks)) {
		let n = u(e.text), a = [];
		for (let t of l(e.entityRanges).reverse()) {
			let e = s.get(String(t.key))?.data;
			if (e) {
				for (let t of l(e.mediaItems)) {
					let e = r.get(String(t.mediaId));
					e && (a.push(e), i.add(e.url));
				}
				if (e.url) {
					let r = t.offset + t.length;
					n.slice(t.offset, r) !== e.url && (n = n.slice(0, r) + " (" + u(e.url) + ")" + n.slice(r));
				}
				d(e.tweetId) && (n += " https://x.com/i/status/" + e.tweetId), e.markdown && (n += u(e.markdown));
			}
		}
		let o = u(e.type);
		o === "ordered-list-item" ? n = ++c + ". " + n : c = 0, o === "unordered-list-item" && (n = "• " + n), (n.trim() || !a.length) && t.push({
			text: n,
			style: o.startsWith("header") ? "heading" : o === "blockquote" ? "aside" : o === "code-block" ? "code" : void 0
		}), a.length && t.push({ pictures: a });
	}
	if (!n?.blocks?.length) {
		let n = u(e.plain_text || e.preview_text);
		n && t.push({ text: n }), e.plain_text || t.push({
			text: "文章正文未返回，请打开原帖阅读全文",
			style: "aside"
		});
	}
	for (let e of r.values()) i.has(e.url) || t.push({ pictures: [e] });
	return t;
}
function m(e) {
	let t = new Map(l(e?.legacy?.binding_values).map((e) => [e.key, e.value])), n = (e) => u(t.get(e)?.string_value), r = [], i = u(t.get("thumbnail_image_large")?.image_value?.url || t.get("photo_image_full_size_large")?.image_value?.url);
	i && r.push({ pictures: [{ url: i }] });
	let a = [
		n("title"),
		n("description"),
		n("vanity_url")
	];
	for (let e = 1; e <= 4; e++) {
		let t = n(`choice${e}_label`), r = n(`choice${e}_count`);
		t && a.push(t + (r ? " · " + r + " 票" : ""));
	}
	return n("end_datetime_utc") && a.push("截止 " + n("end_datetime_utc")), a.some(Boolean) && r.push({
		text: a.filter(Boolean).join("\n"),
		style: "aside"
	}), r;
}
function h(e, t = 0) {
	let n = e?.tweet ?? e, r = n?.legacy, i = n?.core?.user_results?.result, a = d(n?.rest_id ?? r?.id_str);
	if (!n || !r || !a || !i || i.privacy?.protected || i.legacy?.protected || i.__typename === "UserUnavailable") return;
	let o = n.note_tweet?.note_tweet_results?.result, s = n.article?.article_results?.result, c = o?.entity_set ?? r.entities, g = u(o?.text || r.full_text), _ = l(r.extended_entities?.media), v = _.length ? _ : l(r.entities?.media), y = [];
	for (let e of v) {
		let t = u(e.media_url_https);
		t && (y.push({
			url: t,
			label: e.type === "video" ? "视频" : e.type === "animated_gif" ? "GIF" : void 0
		}), e.url && (g = g.replaceAll(u(e.url), "")));
	}
	for (let e of l(c?.urls)) e.url && e.expanded_url && (g = g.replaceAll(u(e.url), () => u(e.expanded_url)));
	let b = [], x = r.possibly_sensitive === !0, S = [
		u(n.community_results?.result?.name),
		u(r.place?.full_name),
		n.edit_control?.edit_tweet_ids?.length > 1 ? "已编辑" : "",
		x ? "可能包含敏感内容" : ""
	].filter(Boolean);
	S.length && b.push({
		text: S.join(" · "),
		style: "aside"
	}), g.trim() && b.push({ text: f(g.trimEnd()) }), y.length && b.push({ pictures: y }), s && b.push(...p(s)), b.push(...m(n.card));
	let C = t < 3 ? h(n.quoted_status_result?.result, t + 1) : void 0;
	if (r.is_quote_status && !C) {
		let e = d(r.quoted_status_id_str), t = u(r.quoted_status_permalink?.expanded) || (e ? "https://x.com/i/status/" + e : "");
		t && !g.includes(t) && b.push({
			text: t,
			style: "aside"
		});
	}
	let w = u(n.birdwatch_pivot?.subtitle?.text);
	w && b.push({
		style: "aside",
		text: "社区附注 · " + w
	});
	let T = {
		回复: r.reply_count,
		转帖: r.retweet_count,
		引用: r.quote_count,
		喜欢: r.favorite_count,
		收藏: r.bookmark_count,
		浏览: n.views?.count
	}, E = [];
	for (let [e, t] of Object.entries(T)) /^\d+$/.test(String(t)) && E.push([e, String(t)]);
	return {
		id: a,
		sensitive: x,
		parent: d(r.in_reply_to_status_id_str),
		replyingTo: u(r.in_reply_to_screen_name),
		name: u(i.core?.name || i.legacy?.name),
		handle: u(i.core?.screen_name || i.legacy?.screen_name),
		avatar: u(i.avatar?.image_url || i.legacy?.profile_image_url_https),
		verified: !!(i.is_blue_verified || i.verification?.verified || i.legacy?.verified),
		date: u(r.created_at),
		blocks: b,
		quote: C,
		stats: E
	};
}
function g(e) {
	let t = /* @__PURE__ */ new Map(), n = e.data, r = n?.threaded_conversation_with_injections_v2 ?? n?.threaded_conversation_with_injections;
	function i(e, n) {
		if (e?.promotedMetadata) return;
		let r = h(e?.tweet_results?.result);
		r && (n === "tweet-" + r.id || !t.has(r.id)) && t.set(r.id, r);
	}
	for (let e of l(r?.instructions)) {
		for (let t of [...l(e.entries), e.entry]) {
			let n = t?.content;
			i(n?.itemContent, e.type === "TimelineAddEntries" ? t?.entryId : void 0);
			for (let e of l(n?.items)) i(e.item?.itemContent);
		}
		for (let t of l(e.moduleItems)) i(t.item?.itemContent);
	}
	return t;
}
async function _(e, t, n, r) {
	r.throwIfAborted();
	let i = await t(e), a = [], o = e, s = /* @__PURE__ */ new Set();
	for (; o && !s.has(o) && a.length < n;) {
		if (r.throwIfAborted(), s.add(o), !i.has(o) && o !== e) try {
			for (let [e, n] of await t(o)) i.has(e) || i.set(e, n);
		} catch {
			r.throwIfAborted();
			break;
		}
		let n = i.get(o);
		if (!n) break;
		a.unshift(n), o = n.parent;
	}
	return {
		posts: a,
		missing: o
	};
}
// src/media.ts
var v = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36", y = {
	"user-agent": v,
	referer: "https://www.bilibili.com/"
}, b = class extends Error {};
async function x(e, t) {
	let n = e.body?.getReader();
	if (!n) throw Error("无响应体");
	let r = [], i = 0;
	try {
		if (Number(e.headers.get("content-length")) > t) throw Error("响应过大");
		for (;;) {
			let { value: e, done: a } = await n.read();
			if (a) return Buffer.concat(r, i);
			if ((i += e.byteLength) > t) throw Error("响应过大");
			r.push(e);
		}
	} finally {
		await n.cancel().catch(() => {});
	}
}
function S(e) {
	if (e.pathname.startsWith("/profile_images/")) {
		let t = e.href;
		return e.pathname = e.pathname.replace(/_(normal|mini|bigger|48x48|73x73|96x96|200x200)(?=\.[a-z0-9]+$|$)/i, "_400x400"), e.href === t ? [t] : [e.href, t];
	}
	return (e.pathname.startsWith("/media/") || e.pathname.startsWith("/article_images/")) && (e.pathname = e.pathname.replace(/:(?:orig|large|medium|small|thumb)$/i, ""), e.searchParams.set("name", "large")), [e.href];
}
function C(e) {
	let t = /* @__PURE__ */ new Set();
	function n(e) {
		for (let n of e.blocks) if ("pictures" in n) for (let e of n.pictures) t.add(e.url);
		e.quote && n(e.quote), e.avatar && t.add(e.avatar);
	}
	return e.posts.forEach(n), t;
}
async function w(e, t, n) {
	let r = C(t), i = t.posts[0]?.video, a = /* @__PURE__ */ new Map(), o = r.values(), s = 1048576, c = 32 * s;
	if (await Promise.all(Array.from({ length: 4 }, async function() {
		for (let t of o) {
			if (n.throwIfAborted(), c <= 0) break;
			if (!URL.canParse(t)) continue;
			let r = new URL(t);
			if (!(r.username || r.password) && !(i ? !/^https:\/\/i\d+\.hdslb\.com$/.test(r.origin) : r.origin !== "https://pbs.twimg.com")) for (let o of i ? [r.href] : S(r)) try {
				let r = await e(o, {
					redirect: "error",
					...i ? { headers: y } : {},
					signal: AbortSignal.any([n, AbortSignal.timeout(12e3)])
				}), l = r.headers.get("content-type")?.split(";")[0]?.toLowerCase();
				if (!r.ok || !l || !/^image\/(jpeg|png|gif)$/.test(l)) {
					await r.body?.cancel();
					continue;
				}
				let u = await x(r, Math.min(8 * s, c));
				if (!u.length || u.length > c) continue;
				c -= u.length, a.set(t, `data:${l};base64,${u.toString("base64")}`);
				break;
			} catch {
				n.throwIfAborted();
			}
		}
	})), n.throwIfAborted(), a.size !== r.size) throw new b("图片加载失败，未生成卡片。");
	return a;
}
// src/query.ts
var T = "aUKBHJiWfuwX9tKsR-UKhg";
function E(e, t = T) {
	if (!/^[1-9]\d{0,19}$/.test(e) || !/^[\w-]{8,64}$/.test(t)) throw Error("无效的查询参数");
	let n = new URL(`https://x.com/i/api/graphql/${t}/TweetDetail`), r = {
		focalTweetId: e,
		referrer: "home",
		controller_data: "DAACDAABDAABCgABAMAAAkoCAAEKAAKAAAAAAAEBAAoACdEaLDATTBAnCgAKAAABnNzAQpwIAAsAAAAADwAMAwAAACABAAJKAgDAAAABAQAAAACAAAAAAAAAAAAAAAAAAADgAQoADmHMNDeDe8YtCgAQYcw0N4N7xi0AAAAA",
		with_rux_injections: !1,
		rankingMode: "Relevance",
		includePromotedContent: !0,
		withCommunity: !1,
		withQuickPromoteEligibilityTweetFields: !0,
		withBirdwatchNotes: !0,
		withVoice: !0
	};
	for (let [e, t] of Object.entries({
		variables: r,
		features: {
			rweb_video_screen_enabled: !1,
			profile_label_improvements_pcf_label_in_post_enabled: !0,
			responsive_web_profile_redirect_enabled: !1,
			rweb_tipjar_consumption_enabled: !1,
			verified_phone_label_enabled: !1,
			creator_subscriptions_tweet_preview_api_enabled: !0,
			responsive_web_graphql_timeline_navigation_enabled: !0,
			responsive_web_graphql_skip_user_profile_image_extensions_enabled: !1,
			premium_content_api_read_enabled: !1,
			communities_web_enable_tweet_community_results_fetch: !0,
			c9s_tweet_anatomy_moderator_badge_enabled: !0,
			responsive_web_grok_analyze_button_fetch_trends_enabled: !1,
			responsive_web_grok_analyze_post_followups_enabled: !0,
			responsive_web_jetfuel_frame: !0,
			responsive_web_grok_share_attachment_enabled: !0,
			responsive_web_grok_annotations_enabled: !0,
			articles_preview_enabled: !0,
			responsive_web_edit_tweet_api_enabled: !0,
			graphql_is_translatable_rweb_tweet_is_translatable_enabled: !0,
			view_counts_everywhere_api_enabled: !0,
			longform_notetweets_consumption_enabled: !0,
			responsive_web_twitter_article_tweet_consumption_enabled: !0,
			tweet_awards_web_tipping_enabled: !1,
			content_disclosure_indicator_enabled: !0,
			content_disclosure_ai_generated_indicator_enabled: !0,
			responsive_web_grok_show_grok_translated_post: !1,
			responsive_web_grok_analysis_button_from_backend: !0,
			post_ctas_fetch_enabled: !1,
			freedom_of_speech_not_reach_fetch_enabled: !0,
			standardized_nudges_misinfo: !0,
			tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled: !0,
			longform_notetweets_rich_text_read_enabled: !0,
			longform_notetweets_inline_media_enabled: !1,
			responsive_web_grok_image_annotation_enabled: !1,
			responsive_web_grok_imagine_annotation_enabled: !1,
			responsive_web_grok_community_note_auto_translation_is_enabled: !1,
			responsive_web_enhance_cards_enabled: !1
		},
		fieldToggles: {
			withArticleRichContentState: !0,
			withArticlePlainText: !1,
			withArticleSummaryText: !1,
			withArticleVoiceOver: !1,
			withGrokAnalyze: !1,
			withDisallowedReplyControls: !1
		}
	})) n.searchParams.set(e, JSON.stringify(t));
	return n.href;
}
// src/x.ts
function ee(e) {
	let t = String(e.cookie ?? "").trim().replace(/^cookie:\s*/i, ""), n = String(e.auth ?? "").trim().replace(/^authorization:\s*/i, "").replace(/^bearer\s+/i, ""), r = String(e.xcsrf ?? "").trim().replace(/^x-csrf-token:\s*/i, "") || t.match(/(?:^|;\s*)ct0=([^;\s]+)/)?.[1];
	if (!/(?:^|;\s*)auth_token=[^;\s]+/.test(t) || /[^\x20-\x7e]/.test(t)) throw new b("请检查 X 会话 Cookie，需包含 auth_token。");
	if (!/^[\x21-\x7e]+$/.test(n)) throw new b("请检查 Authorization。");
	if (!r || !/^[\x21-\x7e]+$/.test(r)) throw new b("请填写 X-CSRF-Token 或在 Cookie 中提供 ct0。");
	return {
		cookie: t,
		authorization: "Bearer " + n,
		"x-csrf-token": r,
		"x-twitter-active-user": "yes",
		"x-twitter-auth-type": "OAuth2Session",
		"x-twitter-client-language": "zh-cn"
	};
}
var D = /(?<![\w./@%?=&-])(?:https?:\/\/)?(?:(?:www|mobile)\.)?x\.com\/(?:[a-z0-9_]{1,15}\/status(?:es)?|i\/web\/status)\/([1-9]\d{0,19})(?![\w-])(?:\/(?:photo|video)\/\d+)?\/?(?:[?#][a-z0-9_~%&=+.:/?#-]*)?/gi;
async function te(e, t, n, r, i) {
	let a = ee(t), o = await e(E(n, String(t.queryId || "").trim() || void 0), {
		method: "GET",
		redirect: "error",
		signal: AbortSignal.any([r, AbortSignal.timeout(18e3)]),
		headers: {
			...a,
			"user-agent": v,
			accept: "*/*",
			"accept-language": "zh-CN,zh;q=0.9,zh-TW;q=0.8",
			"cache-control": "no-cache",
			"content-type": "application/json",
			pragma: "no-cache",
			priority: "u=1, i",
			referer: function(e, t) {
				let n = t?.matchAll(D).next().value;
				return !n || n[0] !== t || n[1] !== e ? "https://x.com/i/status/" + e : /^https?:\/\//i.test(t) ? t : "https://" + t;
			}(n, i)
		}
	});
	if (!o.ok) throw await o.body?.cancel(), o.status === 401 || o.status === 403 ? new b("X 会话不可用，请检查 Cookie、Authorization、X-CSRF-Token 或访问权限。") : o.status === 429 ? new b("X 请求过于频繁，请稍后再试。") : o.status === 404 ? new b("X TweetDetail 返回 HTTP 404。请核对帖子链接、查询 ID 和会话。") : new b("X 请求失败，HTTP " + o.status);
	let s = g(JSON.parse((await x(o, 0xc00000)).toString("utf8")));
	if (!s.has(n)) throw new b("X 未返回可分享的帖子，请检查链接、会话或可见范围。");
	return s;
}
// src/bili.ts
var O = /^BV[a-zA-Z0-9]{10}$/i, k = /^av[1-9]\d{0,18}$/i, A = /^(?:b23\.tv|bili(?:22|23|33|2233)\.cn)$/, j = /^(?:(?:www|m)\.)?bilibili\.com$/, M = /(?<![\w./@%?=&-])(?:(?:https?:\/\/)?(?:(?:(?:www|m)\.)?bilibili\.com\/video\/(?:BV[a-z0-9]{10}|av[1-9]\d{0,18})|(?:b23\.tv|bili(?:22|23|33|2233)\.cn)\/[a-z0-9]{1,64})\/?(?:[?#][a-z0-9_~%&=+.:/?#-]*)?|BV[a-z0-9]{10}|av[1-9]\d{0,18})(?![\w/@-])/gi;
function N(e) {
	if (O.test(e)) return "BV" + e.slice(2);
	if (k.test(e)) return "av" + e.slice(2);
}
function P(e) {
	let t = e.get("p") ?? "";
	return /^[1-9]\d{0,4}$/.test(t) ? Number(t) : 1;
}
function F(e) {
	if (!["http:", "https:"].includes(e.protocol) || e.username || e.password || e.port) return;
	let t = P(e.searchParams);
	if (A.test(e.hostname)) {
		let n = /^\/([a-zA-Z0-9]{1,64})\/?$/.exec(e.pathname)?.[1];
		if (n) return {
			id: N(n) ?? e.hostname + "/" + n,
			page: t
		};
	} else if (j.test(e.hostname)) {
		let n = /^\/video\/([^/]+)\/?$/i.exec(e.pathname)?.[1], r = n && N(n);
		if (r) return {
			id: r,
			page: t
		};
	}
}
function* I(e) {
	for (let t of e.matchAll(M)) {
		let e = t[0], n = N(e), r = n ? {
			id: n,
			page: 1
		} : F(new URL(/^https?:/i.test(e) ? e : "https://" + e));
		r && (yield {
			...r,
			index: t.index
		});
	}
}
function L(e) {
	let t = e.trim();
	for (let e = 0; e < 3; e++) {
		let e = t;
		if (t = t.replace(/\\\//g, "/").replace(/&amp;/gi, "&").replace(/&quot;|&#34;/gi, "\"").replace(/&#x2f;|&#47;/gi, "/"), /^https?%|^%7b|^%22|^pages%|^%25/i.test(t)) try {
			t = decodeURIComponent(t);
		} catch {
			break;
		}
		if (t === e) break;
	}
	return t;
}
function R(e, t) {
	if (![
		"onebot:json",
		"onebot:xml",
		"onebot:share"
	].includes(e)) return;
	let n = t.data ?? "";
	if (n.length > 262144) return;
	let r = [];
	function i(e) {
		let t = L(e).replace(/^\/\//, "https://"), n = /^\/?pages\/video\/video(?:\.html)?\?([^#]+)/i.exec(t);
		if (n) {
			let e = new URLSearchParams(n[1]), t = N(e.get("bvid") || "av" + (e.get("avid") || e.get("aid")));
			t && r.push({
				id: t,
				page: P(e)
			});
		} else for (let { id: e, page: n } of I(t)) r.push({
			id: e,
			page: n
		});
	}
	function a(e, t) {
		if (!(!e || t > 8)) {
			if (typeof e == "string") {
				let n = e.trim();
				if (!/^(?:[{"\[]|%7b|%22|%25|&quot;)/i.test(n)) return;
				try {
					a(JSON.parse(n), t + 1);
				} catch {
					let e = L(n);
					e !== n && a(e, t + 1);
				}
			} else if (typeof e == "object") for (let [n, r] of Object.entries(e)) typeof r == "string" && /^(?:qqdocurl|jumpurl|url|bvid|pagepath|path|href)$/i.test(n) ? i(r) : a(r, t + 1);
		}
	}
	if (e === "onebot:xml") for (let e of L(n).matchAll(/\b(?:url|jumpurl|qqdocurl|href)\s*=\s*(["'])(.*?)\1/gi)) i(e[2]);
	else a(t, 0);
	return r.find((e) => e.page > 1 && N(e.id)) ?? r.find((e) => N(e.id)) ?? r[0];
}
async function z(e, t, n) {
	let r = t;
	for (let t = 0; t < 3 && !N(r.id); t++) {
		n.throwIfAborted();
		let t = new URL("https://" + r.id);
		if (!A.test(t.hostname) || F(t)?.id !== r.id) break;
		let i = await e(t.href, {
			headers: y,
			signal: AbortSignal.any([n, AbortSignal.timeout(8e3)]),
			redirect: "manual"
		});
		await i.body?.cancel();
		let a = i.headers.get("location");
		if (![
			301,
			302,
			303,
			307,
			308
		].includes(i.status) || !a || !URL.canParse(a, t)) break;
		let o = F(new URL(a, t));
		if (!o || o.id === r.id) break;
		r = {
			id: o.id,
			page: r.page > 1 ? r.page : o.page
		};
	}
	if (!N(r.id)) throw new b("短链接未指向可预览的 B 站视频。");
	return r;
}
function B(e) {
	if (!Number.isSafeInteger(e) || e < 1) return "";
	let t = [Math.floor(e / 60) % 60, e % 60].map((e) => String(e).padStart(2, "0"));
	return e >= 3600 && t.unshift(String(Math.floor(e / 3600))), t.join(":");
}
function ne(e) {
	if (typeof e == "string") return e.replace(/^http:\/\//i, "https://").replace(/^\/\//, "https://");
}
async function re(e, { id: t, page: n }, r) {
	let i = O.test(t) ? "bvid=" + t : k.test(t) ? "aid=" + t.slice(2) : null;
	if (!i) throw new b("无效的视频号。");
	let a = await e("https://api.bilibili.com/x/web-interface/view?" + i, {
		headers: y,
		redirect: "error",
		signal: AbortSignal.any([r, AbortSignal.timeout(15e3)])
	});
	if (!a.ok) throw await a.body?.cancel(), new b("视频详情请求失败，HTTP " + a.status);
	let { code: o, data: s } = JSON.parse((await x(a, 2097152)).toString("utf8"));
	if (o !== 0 || typeof s?.bvid != "string" || !O.test(s.bvid) || (O.test(t) ? s.bvid !== t : String(s.aid) !== t.slice(2)) || typeof s.title != "string" || !s.title.trim()) throw new b("视频不可用或 B 站未返回公开详情。");
	let c = Array.isArray(s.pages) ? s.pages : [], l = c[n - 1];
	if (n > 1 && !l) throw new b("视频分 P 不存在。");
	let u = ne(s.pic);
	if (!u) throw new b("未找到视频封面。");
	let d = [{
		text: s.title,
		style: "title"
	}];
	c.length > 1 && d.push({
		text: "P" + n + " / " + c.length + (l?.part && l.part !== s.title ? "  ·  " + l.part : ""),
		style: "aside"
	}), d.push({ pictures: [{ url: u }] }), typeof s.desc == "string" && s.desc.trim() && s.desc.trim() !== "-" && d.push({ text: s.desc.trim() });
	let f = [];
	for (let [e, t] of Object.entries({
		view: "播放",
		danmaku: "弹幕",
		reply: "回复",
		like: "喜欢",
		coin: "投币",
		favorite: "收藏",
		share: "转帖"
	})) {
		let n = s.stat?.[e];
		/^\d+$/.test(String(n)) && f.push([t, String(n)]);
	}
	let p = /* @__PURE__ */ new Date(s.pubdate * 1e3);
	return {
		id: s.bvid,
		video: {
			page: n,
			duration: B(l?.duration ?? s.duration)
		},
		name: typeof s.owner?.name == "string" && s.owner.name || "哔哩哔哩",
		handle: String(s.owner?.mid ?? ""),
		avatar: ne(s.owner?.face),
		verified: !1,
		date: s.pubdate > 0 && Number.isFinite(p.getTime()) ? p.toISOString() : "",
		blocks: d,
		stats: f
	};
}
// src/shares.ts
function ie(e) {
	let t = /* @__PURE__ */ new Map();
	function n(e) {
		let n = e.platform === "x" ? e.id : e.id + (e.page > 1 ? "?p=" + e.page : "");
		t.has(n) || t.set(n, e);
	}
	let r = "";
	function i() {
		let e = [];
		for (let t of r.matchAll(D)) e.push({
			index: t.index,
			share: {
				platform: "x",
				id: t[1],
				link: t[0].replace(/[.:?]+$/, "")
			}
		});
		for (let { id: t, page: n, index: i } of I(r)) e.push({
			index: i,
			share: {
				platform: "bili",
				id: t,
				page: n
			}
		});
		for (let { share: t } of e.sort((e, t) => e.index - t.index)) n(t);
		r = "";
	}
	e.segments || (r = e.text);
	for (let t of e.segments ?? []) if (t.type === "text") r += t.text;
	else if (i(), t.type === "custom") {
		let e = R(t.kind, t.data);
		e && n({
			platform: "bili",
			...e
		});
	}
	return i(), t;
}
// src/bindings.ts
function V() {
	return (function(e) {
		Object.defineProperty(e, Symbol.toStringTag, { value: "Module" });
		var t = {
			twemoji: {
				base: "https://cdn.jsdelivr.net/gh/jdecked/twemoji@17.0.2/assets/svg/",
				file: (e) => `${e.toLowerCase()}.svg`
			},
			openmoji: {
				base: "https://cdn.jsdelivr.net/npm/@svgmoji/openmoji@2.0.0/svg/",
				file: (e) => `${e.toUpperCase()}.svg`
			},
			blobmoji: {
				base: "https://cdn.jsdelivr.net/npm/@svgmoji/blob@2.0.0/svg/",
				file: (e) => `${e.toUpperCase()}.svg`
			},
			noto: {
				base: "https://cdn.jsdelivr.net/gh/googlefonts/noto-emoji@v2.051/svg/",
				file: (e) => `emoji_u${e.toLowerCase().replaceAll("-", "_")}.svg`
			},
			fluent: {
				base: "https://cdn.jsdelivr.net/gh/shuding/fluentui-emoji-unicode@7a40f1a2d064d76e436813edc0f09b6c8cde5da8/assets/",
				file: (e) => `${e.toLowerCase()}_color.svg`
			},
			fluentFlat: {
				base: "https://cdn.jsdelivr.net/gh/shuding/fluentui-emoji-unicode@7a40f1a2d064d76e436813edc0f09b6c8cde5da8/assets/",
				file: (e) => `${e.toLowerCase()}_flat.svg`
			}
		};
		function n(e) {
			return URL.canParse(e) && new URL(e).href === e && Object.values(t).some(({ base: t }) => e.startsWith(t));
		}
		new Intl.Segmenter("en", { granularity: "grapheme" });
		var r = class {
			signal;
			constructor(e, t) {
				let n = e.timeout ?? 3e4, r = [
					e.signal,
					t,
					n <= 0 ? void 0 : AbortSignal.timeout(n)
				].filter((e) => e != null);
				this.signal = r.length ? AbortSignal.any(r) : void 0;
			}
			waitFor(e) {
				let t = this.signal;
				return t ? new Promise((n, r) => {
					let i = () => {
						t.removeEventListener("abort", i), r(t.reason);
					};
					t.addEventListener("abort", i, { once: !0 }), e.then((e) => {
						t.removeEventListener("abort", i), n(e);
					}, (e) => {
						t.removeEventListener("abort", i), r(e);
					}), t.aborted && i();
				}) : e;
			}
		}, i = /* @__PURE__ */ new Set([
			301,
			302,
			303,
			307,
			308
		]), a = /* @__PURE__ */ new Set([
			408,
			429,
			500,
			502,
			503,
			504
		]), o = 33554432;
		async function s(e, t = {}) {
			return (await c(e, t)).response;
		}
		async function c(e, t) {
			return new l(e, t).send();
		}
		var l = class e {
			url;
			allowUrl;
			fetchImpl;
			init;
			constructor(e, t) {
				if (t.allowUrl && !t.allowUrl(e)) throw Error(`URL blocked by allowUrl policy: ${e}`);
				this.url = e, this.allowUrl = t.allowUrl, this.fetchImpl = t.fetch ?? globalThis.fetch, this.init = {
					...t.init,
					signal: new r(t, t.init?.signal).signal
				};
			}
			async send() {
				let e = this.allowUrl ? await this.followRedirects(this.allowUrl) : await this.attempt(this.url, this.init).then((e) => ({
					response: e,
					url: e.url || this.url
				}));
				if (!e.response.ok) {
					let { status: t, statusText: n } = e.response;
					throw Error(`HTTP ${t} ${n} fetching ${this.url}`);
				}
				return e;
			}
			async attempt(e, t) {
				let n = t.method?.toUpperCase() ?? "GET", r = n === "GET" || n === "HEAD";
				for (let n = 0;; n++) {
					t.signal?.throwIfAborted();
					let i = 100 * 2 ** n;
					try {
						let o = await this.fetchImpl.call(void 0, e, t);
						if (t.signal?.throwIfAborted(), !r || n === 2 || !a.has(o.status)) return o;
						let s = o.headers.get("retry-after");
						if (s !== null) {
							let e = Number(s), t = Number.isFinite(e) ? e * 1e3 : Date.parse(s) - Date.now();
							Number.isFinite(t) && (i = Math.max(i, t));
						}
						if (i > 1e3) return o;
						o.body?.cancel().catch(() => {});
					} catch (e) {
						if (t.signal?.throwIfAborted(), !r || n === 2 || !(e instanceof Error) || e.name !== "TypeError" && e.name !== "TimeoutError") throw e;
					}
					await this.wait(i);
				}
			}
			wait(e) {
				let t = this.init.signal;
				return t?.throwIfAborted(), new Promise((n, r) => {
					let i = setTimeout(() => {
						t?.removeEventListener("abort", a), n();
					}, e);
					function a() {
						clearTimeout(i), r(t?.reason);
					}
					t?.addEventListener("abort", a, { once: !0 });
				});
			}
			async followRedirects(t) {
				let n = this.url, r = {
					...this.init,
					headers: new Headers(this.init.headers),
					redirect: "manual"
				};
				for (let a = 0; a < 5; a++) {
					let a = await this.attempt(n, r), o = a.headers.get("location");
					if (!i.has(a.status) || o === null) return {
						response: a,
						url: n
					};
					await a.body?.cancel().catch(() => {});
					let s = new URL(o, n);
					if (!t(s.href)) throw Error(`URL blocked by allowUrl policy: ${s.href}`);
					if (s.protocol !== "https:" && s.protocol !== "http:" || s.username || s.password) throw Error(`Invalid redirect URL: ${s.href}`);
					r = e.redirectInit(r, a.status, n, s), n = s.href;
				}
				throw Error(`Too many redirects fetching ${this.url}`);
			}
			static redirectInit(e, t, n, r) {
				if (t !== 303 && e.body instanceof ReadableStream) throw Error("Cannot replay a streamed request body after a redirect");
				let i = new Headers(e.headers), a = e.method?.toUpperCase() ?? "GET", o = (t === 301 || t === 302) && a === "POST" || t === 303 && a !== "GET" && a !== "HEAD";
				if (o) for (let e of [
					"content-encoding",
					"content-language",
					"content-location",
					"content-type",
					"content-length"
				]) i.delete(e);
				if (new URL(n).origin !== r.origin) for (let e of [
					"authorization",
					"proxy-authorization",
					"cookie",
					"cookie2"
				]) i.delete(e);
				return {
					...e,
					headers: i,
					method: o ? "GET" : e.method,
					body: o ? void 0 : e.body
				};
			}
		};
		async function u(e, t) {
			let n = Number(e.headers.get("content-length"));
			if (Number.isFinite(n) && n > t) throw Error(`Response exceeds ${t} bytes (content-length ${n})`);
			let r = e.body;
			if (!r) return e.arrayBuffer();
			let i = r.getReader(), a = [], o = 0;
			for (;;) {
				let { done: e, value: n } = await i.read();
				if (e) break;
				if ((o += n.byteLength) > t) throw await i.cancel().catch(() => {}), Error(`Response exceeds ${t} bytes`);
				a.push(n);
			}
			let s = new Uint8Array(o), c = 0;
			for (let e of a) s.set(e, c), c += e.byteLength;
			return s.buffer;
		}
		var d = class {
			maxBytes;
			constructor(e = 33554432) {
				this.maxBytes = e;
			}
			entries = /* @__PURE__ */ new Map();
			current = 0;
			get(e) {
				let t = this.entries.get(e);
				if (t) return this.entries.delete(e), this.entries.set(e, t), t.download;
			}
			set(e, t) {
				this.delete(e);
				let n = t.bytes.byteLength + (e.length + t.url.length) * 2;
				if (!(n > this.maxBytes)) {
					this.entries.set(e, {
						download: t,
						bytes: n
					}), this.current += n;
					for (let e of this.entries.keys()) {
						if (this.current <= this.maxBytes) break;
						this.delete(e);
					}
				}
			}
			delete(e) {
				let t = this.entries.get(e);
				t && (this.current -= t.bytes, this.entries.delete(e));
			}
		}, f = /* @__PURE__ */ new WeakMap();
		function p(e = globalThis.fetch) {
			let t = f.get(e);
			return t || (t = new d(), f.set(e, t)), t;
		}
		async function m(e, t, n, r) {
			if (t.allowUrl && !t.allowUrl(e)) throw Error(`URL blocked by allowUrl policy: ${e}`);
			t.signal?.throwIfAborted();
			let i = n.get(e);
			if (i && (!t.allowUrl || t.allowUrl(i.url))) {
				if (i.bytes.byteLength > r) throw Error(`Response exceeds ${r} bytes`);
				return i.bytes;
			}
			let a = await c(e, t), o = await u(a.response, r);
			return n.set(e, {
				bytes: o,
				url: a.url
			}), o;
		}
		function h(e, t, n = o) {
			let r = t.maxBytes ?? n;
			return t.store ? m(e, t, t.store, r) : s(e, t).then((e) => u(e, r));
		}
		function g(e, { optional: t, ...n } = {}) {
			return {
				key: e,
				...t ? { optional: t } : {},
				data: () => h(e, {
					...n,
					store: p(n.fetch)
				})
			};
		}
		var _ = /* @__PURE__ */ new WeakMap();
		async function v(e, t, n) {
			if (t.allowUrl && !t.allowUrl(e)) throw Error(`URL blocked by allowUrl policy: ${e}`);
			let i = t.maxBytes ?? 33554432, a = n.get(e);
			if (a) {
				let n = await new r(t).waitFor(a);
				if (t.allowUrl && !t.allowUrl(_.get(a) ?? e)) return h(e, t);
				if (n.byteLength > i) throw Error(`Response exceeds ${i} bytes`);
				return n;
			}
			let o = c(e, t).then((e) => (_.set(o, e.url), u(e.response, i)));
			return n.set(e, o), o.catch((t) => {
				throw n.delete(e), t;
			});
		}
		function y(e, { store: t, fetch: r }) {
			return t === void 0 ? n(e) ? p(r) : null : t;
		}
		function b(e, t) {
			return n(e) || (t?.has(e) ?? !1);
		}
		async function x({ throwOnError: e = !0, ...t }) {
			if (!e) return (await C(t)).images;
			let { provided: n, tasks: r } = w(t), i = S(r.filter(({ src: e }) => b(e, t.graphemeImages))), a = await Promise.all(r.filter(({ src: e }) => !b(e, t.graphemeImages)).map(({ fetched: e }) => e)), o = await i;
			return t.signal?.throwIfAborted(), [
				...n,
				...a,
				...o
			];
		}
		async function S(e) {
			return (await Promise.allSettled(e.map(({ fetched: e }) => e))).flatMap((e) => e.status === "fulfilled" ? [e.value] : []);
		}
		async function C(e) {
			let { provided: t, tasks: n } = w(e), r = await Promise.all(n.map(({ src: e, fetched: t }) => t.then((e) => ({ image: e }), (t) => ({ failure: {
				src: e,
				error: t
			} }))));
			return e.signal?.throwIfAborted(), {
				images: [...t, ...r.flatMap((e) => "image" in e ? e.image : [])],
				failed: r.flatMap((t) => "failure" in t && !b(t.failure.src, e.graphemeImages) ? t.failure : [])
			};
		}
		function w({ urls: e = [], sources: t = [], fetchCache: n, store: r, fetch: i, timeout: a, signal: o, maxBytes: s, allowUrl: c }) {
			let l = new Map(t.map((e) => [e.src, e])), u = [...new Set(e)].filter((e) => !l.has(e) && (i !== void 0 || function(e) {
				return /^https?:\/\//i.test(e);
			}(e))), d = {
				fetch: i,
				timeout: a,
				signal: o,
				maxBytes: s,
				allowUrl: c
			};
			return {
				provided: [...l.values()],
				tasks: u.map((e) => ({
					src: e,
					fetched: (n ? v(e, d, n) : h(e, {
						...d,
						store: y(e, {
							store: r,
							fetch: i
						})
					})).then((t) => ({
						src: e,
						data: t
					}))
				}))
			};
		}
		var T = class {
			__destroy_into_raw() {
				let e = this.__wbg_ptr;
				return this.__wbg_ptr = 0, ee.unregister(this), e;
			}
			free() {
				let e = this.__destroy_into_raw();
				H.__wbg_renderer_free(e, 0);
			}
			animationNeeds(e, t) {
				let n = H.renderer_animationNeeds(this.__wbg_ptr, e, F(t) ? 0 : D(t));
				if (n[2]) throw z(n[1]);
				return z(n[0]);
			}
			cacheFontFile(e, t, n) {
				let r = +(F(n) ? 2 ** 53 - 1 : n >>> 0), i, a, o, s;
				try {
					i = R(e, H.__wbindgen_malloc, H.__wbindgen_realloc), a = V, o = I(t, H.__wbindgen_malloc), s = V;
				} catch (e) {
					throw o && H.__wbindgen_free(o, +s, 1), i && H.__wbindgen_free(i, +a, 1), e;
				}
				let c = H.renderer_cacheFontFile(this.__wbg_ptr, i, a, o, s, r);
				if (c[1]) throw z(c[0]);
			}
			cacheFont(e, t, n) {
				let r = +(F(n) ? 2 ** 53 - 1 : n >>> 0), i = R(t, H.__wbindgen_malloc, H.__wbindgen_realloc), a = V, o = H.renderer_cacheFont(this.__wbg_ptr, e, i, a, r);
				if (o[2]) throw z(o[1]);
				return z(o[0]);
			}
			cacheStats() {
				let e = H.renderer_cacheStats(this.__wbg_ptr);
				if (e[2]) throw z(e[1]);
				return z(e[0]);
			}
			cachedFontFile(e, t) {
				let n = +t, r = R(e, H.__wbindgen_malloc, H.__wbindgen_realloc), i = V;
				return H.renderer_cachedFontFile(this.__wbg_ptr, r, i, n) !== 0;
			}
			cachedFonts(e, t, n) {
				let r = +t, i = +(F(n) ? 2 ** 53 - 1 : n >>> 0), a = R(e, H.__wbindgen_malloc, H.__wbindgen_realloc), o = V, s = H.renderer_cachedFonts(this.__wbg_ptr, a, o, r, i);
				if (s[2]) throw z(s[1]);
				return z(s[0]);
			}
			clearFonts() {
				let e = H.renderer_clearFonts(this.__wbg_ptr);
				if (e[1]) throw z(e[0]);
			}
			dropFonts(e) {
				let t = L(e, H.__wbindgen_malloc), n = V, r = H.renderer_dropFonts(this.__wbg_ptr, t, n);
				var i = te(r[0], r[1]);
				return H.__wbindgen_free(r[0], r[1] * 4, 4), i;
			}
			leaseFonts() {
				return H.renderer_leaseFonts(this.__wbg_ptr) >>> 0;
			}
			measure(e, t) {
				let n = H.renderer_measure(this.__wbg_ptr, e, F(t) ? 0 : D(t));
				if (n[2]) throw z(n[1]);
				return z(n[0]);
			}
			needs(e, t, n) {
				let r = H.renderer_needs(this.__wbg_ptr, e, F(t) ? 0 : D(t), F(n) ? 0 : D(n));
				if (r[2]) throw z(r[1]);
				return z(r[0]);
			}
			constructor(e) {
				let t = H.renderer_new(F(e) ? 0 : D(e));
				if (t[2]) throw z(t[1]);
				return this.__wbg_ptr = t[0], ee.register(this, this.__wbg_ptr, this), this;
			}
			registerFont(e, t) {
				var n = F(t) ? 0 : R(t, H.__wbindgen_malloc, H.__wbindgen_realloc), r = V;
				let i = H.renderer_registerFont(this.__wbg_ptr, e, n, r);
				if (i[2]) throw z(i[1]);
				return z(i[0]);
			}
			releaseFonts(e) {
				H.renderer_releaseFonts(this.__wbg_ptr, e);
			}
			renderAnimation(e) {
				let t = H.renderer_renderAnimation(this.__wbg_ptr, e);
				if (t[3]) throw z(t[2]);
				var n = O(t[0], t[1]).slice();
				return H.__wbindgen_free(t[0], +t[1], 1), n;
			}
			renderAsDataUrl(e, t) {
				let n, r;
				try {
					let o = H.renderer_renderAsDataUrl(this.__wbg_ptr, e, t);
					var i = o[0], a = o[1];
					if (o[3]) throw a = i = 0, z(o[2]);
					return n = i, r = a, j(i, a);
				} finally {
					H.__wbindgen_free(n, r, 1);
				}
			}
			renderSvg(e, t) {
				let n, r;
				try {
					let o = H.renderer_renderSvg(this.__wbg_ptr, e, F(t) ? 0 : D(t));
					var i = o[0], a = o[1];
					if (o[3]) throw a = i = 0, z(o[2]);
					return n = i, r = a, j(i, a);
				} finally {
					H.__wbindgen_free(n, r, 1);
				}
			}
			render(e, t) {
				let n = H.renderer_render(this.__wbg_ptr, e, F(t) ? 0 : D(t));
				if (n[3]) throw z(n[2]);
				var r = O(n[0], n[1]).slice();
				return H.__wbindgen_free(n[0], +n[1], 1), r;
			}
			unregisterFont(e) {
				let t = R(e, H.__wbindgen_malloc, H.__wbindgen_realloc), n = V;
				return H.renderer_unregisterFont(this.__wbg_ptr, t, n) !== 0;
			}
		};
		Symbol.dispose && (T.prototype[Symbol.dispose] = T.prototype.free);
		function E() {
			return {
				__proto__: null,
				"./takumi_wasm_bg.js": {
					__proto__: null,
					__wbg_Error_208446807d0d1e30: function(e, t) {
						return Error(j(e, t));
					},
					__wbg_Number_ff192a72a0dcdf6d: function(e) {
						return Number(e);
					},
					__wbg_String_8564e559799eccda: function(e, t) {
						let n = R(String(t), H.__wbindgen_malloc, H.__wbindgen_realloc), r = V;
						A().setInt32((e >>> 0) + 4, r, !0), A().setInt32(e >>> 0, n, !0);
					},
					__wbg___wbindgen_bigint_get_as_i64_11da4b52cd0aedef: function(e, t) {
						let n = t, r = typeof n == "bigint" ? n : void 0;
						A().setBigInt64((e >>> 0) + 8, F(r) ? BigInt(0) : r, !0), A().setInt32(e >>> 0, !F(r), !0);
					},
					__wbg___wbindgen_boolean_get_4f1baf9a00be3c74: function(e) {
						let t = e, n = typeof t == "boolean" ? t : void 0;
						return F(n) ? 0xffffff : +!!n;
					},
					__wbg___wbindgen_in_3f58a9d3b3a7eed2: function(e, t) {
						return e in t;
					},
					__wbg___wbindgen_is_bigint_5fa10641e039d3ef: function(e) {
						return typeof e == "bigint";
					},
					__wbg___wbindgen_is_function_741ff2bb612836f5: function(e) {
						return typeof e == "function";
					},
					__wbg___wbindgen_is_object_8b968c3ab8e96595: function(e) {
						let t = e;
						return typeof t == "object" && !!t;
					},
					__wbg___wbindgen_is_string_fc456fee5d3317de: function(e) {
						return typeof e == "string";
					},
					__wbg___wbindgen_is_undefined_be5b34249ff1fc15: function(e) {
						return e === void 0;
					},
					__wbg___wbindgen_jsval_eq_38d7bfbe4cc84039: function(e, t) {
						return e === t;
					},
					__wbg___wbindgen_jsval_loose_eq_b2f214e2e4b30e36: function(e, t) {
						return e == t;
					},
					__wbg___wbindgen_number_get_934b640d0889af78: function(e, t) {
						let n = t, r = typeof n == "number" ? n : void 0;
						A().setFloat64((e >>> 0) + 8, F(r) ? 0 : r, !0), A().setInt32(e >>> 0, !F(r), !0);
					},
					__wbg___wbindgen_string_get_7ce8eee7fd327545: function(e, t) {
						let n = t, r = typeof n == "string" ? n : void 0;
						var i = F(r) ? 0 : R(r, H.__wbindgen_malloc, H.__wbindgen_realloc), a = V;
						A().setInt32((e >>> 0) + 4, a, !0), A().setInt32(e >>> 0, i, !0);
					},
					__wbg___wbindgen_throw_4c88d8bf264fd984: function(e, t) {
						throw Error(j(e, t));
					},
					__wbg_call_40b008ba32f73991: function() {
						return P(function(e, t) {
							return e.call(t);
						}, arguments);
					},
					__wbg_done_57e08d0be6e30c02: function(e) {
						return e.done;
					},
					__wbg_entries_7bb1459bd9b5c2b9: function(e) {
						return Object.entries(e);
					},
					__wbg_fromCodePoint_84793ae8d520c4b9: function() {
						return P(function(e) {
							return String.fromCodePoint(e >>> 0);
						}, arguments);
					},
					__wbg_get_2080c49015e35254: function() {
						return P(function(e, t) {
							return Reflect.get(e, t);
						}, arguments);
					},
					__wbg_get_635eea311fa1a291: function() {
						return P(function(e, t) {
							return Reflect.get(e, t);
						}, arguments);
					},
					__wbg_get_d7176cfb76d71114: function(e, t) {
						return e[t >>> 0];
					},
					__wbg_get_unchecked_e6325ad374eff861: function(e, t) {
						return e[t >>> 0];
					},
					__wbg_get_with_ref_key_fc601247060b7204: function(e, t) {
						return e[t];
					},
					__wbg_instanceof_ArrayBuffer_12cdaa4161423e6b: function(e) {
						let t;
						try {
							t = e instanceof ArrayBuffer;
						} catch {
							t = !1;
						}
						return t;
					},
					__wbg_instanceof_Map_0b4fc8b62e73f163: function(e) {
						let t;
						try {
							t = e instanceof Map;
						} catch {
							t = !1;
						}
						return t;
					},
					__wbg_instanceof_Uint8Array_d7aeb0dcb3108fea: function(e) {
						let t;
						try {
							t = e instanceof Uint8Array;
						} catch {
							t = !1;
						}
						return t;
					},
					__wbg_isArray_bcf1376d0d732d08: function(e) {
						return Array.isArray(e);
					},
					__wbg_isSafeInteger_1a35ba4d31e71d38: function(e) {
						return Number.isSafeInteger(e);
					},
					__wbg_iterator_e4c5e8f68ada7b58: function() {
						return Symbol.iterator;
					},
					__wbg_length_186163212ffe79c3: function(e) {
						return e.length;
					},
					__wbg_length_b03a0fabb109b1e9: function(e) {
						return e.length;
					},
					__wbg_new_13de428334042d26: function(e) {
						return new Uint8Array(e);
					},
					__wbg_new_37eb45aaf5eeb820: function() {
						return [];
					},
					__wbg_new_787b9fb330d55d78: function(e, t) {
						return Error(j(e, t));
					},
					__wbg_new_cd4348290afae586: function() {
						return {};
					},
					__wbg_next_178c1651c11432b3: function(e) {
						return e.next;
					},
					__wbg_next_af5ac6a08bb0a717: function() {
						return P(function(e) {
							return e.next();
						}, arguments);
					},
					__wbg_parse_c3f72b5a24f83c01: function() {
						return P(function(e, t) {
							return JSON.parse(j(e, t));
						}, arguments);
					},
					__wbg_prototypesetcall_13162965d1fe7aa3: function(e, t, n) {
						Uint8Array.prototype.set.call(O(e, t), n);
					},
					__wbg_set_d2d33b52458e984a: function(e, t, n) {
						e[t >>> 0] = n;
					},
					__wbg_set_e4b9a833d288759a: function(e, t, n) {
						e[t] = n;
					},
					__wbg_value_e0f328965e184931: function(e) {
						return e.value;
					},
					__wbg_warn_9dfb2fd2f7fd3d4e: function() {
						return P(function(e, t) {
							let n, r;
							try {
								n = e, r = t, console.warn(j(e, t));
							} finally {
								H.__wbindgen_free(n, r, 1);
							}
						}, arguments);
					},
					__wbindgen_generic_0000000000000001: function(e) {
						return e;
					},
					__wbindgen_generic_0000000000000002: function(e) {
						return e;
					},
					__wbindgen_generic_0000000000000003: function(e, t) {
						return j(e, t);
					},
					__wbindgen_generic_0000000000000004: function(e) {
						return BigInt.asUintN(64, e);
					},
					__wbindgen_init_externref_table: function() {
						let e = H.__wbindgen_externrefs;
						e.set(0, void 0), e.set(1024, void 0), e.set(1025, null), e.set(1026, !0), e.set(1027, !1);
					}
				}
			};
		}
		var ee = typeof FinalizationRegistry > "u" ? {
			register: () => {},
			unregister: () => {}
		} : new FinalizationRegistry((e) => H.__wbg_renderer_free(e, 1));
		function D(e) {
			let t = H.__externref_table_alloc();
			return H.__wbindgen_externrefs.set(t, e), t;
		}
		function te(e, t) {
			e >>>= 0;
			let n = A(), r = [];
			for (let i = e; i < e + 4 * t; i += 4) r.push(H.__wbindgen_externrefs.get(n.getUint32(i, !0)));
			return H.__externref_drop_slice(e, t), r;
		}
		function O(e, t) {
			return e >>>= 0, N().subarray(+e, +e + t);
		}
		var k = null;
		function A() {
			return (k === null || k.buffer.detached === !0 || k.buffer.detached === void 0 && k.buffer !== H.memory.buffer) && (k = new DataView(H.memory.buffer)), k;
		}
		function j(e, t) {
			var n;
			return e >>>= 0, n = N().subarray(e, e + t), (re += n.length) >= ne && ((B = new TextDecoder("utf-8", { ignoreBOM: !0 })).decode(), re = n.length), B.decode(n);
		}
		var M = null;
		function N() {
			return (M === null || M.byteLength === 0) && (M = new Uint8Array(H.memory.buffer)), M;
		}
		function P(e, t) {
			try {
				return e.apply(this, t);
			} catch (e) {
				let t = D(e);
				H.__wbindgen_exn_store(t);
			}
		}
		function F(e) {
			return e == null;
		}
		function I(e, t) {
			let n = t(+e.length, 1) >>> 0;
			return N().set(e, +n), V = e.length, n;
		}
		function L(e, t) {
			let n = t(e.length * 4, 4) >>> 0;
			for (let t = 0; t < e.length; t++) {
				let r = D(e[t]);
				A().setUint32(n + 4 * t, r, !0);
			}
			return V = e.length, n;
		}
		function R(e, t, n) {
			if (n === void 0) {
				let n = ie.encode(e), r = t(n.length, 1) >>> 0;
				return N().subarray(r, r + n.length).set(n), V = n.length, r;
			}
			let r = e.length, i = t(r, 1) >>> 0, a = N(), o = 0;
			for (; o < r; o++) {
				let t = e.charCodeAt(o);
				if (t > 127) break;
				a[i + o] = t;
			}
			if (o !== r) {
				o !== 0 && (e = e.slice(o)), i = n(i, r, r = o + e.length * 3, 1) >>> 0;
				let t = N().subarray(i + o, i + r), a = ie.encodeInto(e, t);
				o += a.written, i = n(i, r, o, 1) >>> 0;
			}
			return V = o, i;
		}
		function z(e) {
			let t = H.__wbindgen_externrefs.get(e);
			return H.__externref_table_dealloc(e), t;
		}
		var B = new TextDecoder("utf-8", { ignoreBOM: !0 });
		B.decode();
		var ne = 0x7ff00000, re = 0, ie = new TextEncoder();
		"encodeInto" in ie || (ie.encodeInto = function(e, t) {
			let n = ie.encode(e);
			return t.set(n), {
				read: e.length,
				written: n.length
			};
		});
		var V = 0, H;
		function ae(e) {
			if (H !== void 0) return H;
			e !== void 0 && (Object.getPrototypeOf(e) === Object.prototype ? {module: e} = e : console.warn("using deprecated parameters for `initSync()`; pass a single object instead"));
			let t = E();
			return e instanceof WebAssembly.Module || (e = new WebAssembly.Module(e)), function(e, t) {
				return H = e.exports, M = k = null, H.__wbindgen_start(), H;
			}(new WebAssembly.Instance(e, t), e);
		}
		var oe = /\p{Cs}/u, se = 127, ce = 65536;
		function le(e) {
			if (typeof e == "string") return e;
			let t = /* @__PURE__ */ new WeakMap();
			try {
				return { json: JSON.stringify(e, function(n, r) {
					if (this[n] !== r || oe.test(n) || !ue(r)) throw e;
					if (typeof r == "object" && r) {
						let n = (t.get(this) ?? 0) + 1;
						if (n > se) throw e;
						t.set(r, n);
					}
					return r ?? null;
				}) };
			} catch {
				return { ...e };
			}
		}
		function ue(e) {
			switch (typeof e) {
				case "string": return e.length <= ce && !oe.test(e);
				case "number": return Number.isFinite(e);
				case "boolean":
				case "undefined": return !0;
				case "object": return e === null || Array.isArray(e) || [Object.prototype, null].includes(Object.getPrototypeOf(e));
				default: return !1;
			}
		}
		var de = 20;
		function U(e) {
			console.warn(`takumi: ${e}`);
		}
		function W(e) {
			if (e instanceof Error) return e.message;
			try {
				return String(e);
			} catch {
				return "a value that has no text form";
			}
		}
		function et(e, t) {
			U(`Failed to load the font ${e}: ${W(t)}`);
		}
		function G(e, t, n) {
			if (e.length > 0) {
				let t = e.slice(0, de).join(""), n = e.length - de;
				U(`No font draws "${t}"${n > 0 ? ` or ${n} more characters` : ""}. Add a font that covers ${e.length > 1 ? "them" : "it"} to \`fonts\`, or return one from \`loadFallbacks\`.`);
			}
			for (let e of t) U(`No font provides the family "${e}". Add a font named "${e}" to \`fonts\`, or correct the name.`);
			for (let { src: e, error: t } of n) U(`Failed to load the image ${e}: ${W(t)}`);
		}
		function K(e) {
			return typeof e != "object" || !e ? [] : "unicodeRange" in e && Array.isArray(e.unicodeRange) ? e.unicodeRange : "ranges" in e && Array.isArray(e.ranges) ? e.ranges : [];
		}
		function q(e, t) {
			return {
				...e ? { listed: e } : {},
				...t.length > 0 ? { failed: t } : {}
			};
		}
		function J(e) {
			return e instanceof Uint8Array || e instanceof ArrayBuffer || typeof Buffer < "u" && Buffer.isBuffer(e);
		}
		function tt(e) {
			return e instanceof ArrayBuffer ? new Uint8Array(e) : e;
		}
		function nt(e) {
			return J(e) ? e : typeof e.data == "function" ? e.data() : e.data;
		}
		var rt = (e, t) => typeof e == "string" ? g(e, t) : e;
		function it(e) {
			return J(e) ? e : "key" in e && e.key ? e.key : typeof e.data == "function" ? at(e) : e.data;
		}
		function at(e) {
			let t = K(e).map(([e, t]) => `${e}-${t}`).join(",");
			return [
				e.subsetOf ?? e.name ?? "",
				e.weight ?? "",
				e.style ?? "",
				t,
				e.generic ?? ""
			].join(":");
		}
		async function ot(e) {
			let { sources: t = [], cache: n } = Array.isArray(e) ? { sources: e } : e, r = new Map(t.map((e) => [e.src, e]));
			return Promise.all([...r.values()].map(async ({ src: e, data: t, cache: r }) => ({
				src: e,
				data: tt(typeof t == "function" ? await t() : t),
				cache: r ?? n
			})));
		}
		function st(e) {
			return e === void 0 ? p() : null;
		}
		function ct(e) {
			let t = 0xdeadbeef, n = 0x41c6ce57;
			for (let r = 0; r < e.length; r++) {
				let i = e[r] ?? 0;
				t = Math.imul(t ^ i, 0x9e3779b1), n = Math.imul(n ^ i, 0x5f356495);
			}
			return t = Math.imul(t ^ t >>> 16, 0x85ebca6b), t ^= Math.imul(n ^ n >>> 13, 0xc2b2ae35), n = Math.imul(n ^ n >>> 16, 0x85ebca6b), n ^= Math.imul(t ^ t >>> 13, 0xc2b2ae35), `${e.length}:${(4294967296 * (2097151 & n) + (t >>> 0)).toString(36)}`;
		}
		var lt = class {
			backend;
			loading = /* @__PURE__ */ new Map();
			bufferKeys = /* @__PURE__ */ new WeakMap();
			transient = /* @__PURE__ */ new Set();
			unkept = /* @__PURE__ */ new Set();
			open = /* @__PURE__ */ new Set();
			constructor(e) {
				this.backend = e;
			}
			async register(e, t) {
				let n = rt(e), r = this.keyOf(n), i = t === void 0, a = i || J(n) || n.cache !== "none", o = this.backend.cachedFonts(r, i, t);
				if (o) return a && this.keep(r), o;
				let s = this.loading.get(r);
				if (s) return s.then(() => this.register(n, t));
				let c = Promise.resolve(nt(n)).then((e) => {
					let i = tt(e), a = J(n) ? i : {
						...n,
						data: i
					};
					return t === void 0 ? this.backend.registerFont(a, r) : this.backend.cacheFont(a, r, t);
				}).then((e) => (a ? this.keep(r) : (this.transient.add(r), t !== void 0 && !this.open.has(t) && (this.unkept.add(r), this.dropSettled())), e)).finally(() => this.loading.delete(r));
				return this.loading.set(r, c), c;
			}
			async cache(e, t) {
				let n = e.map((e) => rt(e)).filter((e) => !this.backend.cachedFonts(this.keyOf(e), !1, t.lease));
				return await Promise.all(n.map((e) => this.admit(e, t))), n.length > 0;
			}
			async admit(e, t) {
				try {
					return await this.register(e, t.lease);
				} catch (n) {
					if (J(e) || !e.optional) throw n;
					let r = this.keyOf(e);
					return t.failed.push(r), et(r, n), [];
				}
			}
			async leased(e) {
				let t = this.backend.leaseFonts();
				this.open.add(t);
				try {
					return await e(t);
				} finally {
					this.open.delete(t), this.backend.releaseFonts(t);
				}
			}
			async dropOnFailure(e, t) {
				try {
					return await t();
				} catch (t) {
					throw this.dropUnkept(e), t;
				}
			}
			dropUnkept(e) {
				for (let t of e ?? []) {
					let e = this.key(t);
					this.transient.has(e) && this.unkept.add(e);
				}
				this.dropSettled();
			}
			dropSettled() {
				if (this.unkept.size !== 0) for (let e of this.backend.dropFonts([...this.unkept])) this.transient.delete(e), this.unkept.delete(e);
			}
			keep(e) {
				this.transient.delete(e), this.unkept.delete(e);
			}
			loaders(e, t) {
				return e.map((e) => rt(e, t));
			}
			listed(e) {
				let t = e.map((e) => rt(e));
				if (t.some((e) => K(e).length > 0)) return t.map((e) => {
					let t = this.keyOf(e);
					if (J(e) || !("name" in e)) return { key: t };
					let { name: n, weight: r, style: i } = e;
					return {
						key: t,
						name: n,
						weight: r,
						style: i,
						unicodeRange: K(e)
					};
				});
			}
			without(e, t) {
				return t.length > 0 ? e.filter((e) => !t.includes(this.key(e))) : e;
			}
			keys(e) {
				return e.map((e) => this.key(e));
			}
			clearFailures(e, t) {
				let n = new Set(e.map((e) => this.key(e)));
				t.splice(0, t.length, ...t.filter((e) => !n.has(e)));
			}
			key(e) {
				return this.keyOf(rt(e));
			}
			keyOf(e) {
				let t = it(e);
				if (typeof t == "string") return t;
				let n = this.bufferKeyOf(t);
				return J(e) ? n : `${n}:${at(e)}`;
			}
			bufferKeyOf(e) {
				let t = this.bufferKeys.get(e);
				if (t) return t;
				let n = `buffer:${ct(tt(e))}`;
				return this.bufferKeys.set(e, n), n;
			}
			leaseFontFiles(e, t) {
				return e.filter((e) => !this.backend.cachedFontFile(e, t));
			}
			async loadFontFiles(e, t, n) {
				let { images: r, failed: i } = await C({
					...t,
					urls: e,
					store: st(t.fetch)
				}), a = new Map(r.map(({ src: e, data: t }) => [e, t])), o = new Map(i.map(({ src: e, error: t }) => [e, t])), s = await Promise.all(e.map(async (e) => {
					let t = a.get(e);
					if (t === void 0) return [[e, o.get(e) ?? /* @__PURE__ */ Error(`Fetching ${e} needs your own fetch`)]];
					try {
						return await this.backend.cacheFontFile(e, tt(t), n.lease), [];
					} catch (t) {
						return [[e, t]];
					}
				}));
				for (let [e, t] of s.flat()) n.failed.push(e), et(e, t);
			}
			async holdFiles({ urls: e, load: t }, n) {
				let r = this.leaseFontFiles(e, n);
				return r.length > 0 ? t(r, n) : [];
			}
			async resolveResources(e, t, n, r, { files: i, implicitFamilies: a = !1 } = {}) {
				let o = t ? await ot(t) : void 0, s = e?.map((e) => rt(e)) ?? [];
				return this.leased(async (t) => {
					let c = {
						lease: t,
						failed: []
					}, l = await Promise.all(s.map((e) => this.admit(e, c))), u = [...c.failed, ...i ? await this.holdFiles(i, t) : []], d = e && !a ? [...new Set(l.flat().map((e) => e.name))] : void 0;
					return r({
						images: o,
						fontFamilies: n ?? d,
						fontScope: q(s.map((e) => this.keyOf(e)), u)
					});
				});
			}
		};
		function ut({ fonts: e, images: t, signal: n, fontFamilies: r, loadFallbacks: i, loadFallbackFonts: a, graphemeImages: o, ...s }) {
			return {
				extras: {
					fonts: e,
					images: t,
					signal: n,
					fontFamilies: r,
					loadFallbacks: i,
					loadFallbackFonts: a,
					graphemeImages: o
				},
				layout: s
			};
		}
		function dt(e, { images: t, fonts: n, fontFamilies: r, fontScope: i, graphemeImages: a }) {
			return [{
				...e,
				images: t,
				fontFamilies: r,
				fontScope: i,
				graphemeImages: a
			}, n];
		}
		var en, tn, Y = class e {
			#e;
			constructor(e) {
				this.#e = e;
			}
			static {
				en = (t) => new e(t), tn = (e) => e.#e;
			}
		};
		async function nn(e, t, n, r, i) {
			let a = await sn(e, t, n, r, i, !0), o = await e.dropOnFailure(a.fonts, async () => {
				let t = await e.resolveResources(a.fonts && e.loaders(a.fonts, {
					...a.fontFetch,
					signal: r.signal
				}), void 0, a.fontFamilies, (e) => e.fontScope.failed ?? [], { implicitFamilies: a.implicitFamilies });
				return r.signal?.throwIfAborted(), t;
			});
			return en({
				...a,
				fonts: a.fonts && e.without(a.fonts, o),
				failedFontFiles: [...a.failedFontFiles, ...o]
			});
		}
		async function rn(e, t, n, r, i) {
			return en(await sn(e, t, n, r, i, !1));
		}
		function an(e, t) {
			let n = e.filter((e) => !t.has(e));
			for (let e of n) t.add(e);
			return n;
		}
		async function on(e, t, n, { tried: r, fetch: i, uncachedOf: a, signal: o }, s) {
			let c = (e = []) => i ? an(e, r) : [], l = t;
			for (;;) {
				let t = c(l?.fontFiles), r = e.leaseFontFiles([...t, ...c(l?.loadedFontFiles)], s.lease);
				i && r.length > 0 && await e.loadFontFiles(r, i, s), o?.throwIfAborted();
				let u = await e.cache(a?.(l) ?? [], s);
				if (o?.throwIfAborted(), t.length === 0 && r.length === 0 && !u) return l;
				l = await n(s.failed);
			}
		}
		async function sn(e, t, n, r, i, a) {
			let { fonts: o, fontFamilies: s, images: c = [], signal: l, loadFallbacks: u, loadFallbackFonts: d } = r;
			l?.throwIfAborted();
			let f = await o;
			l?.throwIfAborted();
			let p = f && e.listed(f), m = f && e.keys(f), h = {
				fonts: p,
				fontFamilies: s,
				fontScope: q(m, []),
				graphemeImages: r.graphemeImages
			}, g, _ = () => g ??= Promise.resolve(i(h)), { sources: v = [], cache: y, throwOnError: b = !0, fetchCache: S, ...w } = Array.isArray(c) ? { sources: c } : c, T = await ot({
				sources: v,
				cache: y
			}), E = [], ee = async (e) => {
				let t = {
					...w,
					urls: e,
					sources: T,
					store: st(w.fetch),
					fetchCache: S,
					graphemeImages: new Set(Object.values(h.graphemeImages ?? {})),
					signal: l
				};
				if (b) return x(t);
				let n = await C(t);
				return E.push(...n.failed), n.images;
			}, D = (a ? await ee((await _()).images) : T).map((e) => ({
				cache: y,
				...e
			})), te = () => D.length > 0 ? i({
				...h,
				images: D
			}) : _(), O = p || a ? await te() : void 0, k = async (e, t) => {
				let n = e?.fallbacks ?? [], r = n.length > 0 ? await u?.(n) ?? [] : [];
				l?.throwIfAborted();
				let i = r.flatMap((e) => e.type === "font" ? [e.font] : []), o = Object.fromEntries(r.flatMap((e) => e.type === "image" ? [[e.grapheme, e.src]] : [])), s = new Set(Object.values(o));
				if (s.size === 0) return {
					coverage: e,
					fonts: i
				};
				h.graphemeImages = {
					...h.graphemeImages,
					...o
				};
				let c = await t(), d = c.images.filter((e) => s.has(e) && !D.some((t) => t.src === e));
				if (!a || d.length === 0) return {
					coverage: c,
					fonts: i
				};
				let f = (await ee(d)).filter((e) => d.includes(e.src));
				return D.push(...f.map((e) => ({
					cache: y,
					...e
				}))), h.graphemeImages = function(e, t, n) {
					return e && Object.fromEntries(Object.entries(e).filter(([, e]) => !t.includes(e) || n.some((t) => t.src === e)));
				}(h.graphemeImages, d, f), {
					coverage: await t(),
					fonts: i
				};
			}, A = /* @__PURE__ */ new Set(), j = /* @__PURE__ */ new Set(), M = [], N = {
				...w,
				fetchCache: S
			}, P = {
				...N,
				signal: l
			}, F = (e) => i({
				...h,
				fonts: function(e, t) {
					return !e || t.length === 0 ? e : e.map((e) => t.includes(e.key) ? { key: e.key } : e);
				}(p, e),
				images: D,
				fontScope: q(m, e)
			}), I = (t, n, r, i = !1) => e.resolveResources(t && e.loaders(t, P), void 0, n, ({ fontFamilies: e, fontScope: { listed: t, failed: n = [] } }) => (M.push(...n), r(e, t)), { implicitFamilies: i }), L = (e, t, n = !1) => I(e, t, (e, t) => i({
				images: D,
				fontFamilies: e,
				fontScope: q(t, M),
				graphemeImages: h.graphemeImages
			}), n), R = a ? P : void 0, z = (e) => ({
				lease: e,
				failed: M
			}), B = await e.dropOnFailure(f, () => e.leased(async (t) => {
				let n = await on(e, O, F, {
					tried: A,
					fetch: R,
					uncachedOf: (t) => p && f ? e.loaders(an(t?.fonts ?? [], j).flatMap((e) => f[e] ?? []), P) : [],
					signal: l
				}, z(t)), r = p && n?.fonts, i = r ? f?.filter((e, t) => r.includes(t)) : f, o = i && e.without(i, M);
				if (!a && !u && !d) return {
					fonts: o,
					fontFamilies: s,
					coverage: void 0,
					added: [],
					implicitFamilies: !1
				};
				let { coverage: c, fonts: m } = await k(p && o?.length === i?.length ? n : f ? await L(o, s) : n ?? await te(), () => f ? L(o, s) : F(M)), h = c?.missingCharacters ?? [], g = [...m, ...h.length > 0 ? await d?.([...h]) ?? [] : []];
				if (l?.throwIfAborted(), g.length === 0) return {
					fonts: o,
					fontFamilies: s,
					coverage: c,
					added: g,
					implicitFamilies: !1
				};
				let _ = o && e.without(o, M);
				return e.clearFailures(g, M), e.dropOnFailure(g, async () => {
					let n = !f && !s, r = s && [.../* @__PURE__ */ new Set([...s, ...await I(g, void 0, (e = []) => e)])], i = [..._ ?? [], ...g], a = () => L(i, r, n);
					return {
						fonts: i,
						fontFamilies: r,
						coverage: await on(e, await a(), a, {
							tried: A,
							fetch: R,
							signal: l
						}, z(t)),
						added: g,
						implicitFamilies: n
					};
				});
			}));
			return G(B.coverage?.missingCharacters ?? [], B.coverage?.unresolvedFamilies ?? [], E), {
				source: t,
				layout: n,
				fonts: B.fonts && e.without(B.fonts, M),
				loadedFonts: [...(p ? f?.filter((e, t) => j.has(t)) : f) ?? [], ...B.added],
				fontFamilies: B.fontFamilies,
				implicitFamilies: B.implicitFamilies,
				images: D,
				graphemeImages: h.graphemeImages,
				fontFiles: [...A].filter((e) => !M.includes(e)),
				failedFontFiles: M,
				fontFetch: N,
				reread: F
			};
		}
		function cn(e, t, n, r) {
			let i = tn(t), { signal: a, ...o } = n;
			a?.throwIfAborted();
			let s = {
				...i.fontFetch,
				signal: a
			}, c = i.fontFiles.length > 0 ? {
				urls: i.fontFiles,
				load: async (t, n) => {
					let r = {
						lease: n,
						failed: [...i.failedFontFiles]
					};
					if (await e.loadFontFiles(t, s, r), r.failed.length === i.failedFontFiles.length) return [];
					let o = /* @__PURE__ */ new Set([...i.fontFiles, ...r.failed]);
					return await on(e, await i.reread(r.failed), i.reread, {
						tried: o,
						fetch: s,
						signal: a
					}, r), r.failed.slice(i.failedFontFiles.length);
				}
			} : void 0;
			return e.resolveResources(i.fonts && e.loaders(i.fonts, s), i.images, i.fontFamilies, ({ images: e, fontFamilies: t, fontScope: { listed: n, failed: s = [] } }) => (a?.throwIfAborted(), r(i.source, {
				...o,
				...i.layout,
				images: e,
				fontFamilies: t,
				fontScope: q(n, [...i.failedFontFiles, ...s]),
				graphemeImages: i.graphemeImages
			}, a)), {
				files: c,
				implicitFamilies: i.implicitFamilies
			}).finally(() => e.dropUnkept(i.loadedFonts));
		}
		var ln = class {
			inner;
			fonts;
			constructor(e) {
				this.inner = new T(e), this.fonts = new lt(this.inner);
			}
			prepare(e, t) {
				let { extras: n, layout: r } = ut(t ?? {}), i = le(e);
				return nn(this.fonts, i, r, n, (e) => this.inner.needs(i, ...dt(r, e)));
			}
			async render(e, t = {}) {
				return cn(this.fonts, e instanceof Y ? e : await this.read(e, t), e instanceof Y ? t : { signal: t.signal }, (e, t) => this.inner.render(e, t));
			}
			async renderAsDataUrl(e, t = {}) {
				return cn(this.fonts, e instanceof Y ? e : await this.read(e, t), e instanceof Y ? t : { signal: t.signal }, (e, t) => this.inner.renderAsDataUrl(e, t));
			}
			async renderSvg(e, t = {}) {
				return cn(this.fonts, e instanceof Y ? e : await this.read(e, t), e instanceof Y ? t : { signal: t.signal }, (e, t) => this.inner.renderSvg(e, t));
			}
			async measure(e, t = {}) {
				return cn(this.fonts, e instanceof Y ? e : await this.read(e, t), e instanceof Y ? t : { signal: t.signal }, (e, t) => this.inner.measure(e, t));
			}
			read(e, t) {
				let { extras: n, layout: r } = ut(t), i = le(e);
				return rn(this.fonts, i, r, n, (e) => this.inner.needs(i, ...dt(r, e)));
			}
			prepareAnimation(e) {
				return this.readAnimation(e, nn);
			}
			async renderAnimation(e, t = {}) {
				let n = e instanceof Y ? e : await this.readAnimation(e, rn);
				return cn(this.fonts, n, { signal: e instanceof Y ? t.signal : e.signal }, (e, t) => this.inner.renderAnimation({
					...t,
					scenes: e
				}));
			}
			readAnimation(e, t) {
				let { extras: n, layout: { scenes: r, ...i } } = ut(e), a = r.map((e) => ({
					...e,
					node: le(e.node)
				}));
				return t(this.fonts, a, i, n, (e) => this.inner.animationNeeds(...dt({
					...i,
					scenes: a
				}, e)));
			}
			registerFont(e) {
				return this.fonts.register(e);
			}
			unregisterFont(e) {
				return this.inner.unregisterFont(e.name);
			}
			cacheStats() {
				return this.inner.cacheStats();
			}
			clearFonts() {
				this.inner.clearFonts();
			}
			free() {
				this.inner.free();
			}
			[Symbol.dispose]() {
				this.free();
			}
		};
		return e.createBindings = function() {
			return {
				initSync: ae,
				Renderer: ln
			};
		}, e;
	})({}).createBindings();
}
// src/assets.ts
var H = typeof window > "u" ? {
	fs: await import("node:fs"),
	path: await import("node:path"),
	url: await import("node:url"),
	crypto: await import("node:crypto"),
	zlib: await import("node:zlib")
} : void 0;
function ae(e) {
	let { fs: t, path: n, url: r } = H, i = n.dirname(r.fileURLToPath(import.meta.url)), a = t.existsSync(n.join(i, "assets")) ? i : n.join(i, "..");
	return t.readFileSync(n.join(a, "assets", e));
}
function oe(e) {
	let t = H.zlib.gunzipSync(ae(e));
	return new Uint8Array(t.buffer, t.byteOffset, t.byteLength);
}
// src/mask.ts
var se = class {
	next = /* @__PURE__ */ new Map();
	terminal = !1;
};
function ce(e) {
	return e.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}
function le() {
	let e = new se();
	for (let t of ae("politics.txt").toString("utf8").split(/\r?\n/)) {
		let n = ce(t);
		if (!n) continue;
		let r = e;
		for (let e of n) {
			let t = r.next.get(e);
			t || (t = new se(), r.next.set(e, t)), r = t;
		}
		r.terminal = !0;
	}
	if (!e.next.size) throw Error("政治词库为空");
	return e;
}
function ue() {
	let e;
	return function(t) {
		if (!t) return t;
		let n = e ??= le(), r = Array.from(t), i = [], a = [];
		for (let e = 0; e < r.length; e++) for (let t of ce(r[e])) i.push(t), a.push(e);
		for (let e = 0; e < i.length; e++) {
			let t = n, o = -1;
			for (let n = e; n < i.length && (t = t.next.get(i[n])); n++) t.terminal && (o = a[n]);
			for (let t = a[e]; t <= o; t++) r[t] !== "\n" && r[t] !== "\r" && (r[t] = "*");
		}
		return r.join("");
	};
}
function de(e, t) {
	function n(e) {
		return {
			...e,
			id: t(e.id),
			name: t(e.name),
			handle: t(e.handle),
			date: Number.isFinite(Date.parse(e.date)) ? e.date : t(e.date),
			replyingTo: e.replyingTo && t(e.replyingTo),
			blocks: e.blocks.map((e) => "text" in e ? {
				...e,
				text: t(e.text)
			} : e),
			quote: e.quote && n(e.quote)
		};
	}
	return {
		posts: e.posts.map(n),
		missing: e.missing && t(e.missing)
	};
}
// node_modules/qrcode-generator/dist/qrcode.mjs
var U = function(e, t) {
	let n = e, r = et[t], i = null, a = 0, o = null, s = [], c = {}, l = function(e, t) {
		a = n * 4 + 17, i = function(e) {
			let t = Array(e);
			for (let n = 0; n < e; n += 1) {
				t[n] = Array(e);
				for (let r = 0; r < e; r += 1) t[n][r] = null;
			}
			return t;
		}(a), u(0, 0), u(a - 7, 0), u(0, a - 7), p(), f(), h(e, t), n >= 7 && m(e), o ??= v(n, r, s), g(o, t);
	}, u = function(e, t) {
		for (let n = -1; n <= 7; n += 1) if (!(e + n <= -1 || a <= e + n)) for (let r = -1; r <= 7; r += 1) t + r <= -1 || a <= t + r || (0 <= n && n <= 6 && (r == 0 || r == 6) || 0 <= r && r <= 6 && (n == 0 || n == 6) || 2 <= n && n <= 4 && 2 <= r && r <= 4 ? i[e + n][t + r] = !0 : i[e + n][t + r] = !1);
	}, d = function() {
		let e = 0, t = 0;
		for (let n = 0; n < 8; n += 1) {
			l(!0, n);
			let r = K.getLostPoint(c);
			(n == 0 || e > r) && (e = r, t = n);
		}
		return t;
	}, f = function() {
		for (let e = 8; e < a - 8; e += 1) i[e][6] ?? (i[e][6] = e % 2 == 0);
		for (let e = 8; e < a - 8; e += 1) i[6][e] ?? (i[6][e] = e % 2 == 0);
	}, p = function() {
		let e = K.getPatternPosition(n);
		for (let t = 0; t < e.length; t += 1) for (let n = 0; n < e.length; n += 1) {
			let r = e[t], a = e[n];
			if (i[r][a] == null) for (let e = -2; e <= 2; e += 1) for (let t = -2; t <= 2; t += 1) e == -2 || e == 2 || t == -2 || t == 2 || e == 0 && t == 0 ? i[r + e][a + t] = !0 : i[r + e][a + t] = !1;
		}
	}, m = function(e) {
		let t = K.getBCHTypeNumber(n);
		for (let n = 0; n < 18; n += 1) {
			let r = !e && (t >> n & 1) == 1;
			i[Math.floor(n / 3)][n % 3 + a - 8 - 3] = r;
		}
		for (let n = 0; n < 18; n += 1) {
			let r = !e && (t >> n & 1) == 1;
			i[n % 3 + a - 8 - 3][Math.floor(n / 3)] = r;
		}
	}, h = function(e, t) {
		let n = r << 3 | t, o = K.getBCHTypeInfo(n);
		for (let t = 0; t < 15; t += 1) {
			let n = !e && (o >> t & 1) == 1;
			t < 6 ? i[t][8] = n : t < 8 ? i[t + 1][8] = n : i[a - 15 + t][8] = n;
		}
		for (let t = 0; t < 15; t += 1) {
			let n = !e && (o >> t & 1) == 1;
			t < 8 ? i[8][a - t - 1] = n : t < 9 ? i[8][15 - t - 1 + 1] = n : i[8][15 - t - 1] = n;
		}
		i[a - 8][8] = !e;
	}, g = function(e, t) {
		let n = -1, r = a - 1, o = 7, s = 0, c = K.getMaskFunction(t);
		for (let t = a - 1; t > 0; t -= 2) for (t == 6 && --t;;) {
			for (let n = 0; n < 2; n += 1) if (i[r][t - n] == null) {
				let a = !1;
				s < e.length && (a = (e[s] >>> o & 1) == 1), c(r, t - n) && (a = !a), i[r][t - n] = a, --o == -1 && (s += 1, o = 7);
			}
			if ((r += n) < 0 || a <= r) {
				r -= n, n = -n;
				break;
			}
		}
	}, _ = function(e, t) {
		let n = 0, r = 0, i = 0, a = Array(t.length), o = Array(t.length);
		for (let s = 0; s < t.length; s += 1) {
			let c = t[s].dataCount, l = t[s].totalCount - c;
			r = Math.max(r, c), i = Math.max(i, l), a[s] = Array(c);
			for (let t = 0; t < a[s].length; t += 1) a[s][t] = 255 & e.getBuffer()[t + n];
			n += c;
			let u = K.getErrorCorrectPolynomial(l), d = J(a[s], u.getLength() - 1).mod(u);
			o[s] = Array(u.getLength() - 1);
			for (let e = 0; e < o[s].length; e += 1) {
				let t = e + d.getLength() - o[s].length;
				o[s][e] = t >= 0 ? d.getAt(t) : 0;
			}
		}
		let s = 0;
		for (let e = 0; e < t.length; e += 1) s += t[e].totalCount;
		let c = Array(s), l = 0;
		for (let e = 0; e < r; e += 1) for (let n = 0; n < t.length; n += 1) e < a[n].length && (c[l] = a[n][e], l += 1);
		for (let e = 0; e < i; e += 1) for (let n = 0; n < t.length; n += 1) e < o[n].length && (c[l] = o[n][e], l += 1);
		return c;
	}, v = function(e, t, n) {
		let r = tt.getRSBlocks(e, t), i = nt();
		for (let t = 0; t < n.length; t += 1) {
			let r = n[t];
			i.put(r.getMode(), 4), i.put(r.getLength(), K.getLengthInBits(r.getMode(), e)), r.write(i);
		}
		let a = 0;
		for (let e = 0; e < r.length; e += 1) a += r[e].dataCount;
		if (i.getLengthInBits() > a * 8) throw "code length overflow. (" + i.getLengthInBits() + ">" + a * 8 + ")";
		for (i.getLengthInBits() + 4 <= a * 8 && i.put(0, 4); i.getLengthInBits() % 8 != 0;) i.putBit(!1);
		for (; !(i.getLengthInBits() >= a * 8 || (i.put(236, 8), i.getLengthInBits() >= a * 8));) i.put(17, 8);
		return _(i, r);
	};
	c.addData = function(e, t) {
		t ||= "Byte";
		let n = null;
		switch (t) {
			case "Numeric":
				n = rt(e);
				break;
			case "Alphanumeric":
				n = it(e);
				break;
			case "Byte":
				n = at(e);
				break;
			case "Kanji":
				n = ot(e);
				break;
			default: throw "mode:" + t;
		}
		s.push(n), o = null;
	}, c.isDark = function(e, t) {
		if (e < 0 || a <= e || t < 0 || a <= t) throw e + "," + t;
		return i[e][t];
	}, c.getModuleCount = function() {
		return a;
	}, c.make = function() {
		if (n < 1) {
			let e = 1;
			for (; e < 40; e++) {
				let t = tt.getRSBlocks(e, r), n = nt();
				for (let t = 0; t < s.length; t++) {
					let r = s[t];
					n.put(r.getMode(), 4), n.put(r.getLength(), K.getLengthInBits(r.getMode(), e)), r.write(n);
				}
				let i = 0;
				for (let e = 0; e < t.length; e++) i += t[e].dataCount;
				if (n.getLengthInBits() <= i * 8) break;
			}
			n = e;
		}
		l(!1, d());
	}, c.createTableTag = function(e, t) {
		e ||= 2, t = t === void 0 ? e * 4 : t;
		let n = "";
		n += "<table style=\"", n += " border-width: 0px; border-style: none;", n += " border-collapse: collapse;", n += " padding: 0px; margin: " + t + "px;", n += "\">", n += "<tbody>";
		for (let t = 0; t < c.getModuleCount(); t += 1) {
			n += "<tr>";
			for (let r = 0; r < c.getModuleCount(); r += 1) n += "<td style=\"", n += " border-width: 0px; border-style: none;", n += " border-collapse: collapse;", n += " padding: 0px; margin: 0px;", n += " width: " + e + "px;", n += " height: " + e + "px;", n += " background-color: ", n += c.isDark(t, r) ? "#000000" : "#ffffff", n += ";", n += "\"/>";
			n += "</tr>";
		}
		return n += "</tbody>", n += "</table>";
	}, c.createSvgTag = function(e, t, n, r) {
		let i = {};
		typeof arguments[0] == "object" && (i = arguments[0], e = i.cellSize, t = i.margin, n = i.alt, r = i.title), e ||= 2, t = t === void 0 ? e * 4 : t, n = typeof n == "string" ? { text: n } : n || {}, n.text = n.text || null, n.id = n.text ? n.id || "qrcode-description" : null, r = typeof r == "string" ? { text: r } : r || {}, r.text = r.text || null, r.id = r.text ? r.id || "qrcode-title" : null;
		let a = c.getModuleCount() * e + t * 2, o, s, l, u, d = "", f;
		for (f = "l" + e + ",0 0," + e + " -" + e + ",0 0,-" + e + "z ", d += "<svg version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\"", d += i.scalable ? "" : " width=\"" + a + "px\" height=\"" + a + "px\"", d += " viewBox=\"0 0 " + a + " " + a + "\" ", d += " preserveAspectRatio=\"xMinYMin meet\"", d += r.text || n.text ? " role=\"img\" aria-labelledby=\"" + y([r.id, n.id].join(" ").trim()) + "\"" : "", d += ">", d += r.text ? "<title id=\"" + y(r.id) + "\">" + y(r.text) + "</title>" : "", d += n.text ? "<description id=\"" + y(n.id) + "\">" + y(n.text) + "</description>" : "", d += "<rect width=\"100%\" height=\"100%\" fill=\"white\" cx=\"0\" cy=\"0\"/>", d += "<path d=\"", l = 0; l < c.getModuleCount(); l += 1) for (u = l * e + t, o = 0; o < c.getModuleCount(); o += 1) c.isDark(l, o) && (s = o * e + t, d += "M" + s + "," + u + f);
		return d += "\" stroke=\"transparent\" fill=\"black\"/>", d += "</svg>";
	}, c.createDataURL = function(e, t) {
		e ||= 2, t = t === void 0 ? e * 4 : t;
		let n = c.getModuleCount() * e + t * 2, r = t, i = n - t;
		return dt(n, n, function(t, n) {
			if (r <= t && t < i && r <= n && n < i) {
				let i = Math.floor((t - r) / e), a = Math.floor((n - r) / e);
				return +!c.isDark(a, i);
			}
			return 1;
		});
	}, c.createImgTag = function(e, t, n) {
		e ||= 2, t = t === void 0 ? e * 4 : t;
		let r = c.getModuleCount() * e + t * 2, i = "";
		return i += "<img", i += " src=\"", i += c.createDataURL(e, t), i += "\"", i += " width=\"", i += r, i += "\"", i += " height=\"", i += r, i += "\"", n && (i += " alt=\"", i += y(n), i += "\""), i += "/>";
	};
	let y = function(e) {
		let t = "";
		for (let n = 0; n < e.length; n += 1) {
			let r = e.charAt(n);
			switch (r) {
				case "<":
					t += "&lt;";
					break;
				case ">":
					t += "&gt;";
					break;
				case "&":
					t += "&amp;";
					break;
				case "\"":
					t += "&quot;";
					break;
				default: t += r;
			}
		}
		return t;
	}, b = function(e) {
		e = e === void 0 ? 2 : e;
		let t = +c.getModuleCount() + e * 2, n = e, r = t - e, i, a, o, s, l, u = {
			"██": "█",
			"█ ": "▀",
			" █": "▄",
			"  ": " "
		}, d = {
			"██": "▀",
			"█ ": "▀",
			" █": " ",
			"  ": " "
		}, f = "";
		for (i = 0; i < t; i += 2) {
			for (o = Math.floor((i - n) / 1), s = Math.floor((i + 1 - n) / 1), a = 0; a < t; a += 1) l = "█", n <= a && a < r && n <= i && i < r && c.isDark(o, Math.floor((a - n) / 1)) && (l = " "), n <= a && a < r && n <= i + 1 && i + 1 < r && c.isDark(s, Math.floor((a - n) / 1)) ? l += " " : l += "█", f += e < 1 && i + 1 >= r ? d[l] : u[l];
			f += "\n";
		}
		return t % 2 && e > 0 ? f.substring(0, f.length - t - 1) + Array(t + 1).join("▀") : f.substring(0, f.length - 1);
	};
	return c.createASCII = function(e, t) {
		if ((e ||= 1) < 2) return b(t);
		--e, t = t === void 0 ? e * 2 : t;
		let n = c.getModuleCount() * e + t * 2, r = t, i = n - t, a, o, s, l, u = Array(e + 1).join("██"), d = Array(e + 1).join("  "), f = "", p = "";
		for (a = 0; a < n; a += 1) {
			for (s = Math.floor((a - r) / e), p = "", o = 0; o < n; o += 1) l = 1, r <= o && o < i && r <= a && a < i && c.isDark(s, Math.floor((o - r) / e)) && (l = 0), p += l ? u : d;
			for (s = 0; s < e; s += 1) f += p + "\n";
		}
		return f.substring(0, f.length - 1);
	}, c.renderTo2dContext = function(e, t) {
		t ||= 2;
		let n = c.getModuleCount();
		for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) e.fillStyle = c.isDark(r, i) ? "black" : "white", e.fillRect(i * t, r * t, t, t);
	}, c;
};
U.stringToBytes = function(e) {
	let t = [];
	for (let n = 0; n < e.length; n += 1) {
		let r = e.charCodeAt(n);
		t.push(r & 255);
	}
	return t;
}, U.createStringToBytes = function(e, t) {
	let n = function() {
		let n = lt(e), r = function() {
			let e = n.read();
			if (e == -1) throw "eof";
			return e;
		}, i = 0, a = {};
		for (;;) {
			let e = n.read();
			if (e == -1) break;
			let t = r(), o = r(), s = r(), c = String.fromCharCode(e << 8 | t);
			a[c] = o << 8 | s, i += 1;
		}
		if (i != t) throw i + " != " + t;
		return a;
	}();
	return function(e) {
		let t = [];
		for (let r = 0; r < e.length; r += 1) {
			let i = e.charCodeAt(r);
			if (i < 128) t.push(i);
			else {
				let i = n[e.charAt(r)];
				typeof i == "number" ? (i & 255) == i ? t.push(i) : (t.push(i >>> 8), t.push(i & 255)) : t.push(63);
			}
		}
		return t;
	};
};
var W = {
	MODE_NUMBER: 1,
	MODE_ALPHA_NUM: 2,
	MODE_8BIT_BYTE: 4,
	MODE_KANJI: 8
}, et = {
	L: 1,
	M: 0,
	Q: 3,
	H: 2
}, G = {
	PATTERN000: 0,
	PATTERN001: 1,
	PATTERN010: 2,
	PATTERN011: 3,
	PATTERN100: 4,
	PATTERN101: 5,
	PATTERN110: 6,
	PATTERN111: 7
}, K = function() {
	let e = [
		[],
		[6, 18],
		[6, 22],
		[6, 26],
		[6, 30],
		[6, 34],
		[
			6,
			22,
			38
		],
		[
			6,
			24,
			42
		],
		[
			6,
			26,
			46
		],
		[
			6,
			28,
			50
		],
		[
			6,
			30,
			54
		],
		[
			6,
			32,
			58
		],
		[
			6,
			34,
			62
		],
		[
			6,
			26,
			46,
			66
		],
		[
			6,
			26,
			48,
			70
		],
		[
			6,
			26,
			50,
			74
		],
		[
			6,
			30,
			54,
			78
		],
		[
			6,
			30,
			56,
			82
		],
		[
			6,
			30,
			58,
			86
		],
		[
			6,
			34,
			62,
			90
		],
		[
			6,
			28,
			50,
			72,
			94
		],
		[
			6,
			26,
			50,
			74,
			98
		],
		[
			6,
			30,
			54,
			78,
			102
		],
		[
			6,
			28,
			54,
			80,
			106
		],
		[
			6,
			32,
			58,
			84,
			110
		],
		[
			6,
			30,
			58,
			86,
			114
		],
		[
			6,
			34,
			62,
			90,
			118
		],
		[
			6,
			26,
			50,
			74,
			98,
			122
		],
		[
			6,
			30,
			54,
			78,
			102,
			126
		],
		[
			6,
			26,
			52,
			78,
			104,
			130
		],
		[
			6,
			30,
			56,
			82,
			108,
			134
		],
		[
			6,
			34,
			60,
			86,
			112,
			138
		],
		[
			6,
			30,
			58,
			86,
			114,
			142
		],
		[
			6,
			34,
			62,
			90,
			118,
			146
		],
		[
			6,
			30,
			54,
			78,
			102,
			126,
			150
		],
		[
			6,
			24,
			50,
			76,
			102,
			128,
			154
		],
		[
			6,
			28,
			54,
			80,
			106,
			132,
			158
		],
		[
			6,
			32,
			58,
			84,
			110,
			136,
			162
		],
		[
			6,
			26,
			54,
			82,
			110,
			138,
			166
		],
		[
			6,
			30,
			58,
			86,
			114,
			142,
			170
		]
	], t = 1335, n = 7973, r = {}, i = function(e) {
		let t = 0;
		for (; e != 0;) t += 1, e >>>= 1;
		return t;
	};
	return r.getBCHTypeInfo = function(e) {
		let n = e << 10;
		for (; i(n) - i(t) >= 0;) n ^= t << i(n) - i(t);
		return (e << 10 | n) ^ 21522;
	}, r.getBCHTypeNumber = function(e) {
		let t = e << 12;
		for (; i(t) - i(n) >= 0;) t ^= n << i(t) - i(n);
		return e << 12 | t;
	}, r.getPatternPosition = function(t) {
		return e[t - 1];
	}, r.getMaskFunction = function(e) {
		switch (e) {
			case G.PATTERN000: return function(e, t) {
				return (e + t) % 2 == 0;
			};
			case G.PATTERN001: return function(e, t) {
				return e % 2 == 0;
			};
			case G.PATTERN010: return function(e, t) {
				return t % 3 == 0;
			};
			case G.PATTERN011: return function(e, t) {
				return (e + t) % 3 == 0;
			};
			case G.PATTERN100: return function(e, t) {
				return (Math.floor(e / 2) + Math.floor(t / 3)) % 2 == 0;
			};
			case G.PATTERN101: return function(e, t) {
				return e * t % 2 + e * t % 3 == 0;
			};
			case G.PATTERN110: return function(e, t) {
				return (e * t % 2 + e * t % 3) % 2 == 0;
			};
			case G.PATTERN111: return function(e, t) {
				return (e * t % 3 + (e + t) % 2) % 2 == 0;
			};
			default: throw "bad maskPattern:" + e;
		}
	}, r.getErrorCorrectPolynomial = function(e) {
		let t = J([1], 0);
		for (let n = 0; n < e; n += 1) t = t.multiply(J([1, q.gexp(n)], 0));
		return t;
	}, r.getLengthInBits = function(e, t) {
		if (1 <= t && t < 10) switch (e) {
			case W.MODE_NUMBER: return 10;
			case W.MODE_ALPHA_NUM: return 9;
			case W.MODE_8BIT_BYTE:
			case W.MODE_KANJI: return 8;
			default: throw "mode:" + e;
		}
		else if (t < 27) switch (e) {
			case W.MODE_NUMBER: return 12;
			case W.MODE_ALPHA_NUM: return 11;
			case W.MODE_8BIT_BYTE: return 16;
			case W.MODE_KANJI: return 10;
			default: throw "mode:" + e;
		}
		else if (t < 41) switch (e) {
			case W.MODE_NUMBER: return 14;
			case W.MODE_ALPHA_NUM: return 13;
			case W.MODE_8BIT_BYTE: return 16;
			case W.MODE_KANJI: return 12;
			default: throw "mode:" + e;
		}
		else throw "type:" + t;
	}, r.getLostPoint = function(e) {
		let t = e.getModuleCount(), n = 0;
		for (let r = 0; r < t; r += 1) for (let i = 0; i < t; i += 1) {
			let a = 0, o = e.isDark(r, i);
			for (let n = -1; n <= 1; n += 1) if (!(r + n < 0 || t <= r + n)) for (let s = -1; s <= 1; s += 1) i + s < 0 || t <= i + s || (n != 0 || s != 0) && o == e.isDark(r + n, i + s) && (a += 1);
			a > 5 && (n += 3 + a - 5);
		}
		for (let r = 0; r < t - 1; r += 1) for (let i = 0; i < t - 1; i += 1) {
			let t = 0;
			e.isDark(r, i) && (t += 1), e.isDark(r + 1, i) && (t += 1), e.isDark(r, i + 1) && (t += 1), e.isDark(r + 1, i + 1) && (t += 1), (t == 0 || t == 4) && (n += 3);
		}
		for (let r = 0; r < t; r += 1) for (let i = 0; i < t - 6; i += 1) e.isDark(r, i) && !e.isDark(r, i + 1) && e.isDark(r, i + 2) && e.isDark(r, i + 3) && e.isDark(r, i + 4) && !e.isDark(r, i + 5) && e.isDark(r, i + 6) && (n += 40);
		for (let r = 0; r < t; r += 1) for (let i = 0; i < t - 6; i += 1) e.isDark(i, r) && !e.isDark(i + 1, r) && e.isDark(i + 2, r) && e.isDark(i + 3, r) && e.isDark(i + 4, r) && !e.isDark(i + 5, r) && e.isDark(i + 6, r) && (n += 40);
		let r = 0;
		for (let n = 0; n < t; n += 1) for (let i = 0; i < t; i += 1) e.isDark(i, n) && (r += 1);
		let i = Math.abs(100 * r / t / t - 50) / 5;
		return n += i * 10;
	}, r;
}(), q = function() {
	let e = Array(256), t = Array(256);
	for (let t = 0; t < 8; t += 1) e[t] = 1 << t;
	for (let t = 8; t < 256; t += 1) e[t] = e[t - 4] ^ e[t - 5] ^ e[t - 6] ^ e[t - 8];
	for (let n = 0; n < 255; n += 1) t[e[n]] = n;
	let n = {};
	return n.glog = function(e) {
		if (e < 1) throw "glog(" + e + ")";
		return t[e];
	}, n.gexp = function(t) {
		for (; t < 0;) t += 255;
		for (; t >= 256;) t -= 255;
		return e[t];
	}, n;
}(), J = function(e, t) {
	if (e.length === void 0) throw e.length + "/" + t;
	let n = function() {
		let n = 0;
		for (; n < e.length && e[n] == 0;) n += 1;
		let r = Array(e.length - n + t);
		for (let t = 0; t < e.length - n; t += 1) r[t] = e[t + n];
		return r;
	}(), r = {};
	return r.getAt = function(e) {
		return n[e];
	}, r.getLength = function() {
		return n.length;
	}, r.multiply = function(e) {
		let t = Array(r.getLength() + e.getLength() - 1);
		for (let n = 0; n < r.getLength(); n += 1) for (let i = 0; i < e.getLength(); i += 1) t[n + i] ^= q.gexp(q.glog(r.getAt(n)) + q.glog(e.getAt(i)));
		return J(t, 0);
	}, r.mod = function(e) {
		if (r.getLength() - e.getLength() < 0) return r;
		let t = q.glog(r.getAt(0)) - q.glog(e.getAt(0)), n = Array(r.getLength());
		for (let e = 0; e < r.getLength(); e += 1) n[e] = r.getAt(e);
		for (let r = 0; r < e.getLength(); r += 1) n[r] ^= q.gexp(q.glog(e.getAt(r)) + t);
		return J(n, 0).mod(e);
	}, r;
}, tt = function() {
	let e = [
		[
			1,
			26,
			19
		],
		[
			1,
			26,
			16
		],
		[
			1,
			26,
			13
		],
		[
			1,
			26,
			9
		],
		[
			1,
			44,
			34
		],
		[
			1,
			44,
			28
		],
		[
			1,
			44,
			22
		],
		[
			1,
			44,
			16
		],
		[
			1,
			70,
			55
		],
		[
			1,
			70,
			44
		],
		[
			2,
			35,
			17
		],
		[
			2,
			35,
			13
		],
		[
			1,
			100,
			80
		],
		[
			2,
			50,
			32
		],
		[
			2,
			50,
			24
		],
		[
			4,
			25,
			9
		],
		[
			1,
			134,
			108
		],
		[
			2,
			67,
			43
		],
		[
			2,
			33,
			15,
			2,
			34,
			16
		],
		[
			2,
			33,
			11,
			2,
			34,
			12
		],
		[
			2,
			86,
			68
		],
		[
			4,
			43,
			27
		],
		[
			4,
			43,
			19
		],
		[
			4,
			43,
			15
		],
		[
			2,
			98,
			78
		],
		[
			4,
			49,
			31
		],
		[
			2,
			32,
			14,
			4,
			33,
			15
		],
		[
			4,
			39,
			13,
			1,
			40,
			14
		],
		[
			2,
			121,
			97
		],
		[
			2,
			60,
			38,
			2,
			61,
			39
		],
		[
			4,
			40,
			18,
			2,
			41,
			19
		],
		[
			4,
			40,
			14,
			2,
			41,
			15
		],
		[
			2,
			146,
			116
		],
		[
			3,
			58,
			36,
			2,
			59,
			37
		],
		[
			4,
			36,
			16,
			4,
			37,
			17
		],
		[
			4,
			36,
			12,
			4,
			37,
			13
		],
		[
			2,
			86,
			68,
			2,
			87,
			69
		],
		[
			4,
			69,
			43,
			1,
			70,
			44
		],
		[
			6,
			43,
			19,
			2,
			44,
			20
		],
		[
			6,
			43,
			15,
			2,
			44,
			16
		],
		[
			4,
			101,
			81
		],
		[
			1,
			80,
			50,
			4,
			81,
			51
		],
		[
			4,
			50,
			22,
			4,
			51,
			23
		],
		[
			3,
			36,
			12,
			8,
			37,
			13
		],
		[
			2,
			116,
			92,
			2,
			117,
			93
		],
		[
			6,
			58,
			36,
			2,
			59,
			37
		],
		[
			4,
			46,
			20,
			6,
			47,
			21
		],
		[
			7,
			42,
			14,
			4,
			43,
			15
		],
		[
			4,
			133,
			107
		],
		[
			8,
			59,
			37,
			1,
			60,
			38
		],
		[
			8,
			44,
			20,
			4,
			45,
			21
		],
		[
			12,
			33,
			11,
			4,
			34,
			12
		],
		[
			3,
			145,
			115,
			1,
			146,
			116
		],
		[
			4,
			64,
			40,
			5,
			65,
			41
		],
		[
			11,
			36,
			16,
			5,
			37,
			17
		],
		[
			11,
			36,
			12,
			5,
			37,
			13
		],
		[
			5,
			109,
			87,
			1,
			110,
			88
		],
		[
			5,
			65,
			41,
			5,
			66,
			42
		],
		[
			5,
			54,
			24,
			7,
			55,
			25
		],
		[
			11,
			36,
			12,
			7,
			37,
			13
		],
		[
			5,
			122,
			98,
			1,
			123,
			99
		],
		[
			7,
			73,
			45,
			3,
			74,
			46
		],
		[
			15,
			43,
			19,
			2,
			44,
			20
		],
		[
			3,
			45,
			15,
			13,
			46,
			16
		],
		[
			1,
			135,
			107,
			5,
			136,
			108
		],
		[
			10,
			74,
			46,
			1,
			75,
			47
		],
		[
			1,
			50,
			22,
			15,
			51,
			23
		],
		[
			2,
			42,
			14,
			17,
			43,
			15
		],
		[
			5,
			150,
			120,
			1,
			151,
			121
		],
		[
			9,
			69,
			43,
			4,
			70,
			44
		],
		[
			17,
			50,
			22,
			1,
			51,
			23
		],
		[
			2,
			42,
			14,
			19,
			43,
			15
		],
		[
			3,
			141,
			113,
			4,
			142,
			114
		],
		[
			3,
			70,
			44,
			11,
			71,
			45
		],
		[
			17,
			47,
			21,
			4,
			48,
			22
		],
		[
			9,
			39,
			13,
			16,
			40,
			14
		],
		[
			3,
			135,
			107,
			5,
			136,
			108
		],
		[
			3,
			67,
			41,
			13,
			68,
			42
		],
		[
			15,
			54,
			24,
			5,
			55,
			25
		],
		[
			15,
			43,
			15,
			10,
			44,
			16
		],
		[
			4,
			144,
			116,
			4,
			145,
			117
		],
		[
			17,
			68,
			42
		],
		[
			17,
			50,
			22,
			6,
			51,
			23
		],
		[
			19,
			46,
			16,
			6,
			47,
			17
		],
		[
			2,
			139,
			111,
			7,
			140,
			112
		],
		[
			17,
			74,
			46
		],
		[
			7,
			54,
			24,
			16,
			55,
			25
		],
		[
			34,
			37,
			13
		],
		[
			4,
			151,
			121,
			5,
			152,
			122
		],
		[
			4,
			75,
			47,
			14,
			76,
			48
		],
		[
			11,
			54,
			24,
			14,
			55,
			25
		],
		[
			16,
			45,
			15,
			14,
			46,
			16
		],
		[
			6,
			147,
			117,
			4,
			148,
			118
		],
		[
			6,
			73,
			45,
			14,
			74,
			46
		],
		[
			11,
			54,
			24,
			16,
			55,
			25
		],
		[
			30,
			46,
			16,
			2,
			47,
			17
		],
		[
			8,
			132,
			106,
			4,
			133,
			107
		],
		[
			8,
			75,
			47,
			13,
			76,
			48
		],
		[
			7,
			54,
			24,
			22,
			55,
			25
		],
		[
			22,
			45,
			15,
			13,
			46,
			16
		],
		[
			10,
			142,
			114,
			2,
			143,
			115
		],
		[
			19,
			74,
			46,
			4,
			75,
			47
		],
		[
			28,
			50,
			22,
			6,
			51,
			23
		],
		[
			33,
			46,
			16,
			4,
			47,
			17
		],
		[
			8,
			152,
			122,
			4,
			153,
			123
		],
		[
			22,
			73,
			45,
			3,
			74,
			46
		],
		[
			8,
			53,
			23,
			26,
			54,
			24
		],
		[
			12,
			45,
			15,
			28,
			46,
			16
		],
		[
			3,
			147,
			117,
			10,
			148,
			118
		],
		[
			3,
			73,
			45,
			23,
			74,
			46
		],
		[
			4,
			54,
			24,
			31,
			55,
			25
		],
		[
			11,
			45,
			15,
			31,
			46,
			16
		],
		[
			7,
			146,
			116,
			7,
			147,
			117
		],
		[
			21,
			73,
			45,
			7,
			74,
			46
		],
		[
			1,
			53,
			23,
			37,
			54,
			24
		],
		[
			19,
			45,
			15,
			26,
			46,
			16
		],
		[
			5,
			145,
			115,
			10,
			146,
			116
		],
		[
			19,
			75,
			47,
			10,
			76,
			48
		],
		[
			15,
			54,
			24,
			25,
			55,
			25
		],
		[
			23,
			45,
			15,
			25,
			46,
			16
		],
		[
			13,
			145,
			115,
			3,
			146,
			116
		],
		[
			2,
			74,
			46,
			29,
			75,
			47
		],
		[
			42,
			54,
			24,
			1,
			55,
			25
		],
		[
			23,
			45,
			15,
			28,
			46,
			16
		],
		[
			17,
			145,
			115
		],
		[
			10,
			74,
			46,
			23,
			75,
			47
		],
		[
			10,
			54,
			24,
			35,
			55,
			25
		],
		[
			19,
			45,
			15,
			35,
			46,
			16
		],
		[
			17,
			145,
			115,
			1,
			146,
			116
		],
		[
			14,
			74,
			46,
			21,
			75,
			47
		],
		[
			29,
			54,
			24,
			19,
			55,
			25
		],
		[
			11,
			45,
			15,
			46,
			46,
			16
		],
		[
			13,
			145,
			115,
			6,
			146,
			116
		],
		[
			14,
			74,
			46,
			23,
			75,
			47
		],
		[
			44,
			54,
			24,
			7,
			55,
			25
		],
		[
			59,
			46,
			16,
			1,
			47,
			17
		],
		[
			12,
			151,
			121,
			7,
			152,
			122
		],
		[
			12,
			75,
			47,
			26,
			76,
			48
		],
		[
			39,
			54,
			24,
			14,
			55,
			25
		],
		[
			22,
			45,
			15,
			41,
			46,
			16
		],
		[
			6,
			151,
			121,
			14,
			152,
			122
		],
		[
			6,
			75,
			47,
			34,
			76,
			48
		],
		[
			46,
			54,
			24,
			10,
			55,
			25
		],
		[
			2,
			45,
			15,
			64,
			46,
			16
		],
		[
			17,
			152,
			122,
			4,
			153,
			123
		],
		[
			29,
			74,
			46,
			14,
			75,
			47
		],
		[
			49,
			54,
			24,
			10,
			55,
			25
		],
		[
			24,
			45,
			15,
			46,
			46,
			16
		],
		[
			4,
			152,
			122,
			18,
			153,
			123
		],
		[
			13,
			74,
			46,
			32,
			75,
			47
		],
		[
			48,
			54,
			24,
			14,
			55,
			25
		],
		[
			42,
			45,
			15,
			32,
			46,
			16
		],
		[
			20,
			147,
			117,
			4,
			148,
			118
		],
		[
			40,
			75,
			47,
			7,
			76,
			48
		],
		[
			43,
			54,
			24,
			22,
			55,
			25
		],
		[
			10,
			45,
			15,
			67,
			46,
			16
		],
		[
			19,
			148,
			118,
			6,
			149,
			119
		],
		[
			18,
			75,
			47,
			31,
			76,
			48
		],
		[
			34,
			54,
			24,
			34,
			55,
			25
		],
		[
			20,
			45,
			15,
			61,
			46,
			16
		]
	], t = function(e, t) {
		let n = {};
		return n.totalCount = e, n.dataCount = t, n;
	}, n = {}, r = function(t, n) {
		switch (n) {
			case et.L: return e[(t - 1) * 4 + 0];
			case et.M: return e[(t - 1) * 4 + 1];
			case et.Q: return e[(t - 1) * 4 + 2];
			case et.H: return e[(t - 1) * 4 + 3];
		}
	};
	return n.getRSBlocks = function(e, n) {
		let i = r(e, n);
		if (i === void 0) throw "bad rs block @ typeNumber:" + e + "/errorCorrectionLevel:" + n;
		let a = i.length / 3, o = [];
		for (let e = 0; e < a; e += 1) {
			let n = i[e * 3 + 0], r = i[e * 3 + 1], a = i[e * 3 + 2];
			for (let e = 0; e < n; e += 1) o.push(t(r, a));
		}
		return o;
	}, n;
}(), nt = function() {
	let e = [], t = 0, n = {};
	return n.getBuffer = function() {
		return e;
	}, n.getAt = function(t) {
		let n = Math.floor(t / 8);
		return (e[n] >>> 7 - t % 8 & 1) == 1;
	}, n.put = function(e, t) {
		for (let r = 0; r < t; r += 1) n.putBit((e >>> t - r - 1 & 1) == 1);
	}, n.getLengthInBits = function() {
		return t;
	}, n.putBit = function(n) {
		let r = Math.floor(t / 8);
		e.length <= r && e.push(0), n && (e[r] |= 128 >>> t % 8), t += 1;
	}, n;
}, rt = function(e) {
	let t = W.MODE_NUMBER, n = e, r = {};
	r.getMode = function() {
		return t;
	}, r.getLength = function(e) {
		return n.length;
	}, r.write = function(e) {
		let t = n, r = 0;
		for (; r + 2 < t.length;) e.put(i(t.substring(r, r + 3)), 10), r += 3;
		r < t.length && (t.length - r == 1 ? e.put(i(t.substring(r, r + 1)), 4) : t.length - r == 2 && e.put(i(t.substring(r, r + 2)), 7));
	};
	let i = function(e) {
		let t = 0;
		for (let n = 0; n < e.length; n += 1) t = t * 10 + a(e.charAt(n));
		return t;
	}, a = function(e) {
		if ("0" <= e && e <= "9") return e.charCodeAt(0) - 48;
		throw "illegal char :" + e;
	};
	return r;
}, it = function(e) {
	let t = W.MODE_ALPHA_NUM, n = e, r = {};
	r.getMode = function() {
		return t;
	}, r.getLength = function(e) {
		return n.length;
	}, r.write = function(e) {
		let t = n, r = 0;
		for (; r + 1 < t.length;) e.put(i(t.charAt(r)) * 45 + i(t.charAt(r + 1)), 11), r += 2;
		r < t.length && e.put(i(t.charAt(r)), 6);
	};
	let i = function(e) {
		if ("0" <= e && e <= "9") return e.charCodeAt(0) - 48;
		if ("A" <= e && e <= "Z") return e.charCodeAt(0) - 65 + 10;
		switch (e) {
			case " ": return 36;
			case "$": return 37;
			case "%": return 38;
			case "*": return 39;
			case "+": return 40;
			case "-": return 41;
			case ".": return 42;
			case "/": return 43;
			case ":": return 44;
			default: throw "illegal char :" + e;
		}
	};
	return r;
}, at = function(e) {
	let t = W.MODE_8BIT_BYTE, n = U.stringToBytes(e), r = {};
	return r.getMode = function() {
		return t;
	}, r.getLength = function(e) {
		return n.length;
	}, r.write = function(e) {
		for (let t = 0; t < n.length; t += 1) e.put(n[t], 8);
	}, r;
}, ot = function(e) {
	let t = W.MODE_KANJI, n = U.stringToBytes;
	{
		let e = n("友");
		if (e.length != 2 || (e[0] << 8 | e[1]) != 38726) throw "sjis not supported.";
	}
	let r = n(e), i = {};
	return i.getMode = function() {
		return t;
	}, i.getLength = function(e) {
		return ~~(r.length / 2);
	}, i.write = function(e) {
		let t = r, n = 0;
		for (; n + 1 < t.length;) {
			let r = (255 & t[n]) << 8 | 255 & t[n + 1];
			if (33088 <= r && r <= 40956) r -= 33088;
			else if (57408 <= r && r <= 60351) r -= 49472;
			else throw "illegal char at " + (n + 1) + "/" + r;
			r = (r >>> 8 & 255) * 192 + (r & 255), e.put(r, 13), n += 2;
		}
		if (n < t.length) throw "illegal char at " + (n + 1);
	}, i;
}, st = function() {
	let e = [], t = {};
	return t.writeByte = function(t) {
		e.push(t & 255);
	}, t.writeShort = function(e) {
		t.writeByte(e), t.writeByte(e >>> 8);
	}, t.writeBytes = function(e, n, r) {
		n ||= 0, r ||= e.length;
		for (let i = 0; i < r; i += 1) t.writeByte(e[i + n]);
	}, t.writeString = function(e) {
		for (let n = 0; n < e.length; n += 1) t.writeByte(e.charCodeAt(n));
	}, t.toByteArray = function() {
		return e;
	}, t.toString = function() {
		let t = "";
		t += "[";
		for (let n = 0; n < e.length; n += 1) n > 0 && (t += ","), t += e[n];
		return t += "]";
	}, t;
}, ct = function() {
	let e = 0, t = 0, n = 0, r = "", i = {}, a = function(e) {
		r += String.fromCharCode(o(e & 63));
	}, o = function(e) {
		if (e < 0) throw "n:" + e;
		if (e < 26) return 65 + e;
		if (e < 52) return 97 + (e - 26);
		if (e < 62) return 48 + (e - 52);
		if (e == 62) return 43;
		if (e == 63) return 47;
		throw "n:" + e;
	};
	return i.writeByte = function(r) {
		for (e = e << 8 | r & 255, t += 8, n += 1; t >= 6;) a(e >>> t - 6), t -= 6;
	}, i.flush = function() {
		if (t > 0 && (a(e << 6 - t), e = 0, t = 0), n % 3 != 0) {
			let e = 3 - n % 3;
			for (let t = 0; t < e; t += 1) r += "=";
		}
	}, i.toString = function() {
		return r;
	}, i;
}, lt = function(e) {
	let t = e, n = 0, r = 0, i = 0, a = {};
	a.read = function() {
		for (; i < 8;) {
			if (n >= t.length) {
				if (i == 0) return -1;
				throw "unexpected end of file./" + i;
			}
			let e = t.charAt(n);
			if (n += 1, e == "=") return i = 0, -1;
			e.match(/^\s$/) || (r = r << 6 | o(e.charCodeAt(0)), i += 6);
		}
		let e = r >>> i - 8 & 255;
		return i -= 8, e;
	};
	let o = function(e) {
		if (65 <= e && e <= 90) return e - 65;
		if (97 <= e && e <= 122) return e - 97 + 26;
		if (48 <= e && e <= 57) return e - 48 + 52;
		if (e == 43) return 62;
		if (e == 47) return 63;
		throw "c:" + e;
	};
	return a;
}, ut = function(e, t) {
	let n = e, r = t, i = Array(e * t), a = {};
	a.setPixel = function(e, t, r) {
		i[t * n + e] = r;
	}, a.write = function(e) {
		e.writeString("GIF87a"), e.writeShort(n), e.writeShort(r), e.writeByte(128), e.writeByte(0), e.writeByte(0), e.writeByte(0), e.writeByte(0), e.writeByte(0), e.writeByte(255), e.writeByte(255), e.writeByte(255), e.writeString(","), e.writeShort(0), e.writeShort(0), e.writeShort(n), e.writeShort(r), e.writeByte(0);
		let t = s(2);
		e.writeByte(2);
		let i = 0;
		for (; t.length - i > 255;) e.writeByte(255), e.writeBytes(t, i, 255), i += 255;
		e.writeByte(t.length - i), e.writeBytes(t, i, t.length - i), e.writeByte(0), e.writeString(";");
	};
	let o = function(e) {
		let t = e, n = 0, r = 0, i = {};
		return i.write = function(e, i) {
			if (e >>> i) throw "length over";
			for (; n + i >= 8;) t.writeByte(255 & (e << n | r)), i -= 8 - n, e >>>= 8 - n, r = 0, n = 0;
			r = e << n | r, n += i;
		}, i.flush = function() {
			n > 0 && t.writeByte(r);
		}, i;
	}, s = function(e) {
		let t = 1 << e, n = (1 << e) + 1, r = e + 1, a = c();
		for (let e = 0; e < t; e += 1) a.add(String.fromCharCode(e));
		a.add(String.fromCharCode(t)), a.add(String.fromCharCode(n));
		let s = st(), l = o(s);
		l.write(t, r);
		let u = 0, d = String.fromCharCode(i[u]);
		for (u += 1; u < i.length;) {
			let e = String.fromCharCode(i[u]);
			u += 1, a.contains(d + e) ? d += e : (l.write(a.indexOf(d), r), a.size() < 4095 && (a.size() == 1 << r && (r += 1), a.add(d + e)), d = e);
		}
		return l.write(a.indexOf(d), r), l.write(n, r), l.flush(), s.toByteArray();
	}, c = function() {
		let e = {}, t = 0, n = {};
		return n.add = function(r) {
			if (n.contains(r)) throw "dup key:" + r;
			e[r] = t, t += 1;
		}, n.size = function() {
			return t;
		}, n.indexOf = function(t) {
			return e[t];
		}, n.contains = function(t) {
			return e[t] !== void 0;
		}, n;
	};
	return a;
}, dt = function(e, t, n) {
	let r = ut(e, t);
	for (let i = 0; i < t; i += 1) for (let t = 0; t < e; t += 1) r.setPixel(t, i, n(t, i));
	let i = st();
	r.write(i);
	let a = ct(), o = i.toByteArray();
	for (let e = 0; e < o.length; e += 1) a.writeByte(o[e]);
	return a.flush(), "data:image/gif;base64," + a;
};
U.stringToBytes;
// node_modules/image-size/dist/esm/types/bmp.js
var en = {
	validate: (e) => e.is(0, "BM"),
	calculate: (e) => ({
		height: Math.abs(e.i32le(22)),
		width: e.u32le(18)
	})
}, tn = 1, Y = 6, nn = 16;
function rn(e, t) {
	let n = e.u8(t);
	return n === 0 ? 256 : n;
}
function an(e, t) {
	let n = Y + t * nn;
	return {
		height: rn(e, n + 1),
		width: rn(e, n)
	};
}
var on = {
	validate(e) {
		let t = e.u16le(0), n = e.u16le(4);
		return t !== 0 || n === 0 ? !1 : e.u16le(2) === tn;
	},
	calculate(e) {
		let t = e.u16le(4);
		if (Y + t * nn > e.byteLength) throw TypeError("Invalid ICO");
		let n = an(e, 0);
		if (t === 1) return n;
		let r = [];
		for (let n = 0; n < t; n += 1) r.push(an(e, n));
		return {
			width: n.width,
			height: n.height,
			images: r
		};
	}
}, sn = 2, cn = {
	validate(e) {
		let t = e.u16le(0), n = e.u16le(4);
		return t !== 0 || n === 0 ? !1 : e.u16le(2) === sn;
	},
	calculate: (e) => on.calculate(e)
}, ln = {
	validate: (e) => e.u32le(0) === 542327876,
	calculate: (e) => ({
		height: e.u32le(12),
		width: e.u32le(16)
	})
}, un = {
	validate: (e) => e.is(0, "GIF8") && (e.u8(4) === 55 || e.u8(4) === 57) && e.u8(5) === 97,
	calculate: (e) => ({
		height: e.u16le(8),
		width: e.u16le(6)
	})
}, dn = 8, er = 16, tr = (e) => e.charCodeAt(0) << 24 | e.charCodeAt(1) << 16 | e.charCodeAt(2) << 8 | e.charCodeAt(3);
function nr(e, t, n) {
	let r = e.byteLength - t;
	if (r < dn) return;
	let i = e.u32be(t), a;
	if (i === 1) {
		if (r < er) return;
		let n = e.u64be(t + 8);
		if (n < BigInt(er) || n > BigInt(r)) return;
		a = Number(n);
	} else a = i === 0 ? r : i;
	if (!(r < a)) return {
		offset: t,
		size: a,
		matches: e.u32be(t + 4) === n
	};
}
function X(e, t, n) {
	let r = tr(t), i = n;
	for (; i < e.byteLength && !(e.byteLength - i < dn);) {
		let n = nr(e, i, r);
		if (!n) break;
		if (n.matches) return {
			name: t,
			offset: n.offset,
			size: n.size
		};
		i += Math.max(n.size, dn);
	}
}
// node_modules/image-size/dist/esm/types/heif.js
var rr = new Map(Object.keys({
	avif: "avif",
	avis: "avif",
	mif1: "heif",
	msf1: "heif",
	heic: "heic",
	heix: "heic",
	hevc: "heic",
	hevx: "heic"
}).map((e) => [tr(e), e])), ir = (e, t, n, r) => {
	if (t.size < 40) return;
	let i = e.u32be(t.offset + 8), a = e.u32be(t.offset + 12), o = e.u32be(t.offset + 16), s = e.u32be(t.offset + 20);
	if (a === 0 || s === 0) return;
	let c = Math.round(i / a), l = Math.round(o / s);
	if (!(c <= 0 || l <= 0) && !(c > n || l > r)) return {
		width: c,
		height: l
	};
}, ar = (e, t) => {
	let n = e ?? 0;
	return t === void 0 ? [
		1,
		8,
		3,
		6
	][n] : t === 0 ? [
		2,
		5,
		4,
		7
	][n] : [
		4,
		7,
		2,
		5
	][n];
}, or = (e, t) => {
	if (t) for (let n of e) {
		let e = t.get(n);
		if (e !== void 0) return e;
	}
}, sr = (e, t, n, r) => {
	if (!t || !n) return;
	let i = X(e, "ipma", r.offset + r.size);
	if (!i || i.offset + i.size > n.offset + n.size) return;
	let a = e.u8(i.offset + 11), o = e.u32be(i.offset + 12), s = i.offset + 16, c = /* @__PURE__ */ new Map();
	for (let t = 0; t < o && s < e.byteLength; t++) {
		if (s + 2 > e.byteLength) return;
		let t = a & 1 ? e.u32be(s) : e.u16be(s);
		if ((s += a & 1 ? 4 : 2) + 1 > e.byteLength) return;
		let n = e.u8(s);
		s += 1;
		let r = [];
		for (let t = 0; t < n && s < e.byteLength; t++) if (a & 1) {
			if (s + 2 > e.byteLength) return;
			r.push(e.u16be(s) & 32767), s += 2;
		} else r.push(e.u8(s) & 127), s += 1;
		c.set(t, r);
	}
	return c;
}, cr = (e) => {
	let t = /* @__PURE__ */ new Map();
	if (e) for (let n of e.values()) for (let e of n) t.has(e) || t.set(e, n);
	return (e) => t.get(e);
}, lr = (e, t) => {
	e.length > 0 && !e[e.length - 1] && (e[e.length - 1] = t);
}, ur = {
	validate(e) {
		if (!e.is(4, "ftyp")) return !1;
		let t = X(e, "ftyp", 0);
		return t ? rr.has(e.u32be(t.offset + 8)) : !1;
	},
	calculate(e) {
		let t = X(e, "meta", 0), n = t && X(e, "iprp", t.offset + 12), r = n && X(e, "ipco", n.offset + 8);
		if (!r) throw TypeError("Invalid HEIF, no ipco box found");
		let i = rr.get(e.u32be(8)), a = [], o = [], s = [], c = [], l = /* @__PURE__ */ new Map(), u = 1, d = r.offset + 8, f = r.offset + r.size, p, m, h, g, _ = 1;
		for (; d + 8 <= f;) {
			let t = e.u32be(d);
			if (t < 8 || d + t > f) break;
			if (e.is(d + 4, "ispe")) {
				if (t < 20) throw TypeError("Invalid HEIF");
				let n = e.u32be(d + 12), r = e.u32be(d + 16);
				u = ar(p, m);
				let i = {
					height: r,
					width: n
				};
				a.push(i), o.push(i), c.push(void 0), s.push(_), m = p = void 0;
			} else if (e.is(d + 4, "clap")) {
				let e = {
					offset: d,
					size: t
				};
				l.set(_, e), lr(c, e);
			} else if (e.is(d + 4, "irot")) {
				let t = e.u8(d + 8) & 3;
				p = t, (h ||= /* @__PURE__ */ new Map()).set(_, t);
			} else if (e.is(d + 4, "imir")) {
				let t = e.u8(d + 8) & 1;
				m = t, (g ||= /* @__PURE__ */ new Map()).set(_, t);
			}
			_++, d += t;
		}
		let v = sr(e, t, n, r), y = cr(v), b = t && X(e, "pitm", t.offset + 12), x = b ? e.u8(b.offset + 8) === 0 ? e.u16be(b.offset + 12) : e.u32be(b.offset + 12) : void 0, S = x === void 0 ? void 0 : v?.get(x);
		for (let t = 0; t < a.length; t++) {
			let n = y(s[t]), r = n ? or(n, l) : c[t], i = o[t];
			a[t] = r ? ir(e, r, i.width, i.height) ?? i : i;
		}
		if (S) {
			let e = or(S, h), t = or(S, g);
			(e !== void 0 || t !== void 0) && (u = ar(e, t));
		}
		if (a.length === 0) throw TypeError("Invalid HEIF, no sizes found");
		return {
			width: a[0].width,
			height: a[0].height,
			orientation: u,
			type: i,
			...a.length > 1 ? { images: a } : {}
		};
	}
}, dr = 8, ei = 4, ti = 4, ni = new Map(Object.entries({
	ICON: 32,
	"ICN#": 32,
	"icm#": 16,
	icm4: 16,
	icm8: 16,
	ic04: 16,
	ic05: 32,
	"ics#": 16,
	ics4: 16,
	ics8: 16,
	is32: 16,
	s8mk: 16,
	icp4: 16,
	icl4: 32,
	icl8: 32,
	il32: 32,
	l8mk: 32,
	icp5: 32,
	ic11: 32,
	"ich#": 48,
	ich4: 48,
	ich8: 48,
	ih32: 48,
	h8mk: 48,
	icp6: 64,
	ic12: 32,
	it32: 128,
	t8mk: 128,
	ic07: 128,
	ic08: 256,
	ic13: 256,
	ic09: 512,
	ic14: 512,
	ic10: 1024
}).map(([e, t]) => [tr(e), {
	size: t,
	type: e
}])), ri = {
	validate: (e) => e.is(0, "icns"),
	calculate(e) {
		let t = e.u32be(ei), n = dr, r = [];
		for (; n < t && n < e.byteLength;) {
			let t = n + ti;
			if (t + 4 > e.byteLength) throw TypeError("Invalid ICNS");
			let i = e.u32be(t);
			if (i < 8) throw TypeError("Invalid ICNS");
			let a = ni.get(e.u32be(n));
			if (a === void 0) throw TypeError("Invalid ICNS, unsupported icon type");
			r.push({
				width: a.size,
				height: a.size,
				type: a.type
			}), n += i;
		}
		if (r.length === 0) throw TypeError("Invalid ICNS, no sizes found");
		return {
			width: r[0].width,
			height: r[0].height,
			...r.length > 1 ? { images: r } : {}
		};
	}
}, ii = {
	validate: (e) => e.u32be(0) === 0xff4fff51,
	calculate: (e) => ({
		height: e.u32be(12),
		width: e.u32be(8)
	})
}, ai = {
	validate(e) {
		if (!e.is(4, "jP  ")) return !1;
		let t = X(e, "ftyp", 0);
		return t ? e.is(t.offset + 8, "jp2 ") : !1;
	},
	calculate(e) {
		let t = X(e, "jp2h", 0), n = t && X(e, "ihdr", t.offset + 8);
		if (n) return {
			height: e.u32be(n.offset + 8),
			width: e.u32be(n.offset + 12)
		};
		throw TypeError("Unsupported JPEG 2000 format");
	}
}, oi = { ORIENTATION: 274 }, si = {
	BYTE: 1,
	ASCII: 2,
	SHORT: 3,
	LONG: 4,
	RATIONAL: 5
}, ci = (e, t = 0, n = Object.values(oi)) => {
	let r = e.is(t, "II");
	if (!r && !e.is(t, "MM") || t + 8 > e.byteLength) return;
	let i = e.getUint32(t + 4, r);
	if (t + i + 2 > e.byteLength) return;
	let a = e.getUint16(t + i, r), o = t + i + 2;
	if (o + a * 12 > e.byteLength) return;
	let s = {};
	for (let t = 0; t < a; t++) {
		let i = o + t * 12, a = e.getUint16(i, r);
		if (!n.includes(a)) continue;
		let c = e.getUint16(i + 2, r);
		(c === si.SHORT || c === si.LONG) && e.getUint32(i + 4, r) === 1 && (s[a] = c === si.SHORT ? e.getUint16(i + 8, r) : e.getUint32(i + 8, r));
	}
	return {
		byteOrder: r ? "little-endian" : "big-endian",
		tags: s
	};
}, li = (e, t = 0) => ci(e, t)?.tags[oi.ORIENTATION], ui = new TextDecoder(), di = class e extends DataView {
	static from(t) {
		return new e(t.buffer, t.byteOffset, t.length);
	}
	bytes() {
		return new Uint8Array(this.buffer, this.byteOffset, this.byteLength);
	}
	utf8(e = 0, t = this.byteLength) {
		let n = Math.max(0, Math.min(e, this.byteLength)), r = Math.max(0, Math.min(t, this.byteLength) - n);
		return ui.decode(new DataView(this.buffer, this.byteOffset + n, r));
	}
	hex(e = 0, t = this.byteLength) {
		let n = "";
		for (let r = e; r < Math.min(t, this.byteLength); r++) n += this.getUint8(r).toString(16).padStart(2, "0");
		return n;
	}
	is(e, t) {
		if (e < 0 || e + t.length > this.byteLength) return !1;
		for (let n = 0; n < t.length; n++) if (this.getUint8(e + n) !== t.charCodeAt(n)) return !1;
		return !0;
	}
	u8(e) {
		return this.getUint8(e);
	}
	i16le(e) {
		return this.getInt16(e, !0);
	}
	u16be(e) {
		return this.getUint16(e, !1);
	}
	u16le(e) {
		return this.getUint16(e, !0);
	}
	u24le(e) {
		return this.getUint16(e, !0) + (this.getUint8(e + 2) << 16);
	}
	i32le(e) {
		return this.getInt32(e, !0);
	}
	u32be(e) {
		return this.getUint32(e, !1);
	}
	u32le(e) {
		return this.getUint32(e, !0);
	}
	u64be(e) {
		return this.getBigUint64(e, !1);
	}
	u64le(e) {
		return this.getBigUint64(e, !0);
	}
}, ea = "Exif", ta = 2, na = 6, ra = 19789, ia = 18761;
function aa(e, t, n) {
	let r = new di(e.buffer, e.byteOffset + t + ta, n - ta), i = r.u16be(na);
	if (i === ra || i === ia) return li(r, na);
}
var oa = {
	validate: (e) => e.u16be(0) === 65496,
	calculate(e) {
		let t = e.byteLength >= 10 && e.u8(2) === 255 ? e.u8(3) : void 0;
		if (t === 192 || t === 193 || t === 194) return {
			height: e.u16be(7),
			width: e.u16be(9)
		};
		let n = 4, r, i;
		for (; n < e.byteLength;) {
			let t = e.u16be(n);
			if (n + t > e.byteLength) throw TypeError("Invalid JPG, exceeded buffer limits");
			if (n + t + 9 > e.byteLength) throw TypeError("Invalid JPG, no size found");
			if (e.u8(n + t) !== 255) n += 1;
			else {
				if (e.is(n + 2, ea) && (r = aa(e, n, t)), (i = e.u8(n + t + 1)) === 192 || i === 193 || i === 194) {
					let i = e.u16be(n + t + 5), a = e.u16be(n + t + 7);
					return r ? {
						height: i,
						orientation: r,
						width: a
					} : {
						height: i,
						width: a
					};
				}
				n += t + 2;
			}
		}
		throw TypeError("Invalid JPG, no size found");
	}
}, sa = class {
	input;
	endianness;
	byteOffset = 2;
	bitOffset = 0;
	constructor(e, t) {
		this.input = e, this.endianness = t;
	}
	getBits(e = 1) {
		let t = 0, n = 0;
		for (; n < e;) {
			if (this.byteOffset >= this.input.length) throw RangeError("Reached end of input");
			let r = this.input[this.byteOffset], i = 8 - this.bitOffset, a = Math.min(e - n, i);
			if (this.endianness === "little-endian") {
				let e = (1 << a) - 1, i = r >> this.bitOffset & e;
				t |= i << n;
			} else {
				let e = (r & (1 << a) - 1 << 8 - this.bitOffset - a) >> 8 - this.bitOffset - a;
				t = t << a | e;
			}
			n += a, this.bitOffset += a, this.bitOffset === 8 && (this.byteOffset++, this.bitOffset = 0);
		}
		return t;
	}
};
// node_modules/image-size/dist/esm/types/jxl-stream.js
function ca(e, t) {
	if (t) return 8 * (1 + e.getBits(5));
	let n = [
		9,
		13,
		18,
		30
	][e.getBits(2)];
	return 1 + e.getBits(n);
}
function la(e, t, n, r) {
	return t && n === 0 ? 8 * (1 + e.getBits(5)) : n === 0 ? ca(e, !1) : Math.floor(r * [
		1,
		1.2,
		4 / 3,
		1.5,
		16 / 9,
		5 / 4,
		2
	][n - 1]);
}
var ua = {
	validate: (e) => e.u8(0) === 255 && e.u8(1) === 10,
	calculate(e) {
		let t = new sa(e.bytes(), "little-endian"), n = t.getBits(1) === 1, r = ca(t, n);
		return {
			width: la(t, n, t.getBits(3), r),
			height: r
		};
	}
}, da = 16;
function eo(e) {
	let t, n = 0, r = 0;
	for (; r < e.byteLength;) {
		let i = X(e, "jxlp", r);
		if (!i) break;
		if (i.size < 12) throw TypeError("Invalid JXL");
		t ??= new Uint8Array(da);
		let a = Math.min(i.size - 12, t.length - n);
		if (t.set(new Uint8Array(e.buffer, e.byteOffset + i.offset + 12, a), n), (n += a) === da) break;
		r = i.offset + i.size;
	}
	if (t) return t.subarray(0, n);
}
var to = {
	validate(e) {
		if (!e.is(4, "JXL ")) return !1;
		let t = X(e, "ftyp", 0);
		return t ? e.is(t.offset + 8, "jxl ") : !1;
	},
	calculate(e) {
		let t = function(e) {
			let t = X(e, "jxlc", 0);
			return t ? function(e, t, n) {
				return new Uint8Array(e.buffer.slice(e.byteOffset + t, e.byteOffset + n));
			}(e, t.offset + 8, t.offset + t.size) : eo(e);
		}(e);
		if (t) return ua.calculate(di.from(t));
		throw TypeError("Invalid JXL");
	}
}, no = {
	WIDTH: 48256,
	HEIGHT: 48257
}, ro = 12, io = {
	validate: (e) => e.u32be(0) === 0x4949bc01,
	calculate(e) {
		let t = e.u32le(4), n = e.u16le(t), r = 0, i = 0;
		for (let a = 0; a < n; a++) {
			let n = t + 2 + a * ro, o = e.u16le(n);
			o === no.WIDTH ? r = e.u32le(n + 8) : o === no.HEIGHT && (i = e.u32le(n + 8));
		}
		return {
			width: r,
			height: i
		};
	}
}, ao = {
	validate: (e) => e.is(1, "KTX 11") || e.is(1, "KTX 20"),
	calculate: (e) => {
		let t = e.u8(5) === 49 ? "ktx" : "ktx2", n = t === "ktx" ? 36 : 20;
		return {
			height: e.u32le(n + 4),
			width: e.u32le(n),
			type: t
		};
	}
}, oo = "PNG\r\n\n", so = "IHDR", co = "eXIf", lo = "CgBI";
function uo(e) {
	let t = 8;
	for (; t + 8 < e.byteLength;) {
		let n = e.u32be(t);
		if (e.is(t + 4, co)) return t + 8;
		if (e.is(t + 4, "IDAT") || e.is(t + 4, "IEND")) return;
		t += 12 + n;
	}
}
var es = {
	validate(e) {
		if (e.is(1, oo)) {
			if (!(e.is(12, lo) ? e.is(28, so) : e.is(12, so))) throw TypeError("Invalid PNG");
			return !0;
		}
		return !1;
	},
	calculate(e) {
		if (e.is(12, lo)) return {
			height: e.u32be(36),
			width: e.u32be(32)
		};
		let t = uo(e), n = t ? li(e, t) : void 0;
		return {
			height: e.u32be(20),
			...n ? { orientation: n } : {},
			width: e.u32be(16)
		};
	}
}, ts = new Map(Object.entries({
	P1: "pbm/ascii",
	P2: "pgm/ascii",
	P3: "ppm/ascii",
	P4: "pbm",
	P5: "pgm",
	P6: "ppm",
	P7: "pam",
	PF: "pfm"
}).map(([e, t]) => [e.charCodeAt(0) * 256 + e.charCodeAt(1), t])), ns = (e) => e.byteLength < 2 ? -1 : e.u8(0) * 256 + e.u8(1), rs = 16, is = (e) => e === 32 || e === 9 || e === 10 || e === 13, as = (e) => e === 10 || e === 13, os = {
	default: (e) => {
		let t = [], n = "", r = !1;
		for (let i = 2; i < e.byteLength && t.length < 2; i++) {
			let a = e.u8(i);
			r ? r = !as(a) : a === 35 ? r = !0 : is(a) ? n &&= (t.push(n), "") : n += String.fromCharCode(a);
		}
		if (n && t.length < 2 && t.push(n), t.length < 2) throw TypeError("Invalid PNM");
		return {
			width: Number.parseInt(t[0], 10),
			height: Number.parseInt(t[1], 10)
		};
	},
	pam: (e) => {
		let t = {}, n = "", r = !1;
		for (let i = 0; i < e.byteLength && !(t.height && t.width); i++) {
			let a = e.u8(i);
			if (!as(a)) n.length < rs ? n += String.fromCharCode(a) : r = !0;
			else {
				if (n && !r) {
					let [e, r] = n.split(" ");
					e && r && (t[e.toLowerCase()] = Number.parseInt(r, 10));
				}
				n = "", r = !1;
			}
		}
		if (t.height && t.width) return {
			height: t.height,
			width: t.width
		};
		throw TypeError("Invalid PAM");
	}
}, ss = {
	validate: (e) => ts.has(ns(e)),
	calculate(e) {
		let t = ts.get(ns(e));
		return (t && os[t] || os.default)(e);
	}
}, cs = {
	validate: (e) => e.is(0, "8BPS"),
	calculate: (e) => ({
		height: e.u32be(14),
		width: e.u32be(18)
	})
}, ls = /<svg\s([^>"']|"[^"]*"|'[^']*')*>/, us = {
	height: /\sheight=(['"])([^%]+?)\1/,
	root: ls,
	viewbox: /\sviewBox=(['"])(.+?)\1/i,
	width: /\swidth=(['"])([^%]+?)\1/
}, ds = 2.54, ec = {
	in: 96,
	cm: 96 / ds,
	em: 16,
	ex: 8,
	m: 96 / ds * 100,
	mm: 96 / ds / 10,
	pc: 96 / 72 / 12,
	pt: 96 / 72,
	px: 1
}, tc = RegExp(`^([0-9.]+(?:e\\d+)?)(${Object.keys(ec).join("|")})?$`);
function nc(e) {
	let t = tc.exec(e);
	if (!t) return;
	let n = Number(t[1]) * (ec[t[2]] || 1);
	return Number.isFinite(n) ? Math.round(n) : void 0;
}
function rc(e) {
	let t = e.match(us.width), n = e.match(us.height), r = e.match(us.viewbox);
	return {
		height: n && nc(n[2]),
		viewbox: r && function(e) {
			let t = e.trim().split(/[\s,]+/);
			return {
				height: nc(t[3]),
				width: nc(t[2])
			};
		}(r[2]),
		width: t && nc(t[2])
	};
}
var ic = {
	validate: (e) => ls.test(e.utf8(0, 1e3)),
	calculate(e) {
		let t = e.utf8().match(us.root);
		if (t) {
			let e = rc(t[0]);
			if (e.width && e.height) return function(e) {
				return {
					height: e.height,
					width: e.width
				};
			}(e);
			if (e.viewbox) return function(e, t) {
				let n = t.width / t.height;
				return e.width ? {
					height: Math.floor(e.width / n),
					width: e.width
				} : e.height ? {
					height: e.height,
					width: Math.floor(e.height * n)
				} : {
					height: t.height,
					width: t.width
				};
			}(e, e.viewbox);
		}
		throw TypeError("Invalid SVG");
	}
}, ac = /* @__PURE__ */ new Set([
	1,
	2,
	3,
	9,
	10,
	11
]), oc = /* @__PURE__ */ new Set([1, 9]), sc = /* @__PURE__ */ new Set([
	8,
	15,
	16,
	24,
	32
]), cc = (e) => e <= 1, lc = (e) => ac.has(e), uc = (e) => oc.has(e), dc = (e, t) => t === (e === 1), el = (e) => e.u16le(3) !== 0 || e.u16le(5) !== 0 || e.u8(7) !== 0, tl = (e) => sc.has(e), nl = {
	validate(e) {
		let t = e.u8(1);
		if (!cc(t)) return !1;
		let n = e.u8(2);
		if (!lc(n)) return !1;
		let r = uc(n);
		return !dc(t, r) || !r && el(e) ? !1 : tl(e.u8(16));
	},
	calculate(e) {
		return {
			height: e.u16le(14),
			width: e.u16le(12)
		};
	}
}, Z = {
	TAG: {
		WIDTH: 256,
		HEIGHT: 257,
		COMPRESSION: 259,
		ORIENTATION: 274
	},
	TYPE: {
		SHORT: 3,
		LONG: 4,
		LONG8: 16
	},
	ENTRY_SIZE: {
		STANDARD: 12,
		BIG: 20
	},
	COUNT_SIZE: {
		STANDARD: 2,
		BIG: 8
	}
};
function rl(e, t, n, r) {
	switch (t) {
		case Z.TYPE.SHORT: return e.getUint16(n, r);
		case Z.TYPE.LONG: return e.getUint32(n, r);
		case Z.TYPE.LONG8: {
			let t = Number(e.getBigUint64(n, r));
			if (t > 2 ** 53 - 1) throw TypeError("Invalid Tiff. Value too large");
			return t;
		}
		default: return 0;
	}
}
function il(e, t, { isBigEndian: n, isBigTiff: r }) {
	let i = {}, a = r ? Z.ENTRY_SIZE.BIG : Z.ENTRY_SIZE.STANDARD, o = r ? 12 : 8, s = !n;
	for (let n = t; n + a < e.byteLength; n += a) {
		let t = e.getUint16(n, s), a = e.getUint16(n + 2, s), c = r ? Number(e.getBigUint64(n + 4, s)) : e.getUint32(n + 4, s);
		if (t === 0) break;
		c === 1 && (a === Z.TYPE.SHORT || a === Z.TYPE.LONG || r && a === Z.TYPE.LONG8) && (i[t] = rl(e, a, n + o, s));
	}
	return i;
}
var al = /* @__PURE__ */ new Set([
	0x49492a00,
	0x4d4d002a,
	0x49492b00,
	0x4d4d002b
]);
function ol(e) {
	return {
		height: 1 + ((e.u8(24) & 15) << 10 | e.u8(23) << 2 | (e.u8(22) & 192) >> 6),
		width: 1 + ((e.u8(22) & 63) << 8 | e.u8(21))
	};
}
// node_modules/image-size/dist/esm/types/index.js
var sl = /* @__PURE__ */ new Map([
	["bmp", en],
	["cur", cn],
	["dds", ln],
	["gif", un],
	["heif", ur],
	["icns", ri],
	["ico", on],
	["j2c", ii],
	["jp2", ai],
	["jpg", oa],
	["jxl", to],
	["jxl-stream", ua],
	["jxr", io],
	["ktx", ao],
	["png", es],
	["pnm", ss],
	["psd", cs],
	["svg", ic],
	["tga", nl],
	["tiff", {
		validate: (e) => al.has(e.u32be(0)),
		calculate(e) {
			var t = e.is(0, "MM");
			let n = {
				isBigEndian: t,
				isBigTiff: e.getUint16(2, !t) === 43
			};
			n.isBigTiff && function(e, t) {
				let n = !t, r = e.getUint16(4, n), i = e.getUint16(6, n);
				if (r !== 8 || i !== 0) throw TypeError("Invalid BigTIFF header");
			}(e, n.isBigEndian);
			let r = n.isBigTiff ? Z.COUNT_SIZE.BIG : Z.COUNT_SIZE.STANDARD, i = !n.isBigEndian, a = il(e, (n.isBigTiff ? Number(e.getBigUint64(8, i)) : e.getUint32(4, i)) + r, n), o = {
				height: a[Z.TAG.HEIGHT],
				width: a[Z.TAG.WIDTH],
				type: n.isBigTiff ? "bigtiff" : "tiff"
			};
			if (a[Z.TAG.COMPRESSION] && (o.compression = a[Z.TAG.COMPRESSION]), a[Z.TAG.ORIENTATION] && (o.orientation = a[Z.TAG.ORIENTATION]), !o.width || !o.height) throw TypeError("Invalid Tiff. Missing tags");
			return o;
		}
	}],
	["webp", {
		validate(e) {
			return e.is(0, "RIFF") && e.is(8, "WEBP") && e.is(12, "VP8");
		},
		calculate(e) {
			if (e.is(12, "VP8X")) {
				let t = e.u8(20), n = !(t & 192), r = !(t & 1);
				if (n && r) return function(e) {
					return {
						height: 1 + e.u24le(27),
						width: 1 + e.u24le(24)
					};
				}(e);
				throw TypeError("Invalid WebP");
			}
			if (e.is(12, "VP8 ") && e.u8(20) !== 47) return {
				height: e.i16le(28) & 16383,
				width: e.i16le(26) & 16383
			};
			let t = e.u8(23) !== 157 || e.u8(24) !== 1 || e.u8(25) !== 42;
			if (e.is(12, "VP8L") && t) return ol(e);
			throw TypeError("Invalid WebP");
		}
	}]
]), cl = Array.from(sl.keys()), ll = /* @__PURE__ */ new Map([
	[0, [
		"cur",
		"heif",
		"ico",
		"jp2",
		"jxl",
		"tga"
	]],
	[56, ["psd"]],
	[60, ["svg"]],
	[66, ["bmp"]],
	[68, ["dds"]],
	[71, ["gif"]],
	[73, ["tiff", "jxr"]],
	[77, ["tiff"]],
	[80, ["pnm"]],
	[82, ["webp"]],
	[105, ["icns"]],
	[137, ["png"]],
	[171, ["ktx"]],
	[255, [
		"j2c",
		"jpg",
		"jxl-stream"
	]]
]);
function ul(e) {
	let t = e.byteLength > 0 ? e.u8(0) : -1, n = ll.get(t), r = (t) => {
		try {
			return !!sl.get(t)?.validate(e);
		} catch (e) {
			if (e instanceof RangeError) return !1;
			throw e;
		}
	};
	return n?.find(r) || cl.find(r);
}
// node_modules/image-size/dist/esm/lookup.js
var dl = { disabledTypes: [] };
function eu(e) {
	let t = di.from(e), n = ul(t);
	if (n !== void 0) {
		if (dl.disabledTypes.indexOf(n) > -1) throw TypeError(`disabled file type: ${n}`);
		let e;
		try {
			e = sl.get(n)?.calculate(t);
		} catch (e) {
			throw e instanceof RangeError ? TypeError(`Invalid ${n}, input is truncated`) : e;
		}
		if (e !== void 0) {
			if (e.type = e.type ?? n, e.images && e.images.length > 1) {
				let t = e.images.reduce((e, t) => t.width * t.height > e.width * e.height ? t : e, e.images[0]);
				e.width = t.width, e.height = t.height;
			}
			return e;
		}
	}
	throw TypeError(`unsupported file type: ${n}`);
}
// src/style.ts
var Q = {
	canvas: "#000000",
	panel: "#111113",
	inset: "#1a1a1d",
	border: "#343437",
	text: "#f4f4f5",
	muted: "#a4a4aa",
	like: "#ff494f"
}, tu = {
	投币: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM7.5 7.5h9M12 8v10M7 15v-4h10v4",
	播放: "M5 3.5h14q3 0 3 3v11q0 3-3 3H5q-3 0-3-3v-11q0-3 3-3Zm5 5v7l6-3.5Z",
	弹幕: "M5 4h14q3 0 3 3v10q0 3-3 3H5q-3 0-3-3V7q0-3 3-3Zm1 5h4m4 0h4m-9 6h6",
	回复: "M21.9 11.55c0 4.81-4.38 8.73-9.86 8.73-1.77 0-3.44-.41-4.87-1.14L2 20.66l1.59-4.59a8.02 8.02 0 0 1-1.45-4.52c0-4.82 4.42-8.74 9.9-8.74s9.86 3.92 9.86 8.74Z",
	转帖: "M13.4 3.3 22 11.6l-8.6 8v-4.9c-5.3 0-8.9 2.2-11.4 5.7C3.1 12 6.6 8 13.4 8Z",
	喜欢: "M12 21.6C9.6 19.4 1.5 14.3 1.5 8.3A5.85 5.85 0 0 1 12 4.72 5.85 5.85 0 0 1 22.5 8.3c0 6-8.1 11.1-10.5 13.3Z",
	收藏: "m12 2 3.05 6.55 7.1.94-5.21 4.93 1.29 7.08L12 18.03 5.77 21.5l1.29-7.08-5.21-4.93 7.1-.94Z",
	引用: "M10 6H3v8h4l-2 5 5-5ZM21 6h-7v8h4l-2 5 5-5Z",
	浏览: "M4 19V9m5 10V4m6 15v-6m5 6V7",
	replyTo: "M4 3v8a4 4 0 0 0 4 4h12m-5-5 5 5-5 5"
}, nu = [
	"回复",
	"转帖",
	"喜欢",
	"收藏"
];
function ru(e) {
	let t = new Map(e.stats), n = (e.video ? [
		"喜欢",
		"投币",
		"收藏",
		"转帖"
	] : nu).flatMap((e) => {
		let n = t.get(e);
		return n === void 0 ? [] : [{
			key: e,
			count: n.length >= 4 && n.endsWith("00") ? n.slice(0, -3) + (n.at(-3) === "0" ? "" : "." + n.at(-3)) + "k" : n
		}];
	}), r = Date.parse(e.date);
	return {
		metrics: n,
		info: [Number.isFinite(r) ? new Date(r).toISOString().slice(0, 19).replace("T", " ") + " UTC" : e.date, e.video ? iu(e).slice(8) : "x.com/" + (e.handle || "i") + "/status/" + e.id].filter(Boolean).join("  ·  "),
		extra: (e.video ? [
			"播放",
			"弹幕",
			"回复"
		] : ["引用", "浏览"]).flatMap((e) => {
			let n = t.get(e);
			return n === void 0 ? [] : [{
				key: e,
				count: n
			}];
		})
	};
}
function iu(e) {
	return e.video ? "https://www.bilibili.com/video/" + e.id + (e.video.page > 1 ? "?p=" + e.video.page : "") : "https://x.com/i/status/" + e.id;
}
// src/takumi.ts
function au() {
	let { Renderer: e, initSync: t } = V();
	try {
		let n = oe("takumi.wasm.gz");
		t({ module: new WebAssembly.Module(n) });
		let r;
		return {
			Renderer: e,
			graphics: function() {
				return r ??= JSON.parse(new TextDecoder().decode(oe("twemoji.json.gz")));
			},
			mask: ue()
		};
	} catch (e) {
		throw /SIMD/i.test(String(e)) ? new b("当前宿主未启用 WebAssembly SIMD，无法加载 Takumi。") : new b("无法初始化 Takumi，请检查插件资源和宿主的 WebAssembly 支持。");
	}
}
function ou(e, t) {
	let n = e.startsWith("icon-"), r = n ? 24 : 36, i = `<svg xmlns="http://www.w3.org/2000/svg" width="${r}" height="${r}" viewBox="0 0 ${r} ${r}">${n ? function(e) {
		let t = e === "喜欢" ? `fill="${Q.like}" fill-rule="evenodd"` : `fill="none" stroke="${[
			"引用",
			"浏览",
			"replyTo",
			"播放",
			"弹幕"
		].includes(e) ? Q.muted : Q.text}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"`;
		return `<path d="${tu[e]}" ${t}/>`;
	}(e.slice(5)) : t()[e]}</svg>`;
	return "data:image/svg+xml;base64," + Buffer.from(i).toString("base64");
}
var su = () => new b("图片无效、格式不支持或尺寸过大，未生成卡片。");
function cu(e) {
	let t = Buffer.from(e.slice(e.indexOf(",") + 1), "base64");
	try {
		let { width: e, height: n, type: r } = eu(t);
		if (!(r === "jpg" && t.lastIndexOf(Buffer.from([255, 217])) > 0 || r === "png" && t.subarray(-8).equals(Buffer.from("49454e44ae426082", "hex")) || r === "gif" && t.at(-1) === 59) || e < 1 || n < 1 || e * n > 2e7) throw su();
		return {
			width: e,
			height: n
		};
	} catch {
		throw su();
	}
}
function $(e, t, n, r) {
	return {
		position: "absolute",
		left: e,
		top: t,
		width: n,
		height: r,
		flexShrink: 0
	};
}
function lu(e, t, n, r, i) {
	return {
		type: "image",
		src: e.data,
		style: {
			...$(t, n, e.width, e.height),
			transformOrigin: "top left",
			transform: `scale(${r / e.width},${i / e.height})`
		}
	};
}
function uu(e, t) {
	let n = (e) => Math.round(e * t), r = n(e.x), i = n(e.y), a = Math.max(1, n(e.x + e.w) - r), o = Math.max(1, n(e.y + e.h) - i), s = Math.min(n(e.radius), a / 2, o / 2), c = $(r, i, a, o), l = [];
	if (e.mode === "avatar") {
		let t = e.images[0].image, n = Math.max(a / t.width, o / t.height), r = t.width * n, i = t.height * n;
		l.push(lu(t, (a - r) / 2, (o - i) / 2, r, i));
	} else {
		let r = e.mode === "rotate", [i, c] = r ? [o, a] : [a, o], u = 0, d = [];
		for (let [t, r] of e.images.entries()) {
			let a = n(u);
			u += r.width;
			let o = t === e.images.length - 1 ? i : n(u);
			o > a && d.push(lu(r.image, a, 0, o - a, c));
		}
		if (l.push({
			type: "container",
			style: {
				...$(0, 0, i, c),
				...r ? {
					transformOrigin: "top left",
					transform: `translateX(${a}px) rotate(90deg)`
				} : {}
			},
			children: d
		}), e.striped) {
			let e = Math.max(1, Math.round(40 * t)), n = Math.max(1, Math.round(24 * t));
			l.push({
				type: "container",
				style: {
					...$(0, 0, a, o),
					backdropFilter: `blur(${n}px)`,
					maskImage: `repeating-linear-gradient(135deg, #ffffff00 0px, #ffffff00 ${e}px, #fff ${e}px, #fff ${e * 2}px)`
				}
			});
		}
		l.push({
			type: "container",
			style: {
				...$(0, 0, a, o),
				borderRadius: s,
				border: "1px solid " + Q.border
			}
		});
	}
	return {
		type: "container",
		style: {
			...c,
			overflow: "hidden",
			borderRadius: s,
			backgroundColor: e.background
		},
		children: l
	};
}
function du(e, t, n, r, i) {
	let a = t / 720, o = /* @__PURE__ */ new Map(), s = e.map((e) => {
		let n = e.x * a, r = e.y * a;
		if (e.kind === "photo") return uu(e, a);
		if (e.kind === "rect") return {
			type: "container",
			style: {
				...$(n, r, e.w * a, e.h * a),
				backgroundColor: e.fill,
				borderRadius: e.radius * a,
				...e.stroke ? { border: `${Math.max(1, Math.round(e.stroke * a))}px solid ${Q.border}` } : {}
			}
		};
		let s = e.size * a;
		if (e.kind === "qr") {
			let t = U(0, "M");
			t.addData(e.url), t.make();
			let i = t.getModuleCount() + 8, a = Math.max(2, Math.floor(s / i)), o = Math.min(a * i, Math.round(s)), c = (s - o) / 2, l = t.createSvgTag(a);
			return {
				type: "image",
				src: "data:image/svg+xml;base64," + Buffer.from(l).toString("base64"),
				style: {
					...$(Math.round(n + c), Math.round(r + c), o, o),
					borderRadius: Math.round(o * .11),
					opacity: .62
				}
			};
		}
		if (e.kind === "sprite") return o.has(e.key) || o.set(e.key, ou(e.key, i)), {
			type: "image",
			src: o.get(e.key),
			style: $(n, r, s, s)
		};
		let c = e.center ? s * 2 : Math.max(1, t - n);
		return {
			type: "text",
			text: e.text,
			style: {
				...$(e.center ? n - s : n, r - s * .94, c, s * 1.4),
				fontSize: s,
				fontWeight: e.bold ? 700 : 400,
				color: e.color,
				lineHeight: 1,
				whiteSpace: "pre",
				textAlign: e.center ? "center" : "left"
			}
		};
	});
	return {
		type: "container",
		style: {
			width: t,
			height: n,
			position: "relative",
			fontFamily: r,
			backgroundColor: Q.canvas
		},
		children: s
	};
}
var ed = {
	sources: [],
	fetch: async () => {
		throw su();
	}
};
function td({ Renderer: e, graphics: t, mask: n } = au()) {
	let r = new e(), i = /* @__PURE__ */ new Map(), a = /* @__PURE__ */ new Map(), o = 0, s = "Noto Sans SC";
	return {
		mask: n,
		hasSprite: (e) => Object.hasOwn(t(), e),
		photo: function(e) {
			if (!e || !/^data:image\/(jpeg|png|gif);base64,/.test(e)) throw su();
			let t = i.get(e);
			if (t) return t;
			let { width: n, height: r } = cu(e);
			if ((o += n * r) > 64e6) throw new b("图片解码总量超过 6400 万像素，未生成卡片。");
			let a = {
				data: e,
				id: i.size,
				width: n,
				height: r
			};
			return i.set(e, a), a;
		},
		sample: async function(e, t, n, i) {
			let o = a.get(e.id);
			if (o) return o;
			let s = n * 2, c = e.height, l = (t) => ({
				type: "image",
				src: e.data,
				style: $(t, 0, e.width, c)
			}), u = {
				type: "container",
				style: {
					width: s,
					height: c,
					overflow: "hidden",
					position: "relative"
				},
				children: [l(n - e.width), l(n)]
			}, d;
			try {
				d = await r.render(u, {
					width: s,
					height: c,
					format: "raw",
					signal: i,
					images: ed
				});
			} catch {
				throw i?.throwIfAborted(), su();
			}
			let f = s * 4, p = new Uint8Array(t * f);
			for (let e = 0; e < t; e++) {
				let n = Math.floor((e + .5) * c / t) * f;
				p.set(d.subarray(n, n + f), e * f);
			}
			return a.set(e.id, p), p;
		},
		fonts: async function(e, t = "Noto Sans SC") {
			for (let t of e) await r.registerFont(t);
			s = t === "Noto Sans SC" ? t : t + ", Noto Sans SC";
		},
		encode: async function(e, n, i, a) {
			a.throwIfAborted();
			let o = Math.max(1, Math.round(i * n / 720)), c = du(e, n, o, s, t);
			try {
				let e = await r.render(c, {
					width: n,
					height: o,
					format: "png",
					signal: a,
					images: ed
				});
				return "data:image/png;base64," + Buffer.from(e).toString("base64");
			} catch (e) {
				throw a.throwIfAborted(), /image resolution|decode|malformed/i.test(String(e)) ? su() : new b("Takumi 渲染失败，未生成卡片。");
			}
		},
		stats: () => r.cacheStats().images,
		free: () => r.free()
	};
}
// node_modules/@twemoji/parser/dist/lib/regex.js
var nd = /* @__PURE__ */ e(((e) => {
	Object.defineProperty(e, "__esModule", { value: !0 }), e.default = /(?:\ud83d\udc68\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffc-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffb\udffd-\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffb-\udffd\udfff]|\ud83e\uddd1\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffb-\udffe]|\ud83d\udc68\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffb\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffc-\udfff]|\ud83d\udc68\ud83c\udffb\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffc-\udfff]|\ud83d\udc68\ud83c\udffb\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffc-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffb\udffd-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb\udffd-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffb\udffd-\udfff]|\ud83d\udc68\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffd\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc68\ud83c\udffd\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc68\ud83c\udffd\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc68\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffe\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffb-\udffd\udfff]|\ud83d\udc68\ud83c\udffe\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb-\udffd\udfff]|\ud83d\udc68\ud83c\udffe\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffb-\udffd\udfff]|\ud83d\udc68\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udfff\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffb-\udffe]|\ud83d\udc68\ud83c\udfff\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb-\udffe]|\ud83d\udc68\ud83c\udfff\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffb-\udffe]|\ud83d\udc69\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffc-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffc-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffc-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffc-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffb\udffd-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb\udffd-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffb\udffd-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffb\udffd-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc69\ud83c\udffd\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc69\ud83c\udffd\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc69\ud83c\udffd\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc69\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffe\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffb-\udffd\udfff]|\ud83d\udc69\ud83c\udffe\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb-\udffd\udfff]|\ud83d\udc69\ud83c\udffe\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffb-\udffd\udfff]|\ud83d\udc69\ud83c\udffe\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffb-\udffd\udfff]|\ud83d\udc69\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udfff\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffb-\udffe]|\ud83d\udc69\ud83c\udfff\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb-\udffe]|\ud83d\udc69\ud83c\udfff\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffb-\udffe]|\ud83d\udc69\ud83c\udfff\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffb-\udffe]|\ud83e\uddd1\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffc-\udfff]|\ud83e\uddd1\ud83c\udffb\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffc-\udfff]|\ud83e\uddd1\ud83c\udffb\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffb\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffc-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffb\udffd-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffb\udffd-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffb\udffd-\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffb-\udffd\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffb-\udffd\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffb-\udffd\udfff]|\ud83e\uddd1\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffb-\udffe]|\ud83e\uddd1\ud83c\udfff\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffb-\udffe]|\ud83e\uddd1\ud83c\udfff\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udfff\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffb-\udffe]|\ud83d\udc68\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68|\ud83d\udc69\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d[\udc68\udc69]|\ud83e\udef1\ud83c\udffb\u200d\ud83e\udef2\ud83c[\udffc-\udfff]|\ud83e\udef1\ud83c\udffc\u200d\ud83e\udef2\ud83c[\udffb\udffd-\udfff]|\ud83e\udef1\ud83c\udffd\u200d\ud83e\udef2\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\udef1\ud83c\udffe\u200d\ud83e\udef2\ud83c[\udffb-\udffd\udfff]|\ud83e\udef1\ud83c\udfff\u200d\ud83e\udef2\ud83c[\udffb-\udffe]|\ud83d\udc68\u200d\u2764\ufe0f\u200d\ud83d\udc68|\ud83d\udc69\u200d\u2764\ufe0f\u200d\ud83d[\udc68\udc69]|\ud83e\uddd1\u200d\ud83e\udd1d\u200d\ud83e\uddd1|\ud83d\udc6f\ud83c\udffb\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udffb\u200d\u2642\ufe0f|\ud83d\udc6f\ud83c\udffc\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udffc\u200d\u2642\ufe0f|\ud83d\udc6f\ud83c\udffd\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udffd\u200d\u2642\ufe0f|\ud83d\udc6f\ud83c\udffe\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udffe\u200d\u2642\ufe0f|\ud83d\udc6f\ud83c\udfff\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udfff\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udffb\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udffb\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udffc\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udffc\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udffd\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udffd\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udffe\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udffe\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udfff\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udfff\u200d\u2642\ufe0f|\ud83d\udc6f\u200d\u2640\ufe0f|\ud83d\udc6f\u200d\u2642\ufe0f|\ud83e\udd3c\u200d\u2640\ufe0f|\ud83e\udd3c\u200d\u2642\ufe0f|\ud83d\udc6b\ud83c[\udffb-\udfff]|\ud83d\udc6c\ud83c[\udffb-\udfff]|\ud83d\udc6d\ud83c[\udffb-\udfff]|\ud83d\udc6f\ud83c[\udffb-\udfff]|\ud83d\udc8f\ud83c[\udffb-\udfff]|\ud83d\udc91\ud83c[\udffb-\udfff]|\ud83e\udd1d\ud83c[\udffb-\udfff]|\ud83e\udd3c\ud83c[\udffb-\udfff]|\ud83d[\udc6b-\udc6d\udc6f\udc8f\udc91]|\ud83e[\udd1d\udd3c])|(?:\ud83d[\udc68\udc69]|\ud83e\uddd1)(?:\ud83c[\udffb-\udfff])?\u200d(?:\u2695\ufe0f|\u2696\ufe0f|\u2708\ufe0f|\ud83c[\udf3e\udf73\udf7c\udf84\udf93\udfa4\udfa8\udfeb\udfed]|\ud83d[\udcbb\udcbc\udd27\udd2c\ude80\ude92]|\ud83e[\uddaf-\uddb3\uddbc\uddbd\ude70])(?:\u200d\u27a1\ufe0f)?|(?:\ud83c[\udfcb\udfcc]|\ud83d[\udd74\udd75]|\u26f9)((?:\ud83c[\udffb-\udfff]|\ufe0f)\u200d[\u2640\u2642]\ufe0f(?:\u200d\u27a1\ufe0f)?)|(?:\ud83c[\udfc3\udfc4\udfca]|\ud83d[\udc6e\udc70\udc71\udc73\udc77\udc81\udc82\udc86\udc87\ude45-\ude47\ude4b\ude4d\ude4e\udea3\udeb4-\udeb6]|\ud83e[\udd26\udd35\udd37-\udd39\udd3d\udd3e\uddb8\uddb9\uddcd-\uddcf\uddd4\uddd6-\udddd])(?:\ud83c[\udffb-\udfff])?\u200d[\u2640\u2642]\ufe0f(?:\u200d\u27a1\ufe0f)?|(?:\ud83d\udc68\u200d\ud83d\udc68\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc68\u200d\ud83d\udc68\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83d\udc69\u200d\ud83d\udc69\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc69\u200d\ud83d\udc69\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83e\uddd1\u200d\ud83e\uddd1\u200d\ud83e\uddd2\u200d\ud83e\uddd2|\ud83d\udc68\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc68\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83d\udc68\u200d\ud83d\udc68\u200d\ud83d[\udc66\udc67]|\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d[\udc66\udc67]|\ud83d\udc69\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc69\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83d\udc69\u200d\ud83d\udc69\u200d\ud83d[\udc66\udc67]|\ud83e\uddd1\u200d\ud83e\uddd1\u200d\ud83e\uddd2|\ud83e\uddd1\u200d\ud83e\uddd2\u200d\ud83e\uddd2|\ud83d\udc41\ufe0f\u200d\ud83d\udde8\ufe0f|\ud83c\udff3\ufe0f\u200d\u26a7\ufe0f|\ud83c\udff3\ufe0f\u200d\ud83c\udf08|\ud83d\ude36\u200d\ud83c\udf2b\ufe0f|\u26d3\ufe0f\u200d\ud83d\udca5|\u2764\ufe0f\u200d\ud83d\udd25|\u2764\ufe0f\u200d\ud83e\ude79|\ud83c\udf44\u200d\ud83d\udfeb|\ud83c\udf4b\u200d\ud83d\udfe9|\ud83c\udff4\u200d\u2620\ufe0f|\ud83d\udc15\u200d\ud83e\uddba|\ud83d\udc26\u200d\ud83d\udd25|\ud83d\udc3b\u200d\u2744\ufe0f|\ud83d\udc68\u200d\ud83d[\udc66\udc67]|\ud83d\udc69\u200d\ud83d[\udc66\udc67]|\ud83d\ude2e\u200d\ud83d\udca8|\ud83d\ude35\u200d\ud83d\udcab|\ud83d\ude42\u200d\u2194\ufe0f|\ud83d\ude42\u200d\u2195\ufe0f|\ud83e\uddd1\u200d\ud83e\uddd2|\ud83e\uddde\u200d\u2640\ufe0f|\ud83e\uddde\u200d\u2642\ufe0f|\ud83e\udddf\u200d\u2640\ufe0f|\ud83e\udddf\u200d\u2642\ufe0f|\ud83d\udc08\u200d\u2b1b|\ud83d\udc26\u200d\u2b1b)|[#*0-9]\ufe0f?\u20e3|(?:(?:\ud83c[\udd70\udd71\udd7e\udd7f\ude02\ude37\udf21\udf24-\udf2c\udf36\udf7d\udf96\udf97\udf99-\udf9b\udf9e\udf9f\udfcd\udfce\udfd4-\udfdf\udff3\udff5\udff7]|\ud83d[\udc3f\udc41\udcfd\udd49\udd4a\udd6f\udd70\udd73\udd76-\udd79\udd87\udd8a-\udd8d\udda5\udda8\uddb1\uddb2\uddbc\uddc2-\uddc4\uddd1-\uddd3\udddc-\uddde\udde1\udde3\udde8\uddef\uddf3\uddfa\udecb\udecd-\udecf\udee0-\udee5\udee9\udef0\udef3]|[©®\u203c\u2049\u2122\u2139\u2194-\u2199\u21a9\u21aa\u2328\u23cf\u23ed-\u23ef\u23f1\u23f2\u23f8-\u23fa\u24c2\u25aa\u25ab\u25b6\u25c0\u25fb\u25fc\u2600-\u2604\u260e\u2611\u2618\u2620\u2622\u2623\u2626\u262a\u262e\u262f\u2638-\u263a\u2640\u2642\u265f\u2660\u2663\u2665\u2666\u2668\u267b\u267e\u2692\u2694-\u2697\u2699\u269b\u269c\u26a0\u26a7\u26b0\u26b1\u26c8\u26cf\u26d1\u26d3\u26e9\u26f0\u26f1\u26f4\u26f8\u2702\u2708\u2709\u270f\u2712\u2714\u2716\u271d\u2721\u2733\u2734\u2744\u2747\u2763\u27a1\u2934\u2935\u2b05-\u2b07\u3030\u303d\u3297\u3299])\ufe0f)|(?:\ud83c[\udc04\ude1a\ude2f]|[\u231a\u231b\u25fd\u25fe\u2614\u2615\u2648-\u2653\u267f\u2693\u26a1\u26aa\u26ab\u26bd\u26be\u26c4\u26c5\u26d4\u26ea\u26f2\u26f3\u26f5\u26fa\u26fd\u2757\u2764\u2b1b\u2b1c\u2b50\u2b55])(?:\ufe0f|(?!\ufe0e))|(?:(?:\ud83e\udef0)(?:\ufe0f|(?!\ufe0e))|(?:\ud83c\udfc3|\ud83d\udeb6|\ud83e\uddce)(?:\ud83c[\udffb-\udfff])?(?:\u200d\u27a1\ufe0f)?|(?:\ud83c[\udf85\udfc2\udfc4\udfc7\udfca]|\ud83d[\udc42\udc43\udc46-\udc50\udc66-\udc69\udc6e\udc70-\udc78\udc7c\udc81-\udc83\udc85-\udc87\udcaa\udd7a\udd95\udd96\ude45-\ude47\ude4b-\ude4f\udea3\udeb4\udeb5\udec0\udecc]|\ud83e[\udd0c\udd0f\udd18-\udd1c\udd1e\udd1f\udd26\udd30-\udd39\udd3d\udd3e\udd77\uddb5\uddb6\uddb8\uddb9\uddbb\uddcd\uddcf\uddd1-\udddd\udec3-\udec5\udef1-\udef8]|[\u270a\u270b]))(?:\ud83c[\udffb-\udfff])?|(?:\ud83c\udff4\udb40\udc67\udb40\udc62\udb40\udc65\udb40\udc6e\udb40\udc67\udb40\udc7f|\ud83c\udff4\udb40\udc67\udb40\udc62\udb40\udc73\udb40\udc63\udb40\udc74\udb40\udc7f|\ud83c\udff4\udb40\udc67\udb40\udc62\udb40\udc77\udb40\udc6c\udb40\udc73\udb40\udc7f|\ud83c\udde6\ud83c[\udde8-\uddec\uddee\uddf1\uddf2\uddf4\uddf6-\uddfa\uddfc\uddfd\uddff]|\ud83c\udde7\ud83c[\udde6\udde7\udde9-\uddef\uddf1-\uddf4\uddf6-\uddf9\uddfb\uddfc\uddfe\uddff]|\ud83c\udde8\ud83c[\udde6\udde8\udde9\uddeb-\uddee\uddf0-\uddf7\uddfa-\uddff]|\ud83c\udde9\ud83c[\uddea\uddec\uddef\uddf0\uddf2\uddf4\uddff]|\ud83c\uddea\ud83c[\udde6\udde8\uddea\uddec\udded\uddf7-\uddfa]|\ud83c\uddeb\ud83c[\uddee-\uddf0\uddf2\uddf4\uddf7]|\ud83c\uddec\ud83c[\udde6\udde7\udde9-\uddee\uddf1-\uddf3\uddf5-\uddfa\uddfc\uddfe]|\ud83c\udded\ud83c[\uddf0\uddf2\uddf3\uddf7\uddf9\uddfa]|\ud83c\uddee\ud83c[\udde8-\uddea\uddf1-\uddf4\uddf6-\uddf9]|\ud83c\uddef\ud83c[\uddea\uddf2\uddf4\uddf5]|\ud83c\uddf0\ud83c[\uddea\uddec-\uddee\uddf2\uddf3\uddf5\uddf7\uddfc\uddfe\uddff]|\ud83c\uddf1\ud83c[\udde6-\udde8\uddee\uddf0\uddf7-\uddfb\uddfe]|\ud83c\uddf2\ud83c[\udde6\udde8-\udded\uddf0-\uddff]|\ud83c\uddf3\ud83c[\udde6\udde8\uddea-\uddec\uddee\uddf1\uddf4\uddf5\uddf7\uddfa\uddff]|\ud83c\uddf4\ud83c\uddf2|\ud83c\uddf5\ud83c[\udde6\uddea-\udded\uddf0-\uddf3\uddf7-\uddf9\uddfc\uddfe]|\ud83c\uddf6\ud83c\udde6|\ud83c\uddf7\ud83c[\uddea\uddf4\uddf8\uddfa\uddfc]|\ud83c\uddf8\ud83c[\udde6-\uddea\uddec-\uddf4\uddf7-\uddf9\uddfb\uddfd-\uddff]|\ud83c\uddf9\ud83c[\udde6\udde8\udde9\uddeb-\udded\uddef-\uddf4\uddf7\uddf9\uddfb\uddfc\uddff]|\ud83c\uddfa\ud83c[\udde6\uddec\uddf2\uddf3\uddf8\uddfe\uddff]|\ud83c\uddfb\ud83c[\udde6\udde8\uddea\uddec\uddee\uddf3\uddfa]|\ud83c\uddfc\ud83c[\uddeb\uddf8]|\ud83c\uddfd\ud83c\uddf0|\ud83c\uddfe\ud83c[\uddea\uddf9]|\ud83c\uddff\ud83c[\udde6\uddf2\uddfc]|\ud83c[\udccf\udd8e\udd91-\udd9a\udde6-\uddff\ude01\ude32-\ude36\ude38-\ude3a\ude50\ude51\udf00-\udf20\udf2d-\udf35\udf37-\udf7c\udf7e-\udf84\udf86-\udf93\udfa0-\udfc1\udfc5\udfc6\udfc8\udfc9\udfcf-\udfd3\udfe0-\udff0\udff4\udff8-\udfff]|\ud83d[\udc00-\udc3e\udc40\udc44\udc45\udc51-\udc65\udc6a\udc79-\udc7b\udc7d-\udc80\udc84\udc88-\udc8e\udc90\udc92-\udca9\udcab-\udcfc\udcff-\udd3d\udd4b-\udd4e\udd50-\udd67\udda4\uddfb-\ude44\ude48-\ude4a\ude80-\udea2\udea4-\udeb3\udeb7-\udebf\udec1-\udec5\uded0-\uded2\uded5-\uded8\udedc-\udedf\udeeb\udeec\udef4-\udefc\udfe0-\udfeb\udff0]|\ud83e[\udd0d\udd0e\udd10-\udd17\udd20-\udd25\udd27-\udd2f\udd3a\udd3f-\udd45\udd47-\udd76\udd78-\uddb4\uddb7\uddba\uddbc-\uddcc\uddd0\uddde-\uddff\ude70-\ude7c\ude80-\ude8a\ude8e-\udec2\udec6\udec8\udecd-\udedc\udedf-\udeea\udeef]|[\u23e9-\u23ec\u23f0\u23f3\u26ce\u2705\u2728\u274c\u274e\u2753-\u2755\u2795-\u2797\u27b0\u27bf\ue50a])|\ufe0f/g;
})), rd = (/* @__PURE__ */ e(((e) => {
	var t;
	Object.defineProperty(e, "__esModule", { value: !0 }), e.TypeName = void 0, e.parse = function(e, t) {
		var i = t && t.assetType ? t.assetType : "svg", a = t && t.buildUrl ? t.buildUrl : function(e, t) {
			return t === "png" ? "https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/72x72/" + e + ".png" : "https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/svg/" + e + ".svg";
		}, c = [];
		for (n.default.lastIndex = 0;;) {
			var l = n.default.exec(e);
			if (!l) break;
			var u = l[0], d = s(o(u)).join("-");
			c.push({
				url: d ? a(d, i) : "",
				indices: [l.index, n.default.lastIndex],
				text: u,
				type: r
			});
		}
		return c;
	};
	var n = (t = nd()) && t.__esModule ? t : { default: t }, r = e.TypeName = "emoji", i = /\uFE0F/g, a = "‍", o = function(e) {
		return e.indexOf(a) < 0 ? e.replace(i, "") : e;
	};
	function s(e) {
		for (var t = [], n = 0, r = 0, i = 0; i < e.length;) n = e.charCodeAt(i++), r ? (t.push((65536 + (r - 55296 << 10) + (n - 56320)).toString(16)), r = 0) : n > 55296 && n <= 56319 ? r = n : t.push(n.toString(16));
		return t;
	}
})))();
function id(e) {
	return (0, rd.parse)(e, { buildUrl: (e) => e });
}
function ad(e) {
	let t = id(e);
	if (!t.length) return Array.from(e);
	let n = [], r = 0;
	for (let i of t) {
		for (let t of e.slice(r, i.indices[0])) n.push(t);
		n.push(i.text), r = i.indices[1];
	}
	for (let t of e.slice(r)) n.push(t);
	return n;
}
// src/fonts.ts
function od() {
	return JSON.parse(ae("noto.json").toString("utf8"));
}
function sd(e, t) {
	let n = e.ranges;
	for (let e of t) {
		let t = 0, r = n.length / 2;
		for (; t < r;) {
			let i = t + r >>> 1;
			if (e < n[2 * i]) r = i;
			else if (e > n[2 * i + 1]) t = i + 1;
			else return !0;
		}
	}
	return !1;
}
function cd(e, t) {
	let { bundled: n, extras: r } = t ?? {
		bundled: /* @__PURE__ */ new Map(),
		extras: od().extras
	};
	function i(e) {
		return n.has(e) || n.set(e, oe(e)), n.get(e);
	}
	let a = t?.primary(), o = [];
	a && o.push(a.bytes), o.push(i("NotoSansSC.ttf.gz"));
	for (let t of r) a?.name !== t.name && sd(t, e) && o.push(i(t.file));
	return t?.fallbacks(e, o, a?.name), {
		fontBuffers: o,
		defaultFontFamily: a?.name ?? "Noto Sans SC"
	};
}
function ld(e) {
	let { fs: t, path: n, crypto: r } = H, { revision: i, fonts: a, extras: o } = od(), s = n.join(e.dataPath, "fonts"), c = (e) => n.join(s, e.id + ".ttf"), l = (e, t) => e.length === t.size && r.createHash("sha256").update(e).digest("hex") === t.sha256, u = new Set(a.filter((e) => t.existsSync(c(e))).map((e) => e.id)), d = e.get("noto-primary") ?? "", f = (e) => {
		let t = a.find((t) => t.id === e);
		if (!t) throw Error("未知的 Noto Sans 字族");
		return t;
	}, p = (e) => {
		if (u.has(e.id)) {
			try {
				let n = t.readFileSync(c(e));
				if (l(n, e)) return new Uint8Array(n.buffer, n.byteOffset, n.byteLength);
			} catch {}
			u.delete(e.id);
		}
	}, m = !1;
	return e.ui({
		id: "fonts",
		slot: "settings",
		title: "卡片字体"
	}), e.action("fonts", () => ({
		primary: u.has(d) ? d : "",
		fonts: a.map(({ id: e, name: t, size: n }) => ({
			id: e,
			name: t,
			size: n,
			installed: u.has(e)
		}))
	})), e.action("font-primary", (t) => {
		let n = t === "" ? void 0 : f(t);
		if (n && !p(n)) throw Error("请先下载该字体");
		return e.set("noto-primary", n?.id ?? ""), d = n?.id ?? "", !0;
	}), e.action("font-download", async (n, r) => {
		let a = f(n);
		if (m) throw Error("另一个字体正在下载");
		if (p(a)) return !0;
		m = !0;
		let o = AbortSignal.any([
			e.signal,
			r,
			AbortSignal.timeout(9e4)
		]);
		try {
			let n = "https://raw.githubusercontent.com/google/fonts/" + i + "/" + a.path, r = await e.fetch(n, {
				signal: o,
				redirect: "error",
				credentials: "omit"
			});
			if (!r.ok) throw Error("字体下载失败 HTTP " + r.status);
			let d = await x(r, a.size);
			if (!l(d, a)) throw Error("字体校验失败");
			o.throwIfAborted(), t.mkdirSync(s, { recursive: !0 });
			let f = c(a), p = f + ".part";
			try {
				t.writeFileSync(p, d), t.renameSync(p, f);
			} finally {
				t.rmSync(p, { force: !0 });
			}
			return u.add(a.id), !0;
		} finally {
			m = !1;
		}
	}), {
		extras: o,
		bundled: /* @__PURE__ */ new Map(),
		primary() {
			if (!u.has(d)) return;
			let e = f(d), t = p(e);
			return t && {
				name: e.name,
				bytes: t
			};
		},
		fallbacks(e, t, n) {
			let r = 25165824;
			for (let i of a) {
				if (!u.has(i.id) || i.name === n || i.size > r || !sd(i, e)) continue;
				let a = p(i);
				a && (t.push(a), r -= a.length);
			}
		}
	};
}
// src/edges.ts
var ud = 10, dd = 128, ef = 768, tf = 80;
function nf(e, t, n, r) {
	return (Math.abs(e[t] - n[r]) + Math.abs(e[t + 1] - n[r + 1]) + Math.abs(e[t + 2] - n[r + 2])) / 3;
}
function rf(e, t) {
	return (e[t] + 2 * e[t + 1] + e[t + 2]) / 4;
}
function af(e, t) {
	let n = ef / dd, r = 0, i = 0, a = 0, o = 0, s = 0, c = 0;
	for (let l = 0; l < ef; l += n) {
		let u = 0, d = 0, f = 0, p = 0, m = 0, h = 0;
		for (let r = l; r < l + n; r++) {
			let n = r * tf + 36, i = n + 4;
			if (e[n + 3] < 240 || t[i + 3] < 240) continue;
			u++, d += nf(e, n, t, i);
			for (let r = 0; r < 9; r++) {
				let a = n - 4 * r, o = i + 4 * r;
				f += (nf(e, a, e, a - 4) + nf(t, o, t, o + 4)) / 18;
			}
			let a = r ? -80 : tf, o = rf(e, n) - rf(e, n + a), s = rf(t, i) - rf(t, i + a);
			p += Math.abs(o - s), h += (Math.abs(o) + Math.abs(s)) / 2;
			let c = (r >= 53 ? -53 : 53) * tf, l = (r + 155 < ef ? 155 : -155) * tf;
			m += (nf(e, n, t, i + c) + nf(e, n + l, t, i)) / 2;
		}
		if (u < n / 2) continue;
		r++, d /= u, f /= u, p /= u, m /= u, h /= u;
		let g = d <= 7 + 2.2 * f && p <= 8 + 1.6 * f + h;
		g && i++, m < 9 && h < 3 || (a++, s += d, c += m, g && d + 3 < m * .8 && o++);
	}
	return {
		match: r >= dd / 2 && a >= dd / 8 && i >= .78 * r && o >= .55 * a && s < .62 * c,
		valid: r,
		smooth: i,
		informative: a,
		aligned: o,
		meanGap: s / (a || 1),
		meanShifted: c / (a || 1)
	};
}
async function of(e, t, n) {
	if (e.length < 2 || e.some((e) => e.width < ud || e.height < 16)) return !1;
	let r;
	for (let [i, a] of e.entries()) {
		if (n?.throwIfAborted(), a.data === e[i - 1]?.data) return !1;
		let o = await t(a, ef, ud, n);
		if (r && !af(r, o).match) return !1;
		r = o;
	}
	return !0;
}
// src/size.ts
async function sf(e, n, r, i) {
	let a = e / 720, o = Math.floor(Math.min(n, 32e3 / a, Math.sqrt(16e6 / a)));
	for (; o > 0;) {
		r.throwIfAborted();
		let e = await i(o);
		r.throwIfAborted();
		let n = (e.length - e.indexOf(",") - 1) * 3 / 4 - (e.endsWith("==") ? 2 : +!!e.endsWith("="));
		if (n <= 8388608) return e;
		o = Math.floor(o * .9 * Math.sqrt(t / n));
	}
	throw new b("内容过长，无法生成符合附件大小限制的长图。");
}
// src/render.ts
var cf = [
	22,
	33,
	50,
	56,
	56,
	93,
	69,
	29,
	35,
	35,
	48,
	56,
	29,
	35,
	29,
	39,
	56,
	56,
	56,
	56,
	56,
	56,
	56,
	56,
	56,
	56,
	29,
	29,
	56,
	56,
	56,
	48,
	96,
	62,
	66,
	64,
	69,
	59,
	56,
	70,
	73,
	30,
	54,
	66,
	55,
	82,
	73,
	75,
	64,
	75,
	65,
	60,
	60,
	73,
	58,
	89,
	58,
	54,
	60,
	35,
	39,
	35,
	56,
	56,
	61,
	57,
	62,
	51,
	62,
	56,
	34,
	57,
	61,
	28,
	28,
	56,
	29,
	94,
	62,
	61,
	62,
	62,
	40,
	47,
	39,
	61,
	53,
	82,
	51,
	53,
	48,
	35,
	28,
	35,
	56
], lf = /[（《「『【“‘(\[]/u, uf = /[，。、；：！？”’）》」』】…,.!?;:%)\]]/u, df = /[a-zA-Z0-9_]/;
function ep(e, t, n) {
	let r = [];
	for (let i of e.replaceAll("	", "    ").split(/\r?\n/)) {
		let e = ad(i);
		e.length || r.push("");
		let a = 0;
		for (; a < e.length;) {
			let i = a, o = 0, s = a;
			for (; i < e.length;) {
				let r = e[i], c = e[i - 1];
				if (!c || lf.test(c) || uf.test(r) || /\s/.test(r) || df.test(c) && df.test(r) || (s = i), (o += r.length > 1 ? 100 : cf[r.codePointAt(0) - 32] ?? 100) * n > t * 97 && i > a) break;
				i++;
			}
			for (i < e.length && s > a && (i = s), r.push(e.slice(a, i).join("").trimEnd()), a = i; e[a] === " ";) a++;
		}
	}
	return r;
}
async function tp(e, t, n, r, i = !1) {
	let a = /* @__PURE__ */ new Map();
	for (let i of C(e)) r?.throwIfAborted(), a.set(i, n.photo(t.get(i)));
	let { mask: o, hasSprite: s } = n, c = de(e, o), { text: l, muted: u } = Q, d = /* @__PURE__ */ new Set(), f = [];
	function p(e, t, n, r) {
		f.push({
			kind: "sprite",
			key: "icon-" + e,
			x: t,
			y: n,
			size: r
		});
	}
	function m(e, t, n, r, i, a = "start", o = !1) {
		let c = id(n), l = a === "middle" && c.length ? e - r / 2 : e, u = 0;
		function p(e) {
			if (e) {
				f.push({
					kind: "text",
					text: e,
					x: l,
					y: t,
					size: r,
					color: i,
					bold: o,
					center: a === "middle" && !c.length
				});
				for (let t of e) {
					let e = t.codePointAt(0);
					e > 127 && d.add(e), l += (cf[e - 32] ?? 100) * r / 100;
				}
			}
		}
		for (let e of c) p(n.slice(u, e.indices[0])), s(e.url) ? (f.push({
			kind: "sprite",
			key: e.url,
			x: l,
			y: t - r * .85,
			size: r
		}), l += r) : p(e.text), u = e.indices[1];
		p(n.slice(u));
	}
	function h(e, t, n, r, i, a, o = "photo", s = !1) {
		f.push({
			kind: "photo",
			background: a,
			images: e,
			x: t,
			y: n,
			w: r,
			h: i,
			mode: o,
			striped: s,
			radius: Math.min(o === "avatar" ? 12 : 26, r / 2, i / 2)
		});
	}
	async function g(e, t, s, c = !1) {
		let d = c ? 18 : 23, _ = s + d, v = 720 - 2 * _, y = c ? 56 : 82, b = c ? 58 : 82, x = e.name || e.handle || "X", S = e.avatar && a.get(e.avatar), C = {
			kind: "rect",
			x: s,
			y: t,
			w: 720 - s * 2,
			h: 0,
			radius: c ? 22 : 30,
			fill: c ? Q.inset : Q.panel,
			stroke: 2
		};
		f.push(C);
		let w = t + d + (c ? 0 : 6);
		function T(e, t, n = l, r = 12, i = !1) {
			let a = Math.round(t * 1.42);
			for (let r of ep(e, v, t)) r && m(_, w + t, r, t, n, "start", i), w += r ? a : Math.ceil(t * .7);
			w += r;
		}
		let E = e.blocks.flatMap((e) => "pictures" in e ? e.pictures : []), ee = await of(E.map((e) => a.get(e.url)), n.sample, r);
		function D(t) {
			let n = t.map((e) => a.get(e.url)), r = n.reduce((e, t) => Math.max(e, t.height), 0), s = n.map((e) => ({
				image: e,
				width: e.width * r / e.height
			})), c = s.reduce((e, t) => e + t.width, 0), l = n.length > 1 && c * 9 > r * 20, [d, p] = l ? [r, c] : [c, r], g = Math.min(v / d, 3200 / p), y = Math.max(1, d * g), b = Math.max(1, p * g);
			if (w += 8, h(s.map((e) => ({
				image: e.image,
				width: e.width * g
			})), _ + (v - y) / 2, w, y, b, C.fill, l ? "rotate" : "photo", i && e.sensitive), e.video?.duration && b >= 60) {
				let t = e.video.duration, n = t.length * 12 + 20, r = _ + (v + y) / 2 - n - 14, i = w + b - 48;
				f.push({
					kind: "rect",
					x: r,
					y: i,
					w: n,
					h: 34,
					radius: 9,
					fill: "#000000c9"
				}), m(r + n / 2, i + 24, t, 19, "#ffffff", "middle", !0);
			}
			w += b + 10;
			for (let e of t) e.label && T(o(e.label) + " · 预览", 17, u);
		}
		let te = w;
		S ? h([{
			image: S,
			width: y
		}], _, w, y, y, C.fill, "avatar") : (f.push({
			kind: "rect",
			x: _,
			y: w,
			w: y,
			h: y,
			radius: 12,
			fill: Q.border
		}), m(_ + y / 2, w + y / 2 + 10, ad(x)[0], 30, l, "middle")), e.id.includes("*") || f.push({
			kind: "qr",
			url: iu(e),
			x: _ + v - b,
			y: w + (y - b) / 2,
			size: b
		});
		let O = _ + y + 14, k = c ? 21 : 28, A = v - y - b - 50, j = ep(x + (e.verified ? " ✓" : ""), A, k), M = ep(e.video ? "哔哩哔哩" + (e.handle ? "  ·  UID " + e.handle : "") : "@" + e.handle, A, e.video ? 20 : k - 1), N = Math.round(k * 1.35);
		w += Math.max(0, (y - (j.length + M.length) * N) / 2);
		for (let e of j) m(O, w + k, e, k, l, "start", !0), w += N;
		for (let t of M) m(O, w + k - 1, t, e.video ? 20 : k - 1, u), w += N;
		w = Math.max(w, te + y) + (c ? 12 : 18), e.replyingTo && (p("replyTo", _, w + 3, 18), m(_ + 24, w + 18, "@" + e.replyingTo, 18, u), w += 38);
		for (let t of e.blocks) if ("pictures" in t) {
			if (ee) t.pictures[0] === E[0] && D(E);
			else for (let e of t.pictures) D([e]);
		} else {
			if (e.video && t.style === "title") {
				T(t.text, 28, l, 10, !0);
				continue;
			}
			if (e.video && !t.style) {
				w += 6, T(t.text, 21, "#c7c7ce", 8);
				continue;
			}
			let n = t.style === "heading" || t.style === "title" ? 30 : t.style === "aside" ? 18 : c ? 22 : 26;
			T(t.text, n, t.style === "aside" ? u : l);
		}
		e.quote && (w = await g(e.quote, w + 8, _, !0) + 10);
		let { metrics: P, info: F, extra: I } = ru(e);
		if (P.length) {
			w += c ? 6 : 14;
			let e = c ? 24 : 32, t = c ? 19 : 25, n = c ? 8 : 11, r = P.map(({ key: r, count: i }) => {
				let a = Array.from(i).reduce((e, n) => e + (cf[n.charCodeAt(0) - 32] ?? 100) * t / 100, 0);
				return {
					key: r,
					count: i,
					width: e + n + a
				};
			}), i = r.reduce((e, t) => e + t.width, 0), a = Math.min(1, v / (i + 18 * (r.length - 1))), o = (v / a - i) / Math.max(1, r.length - 1), s = 0;
			for (let i of r) p(i.key, _ + s * a, w, e * a), m(_ + (s + e + n) * a, w + (e + t * .72) * a / 2, i.count, t * a, i.key === "喜欢" ? Q.like : l), s += i.width + o;
			w += Math.ceil(a * e) + 12;
		}
		let L = c ? 13 : 14;
		if (T(F, L, u, 0), I.length) {
			let e = I.reduce((e, t) => e + 36 + t.count.length * 8, 0) - 14;
			Array.from(F).reduce((e, t) => e + (cf[t.charCodeAt(0) - 32] ?? 100) * L / 100, 0) + e + 12 > v && (w += 21);
			let t = _ + v - e;
			for (let e of I) p(e.key, t, w - 19, 17), m(t + 22, w - 6, e.count, 14, u), t += 36 + e.count.length * 8;
		}
		let R = w + d - 4;
		return C.h = R - t, R;
	}
	let _ = 20;
	c.missing && (m(24, _ + 17, "更早的上文未展开 · x.com/i/status/" + c.missing, 17, u), _ += 36);
	for (let e of c.posts) _ = await g(e, _, 20) + 20;
	return {
		draw: f,
		height: Math.ceil(_),
		points: d
	};
}
async function np(e, t, n, r = {}) {
	n.throwIfAborted();
	let i = td(r.resources);
	try {
		let { draw: a, height: o, points: s } = await tp(e, t, i, n, r.blurSensitive);
		n.throwIfAborted();
		let c = cd(s, r.fonts);
		return await i.fonts(c.fontBuffers, c.defaultFontFamily), await sf(o, 1080, n, (e) => i.encode(a, e, o, n));
	} finally {
		i.free();
	}
}
// src/index.ts
function rp(e) {
	return [...ie(e).keys()];
}
function ip(e, t, n, r) {
	let i = String(e ?? "").trim();
	if (!i) return t;
	let a = Number(i);
	if (!/^\d+$/.test(i) || a < 1 || a > n) throw Error(`${r}需填写 1 至 ${n} 的整数`);
	return a;
}
var ap = {
	mount: (e, t, n) => {
		if (t.id !== "fonts") return;
		let r = document.createElement("strong");
		r.textContent = "卡片字体";
		let i = document.createElement("p");
		i.textContent = "内置 Noto Sans SC、中日韩补充字形和 Twemoji。下载的字族自动用于补字。主字体立即生效。";
		let a = document.createElement("select");
		a.setAttribute("aria-label", "主字体");
		let o = document.createElement("select");
		o.setAttribute("aria-label", "下载字族");
		let s = document.createElement("small");
		s.setAttribute("role", "status");
		let c = document.createElement("div");
		c.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:center";
		function l(e) {
			let t = document.createElement("button");
			return t.type = "button", t.textContent = e, t;
		}
		let u = l("下载选中字体"), d = l("下载全部"), f = l("停止后续下载"), p = !1, m = !1, h = !1, g = [];
		function _() {
			u.disabled = h || !o.value, d.disabled = h || !o.value, a.disabled = h, o.disabled = h || !o.value, f.hidden = !h;
		}
		let v = (e) => (e / 1048576).toFixed(1) + " MiB", y = [
			"notosansjp",
			"notosanskr",
			"notosanstc",
			"notosanshk"
		];
		async function b(e = "") {
			let t = await n.call("fonts");
			if (p) return;
			g = t.fonts;
			let r = (e) => y.includes(e) ? y.indexOf(e) : y.length;
			g.sort((e, t) => r(e.id) - r(t.id)), a.replaceChildren(new Option("Noto Sans SC（内置）", "")), o.replaceChildren();
			let i = 0;
			for (let e of g) e.installed ? a.add(new Option(e.name, e.id)) : (o.add(new Option(e.name + " · " + v(e.size), e.id)), i += e.size);
			a.value = t.primary, d.textContent = "下载全部剩余 (" + v(i) + ")", s.textContent = e + "已下载 " + (g.length - o.length) + " / " + g.length + " 个可选字族", _();
		}
		async function x(e) {
			if (!h) {
				h = !0, m = !1, _();
				try {
					await b(await e());
				} catch (e) {
					let t = e instanceof Error ? e.message : "操作失败";
					try {
						await b(t + " · ");
					} catch {
						s.textContent = t;
					}
				} finally {
					h = !1, _();
				}
			}
		}
		let S = (e) => x(async () => {
			for (let [t, r] of e.entries()) {
				if (p || m) break;
				s.textContent = "正在下载 " + g.find((e) => e.id === r)?.name + " (" + (t + 1) + "/" + e.length + ")", await n.call("font-download", r);
			}
			return m ? "已停止 · " : "下载完成 · ";
		});
		return a.onchange = () => x(async () => (await n.call("font-primary", a.value), "主字体已更新 · ")), u.onclick = () => S([o.value]), d.onclick = () => S(g.filter((e) => !e.installed).map((e) => e.id)), f.onclick = () => {
			m = !0;
		}, c.append("主字体", a, o, u, d, f), e.append(r, i, c, s), _(), b().catch(() => {
			s.textContent = "无法读取字体目录";
		}), () => {
			p = !0, e.replaceChildren();
		};
	},
	setup(e) {
		let t = ld(e), { values: n } = e, r = ip(n.depth, 12, 40, "回复链最多显示帖数"), i = ip(n.maxLinks, 3, 10, "每条消息最多处理的链接数"), a = au(), o = () => {
			if (e.signal.throwIfAborted(), !a) throw Error("卡片渲染器已关闭");
			return {
				resources: a,
				fonts: t,
				blurSensitive: n.blurSensitive === !0
			};
		}, s = Promise.resolve();
		e.dispose(async () => {
			await s, a = void 0, t.bundled.clear();
		}), e.action("test-render", async (t, n) => {
			let r = AbortSignal.any([
				e.signal,
				n,
				AbortSignal.timeout(15e3)
			]), i = s.then(async () => {
				let e = await np({ posts: [{
					id: "1",
					handle: "test",
					name: "渲染自检",
					verified: !1,
					date: "",
					blocks: [{ text: "简繁體 · 日本語 · 한글 · Pi Bot 👩🏽‍💻 🇯🇵" }],
					stats: []
				}] }, /* @__PURE__ */ new Map(), r, o()), t = Buffer.from(e.slice(e.indexOf(",") + 1), "base64");
				if (t.readUInt32BE(0) !== 0x89504e47) throw new b("无效的卡片图片");
				return {
					ok: !0,
					pages: 1,
					bytes: t.length
				};
			});
			return s = i.then(() => {}, () => {}), i;
		}), e.on("bot.message", async (t, a) => {
			let l = [...ie(t).values()].slice(0, i);
			if (!l.length) return;
			let u = AbortSignal.any([e.signal, a.signal]), d = s.then(async () => {
				let i = /* @__PURE__ */ new Set();
				for (let a of l) {
					if (u.aborted) return;
					let s = AbortSignal.any([u, AbortSignal.timeout(9e4)]);
					try {
						let l, u = a.id;
						if (a.platform === "bili") {
							let t = await z(e.fetch, a, s);
							if (i.has(t.id + ":" + t.page)) continue;
							let n = await re(e.fetch, t, s), r = n.id + ":" + t.page;
							if (i.has(r)) continue;
							i.add(r), u = n.id + (t.page > 1 ? "-p" + t.page : ""), l = { posts: [n] };
						} else l = await _(a.id, (t) => te(e.fetch, n, t, s, t === a.id ? a.link : void 0), r, s);
						let d = await w(e.fetch, l, s), f = o(), p = await np(l, d, s, f);
						s.throwIfAborted();
						let m = f.resources.mask(u).replaceAll("*", "_");
						await t.reply([c.image(p, `${a.platform}-${m}.png`)], { quote: !0 });
					} catch (e) {
						if (u.aborted) return;
						let n = e instanceof b ? e.message : s.aborted ? "处理超时。" : "获取或发送图片失败。";
						await t.reply((a.platform === "x" ? "X" : "B 站") + " 卡片 · " + n, { quote: !0 });
					}
				}
			});
			s = d.catch(() => {}), await d;
		});
	}
};
export { ap as default, rp as links };
