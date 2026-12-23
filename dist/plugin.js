import { existsSync as e, readFileSync as t } from "node:fs";
import { dirname as n, join as r } from "node:path";
import { fileURLToPath as i } from "node:url";
import { gunzipSync as a } from "node:zlib";
// pi-bot/segments.ts
var o = 8388608, s = (e) => e.type === "image" || e.type === "audio" || e.type === "video" || e.type === "file";
function c(e) {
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
function l(e, t, n = !1) {
	if (e !== void 0 || n) {
		if (typeof e != "string" || !e || e.length > t || /[\0-\x1f\x7f]/.test(e)) throw Error("消息段属性无效");
		return e;
	}
}
function u(e, t) {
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
function d(e) {
	if (!e || typeof e != "object" || Array.isArray(e) || Object.keys(e).length > 32) throw Error("消息段属性无效");
	let t = {};
	for (let [n, r] of Object.entries(e)) {
		if (!/^[a-z][\w.-]{0,63}$/i.test(n) || Object.hasOwn(Object.prototype, n) || typeof r != "string" || r.includes("\0")) throw Error("消息段属性无效");
		t[n] = r;
	}
	return t;
}
function f(e) {
	if (!Array.isArray(e) || !e.length || e.length > 128) throw Error("消息需要 1 至 128 个消息段");
	let t = 0, n = 0, r = 0;
	return e.map((e) => {
		if (!e || typeof e != "object") throw Error("消息段无效");
		let i = e.type;
		if (i === "text") {
			if (typeof e.text != "string" || !e.text || e.text.length > 16e3 || e.text.includes("\0")) throw Error("文本段无效");
			return {
				type: i,
				text: e.text
			};
		}
		let a = l(e.name, 255), o = (e) => {
			let t = d(e);
			if ((n += JSON.stringify(t).length) > 65536) throw Error("扩展消息段数据过大");
			return t;
		};
		if (i === "custom") {
			let t = l(e.kind, 100, !0);
			if (!/^[a-z][\w-]*:[\w.-]+$/i.test(t)) throw Error("扩展消息段需要命名空间");
			return {
				type: i,
				kind: t,
				name: a,
				data: o(e.data),
				expandable: e.expandable === !0
			};
		}
		if (i === "at" || i === "face") {
			let t = l(e.id, 128, !0);
			if (!t.trim()) throw Error("无效的消息段 ID");
			return i === "at" ? {
				type: i,
				id: t,
				name: a
			} : {
				type: i,
				id: t,
				name: a,
				emoji: l(e.emoji, 32)
			};
		}
		if (!s(e)) throw Error("未知的消息段类型");
		let c = l(e.ref, 2048), f = e.src === void 0 ? void 0 : u(e.src, e.type);
		if (!f && !c) throw Error("缺少媒体来源");
		let p = e.size;
		if (f?.startsWith("data:") && (p = (f.length - f.indexOf(",") - 1) * 3 / 4 - (f.endsWith("==") ? 2 : +!!f.endsWith("=")), t += p), p !== void 0 && (!Number.isSafeInteger(p) || p < 0)) throw Error("无效的文件大小");
		if (++r > 12 || t > 8388608) throw Error("每条消息最多 12 个附件，内嵌数据合计不超过 8 MiB");
		return {
			type: e.type,
			src: f,
			ref: c,
			name: a,
			size: p,
			options: e.options ? o(e.options) : void 0
		};
	});
}
var p = {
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
		let t = f(e), n = t.map(c).join("");
		if (!n.trim() || n.length > 16e3) throw Error("消息为空或过长");
		return {
			segments: t,
			text: n
		};
	}
}, m = (e) => Array.isArray(e) ? e.filter((e) => e && typeof e == "object") : [], h = (e) => typeof e == "string" ? e : "", g = (e) => h(e).trim().replace(/^配图\s*(?:\d+\s*)?(?:[：:]\s*|$)/u, ""), _ = (e) => /^[1-9]\d{0,19}$/.test(h(e)) ? h(e) : void 0, v = (e) => e.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
function ee(e) {
	let t = [];
	e.title && t.push({
		style: "title",
		text: h(e.title)
	});
	let n = e.content_state, r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Set();
	function a(e) {
		let t = e?.media_info, n = h(t?.original_img_url || t?.preview_image?.original_img_url);
		if (n) return {
			url: n,
			alt: g(e?.media_metadata?.alt_text?.text)
		};
	}
	let o = a(e.cover_media);
	o && (t.push({ pictures: [o] }), i.add(o.url));
	for (let t of m(e.media_entities)) {
		let e = a(t);
		e && r.set(String(t.media_id ?? t.id), e);
	}
	let s = new Map(m(n?.entityMap).map((e) => [String(e.key), e.value])), c = 0;
	for (let e of m(n?.blocks)) {
		let n = h(e.text), a = [];
		for (let t of m(e.entityRanges).reverse()) {
			let e = s.get(String(t.key))?.data;
			if (e) {
				for (let t of m(e.mediaItems)) {
					let e = r.get(String(t.mediaId));
					e && (a.push(e), i.add(e.url));
				}
				if (e.url) {
					let r = t.offset + t.length;
					n.slice(t.offset, r) !== e.url && (n = n.slice(0, r) + " (" + h(e.url) + ")" + n.slice(r));
				}
				_(e.tweetId) && (n += " https://x.com/i/status/" + e.tweetId), e.markdown && (n += h(e.markdown));
			}
		}
		let o = h(e.type);
		o === "ordered-list-item" ? n = ++c + ". " + n : c = 0, o === "unordered-list-item" && (n = "• " + n), (n.trim() || !a.length) && t.push({
			text: n,
			style: o.startsWith("header") ? "heading" : o === "blockquote" ? "aside" : o === "code-block" ? "code" : void 0
		}), a.length && t.push({ pictures: a });
	}
	if (!n?.blocks?.length) {
		let n = h(e.plain_text || e.preview_text);
		n && t.push({ text: n }), e.plain_text || t.push({
			text: "文章正文未返回，请打开原帖阅读全文",
			style: "aside"
		});
	}
	for (let e of r.values()) i.has(e.url) || t.push({ pictures: [e] });
	return t;
}
function y(e) {
	let t = new Map(m(e?.legacy?.binding_values).map((e) => [e.key, e.value])), n = (e) => h(t.get(e)?.string_value), r = [], i = h(t.get("thumbnail_image_large")?.image_value?.url || t.get("photo_image_full_size_large")?.image_value?.url);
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
function b(e, t = 0) {
	let n = e?.tweet ?? e, r = n?.legacy, i = n?.core?.user_results?.result, a = _(n?.rest_id ?? r?.id_str);
	if (!n || !r || !a || !i || i.privacy?.protected || i.legacy?.protected || i.__typename === "UserUnavailable") return;
	let o = n.note_tweet?.note_tweet_results?.result, s = n.article?.article_results?.result, c = o?.entity_set ?? r.entities, l = h(o?.text || r.full_text), u = m(r.extended_entities?.media), d = u.length ? u : m(r.entities?.media), f = [];
	for (let e of d) {
		let t = h(e.media_url_https);
		t && (f.push({
			url: t,
			alt: g(e.ext_alt_text),
			label: e.type === "video" ? "视频" : e.type === "animated_gif" ? "GIF" : void 0
		}), e.url && (l = l.replaceAll(h(e.url), "")));
	}
	for (let e of m(c?.urls)) e.url && e.expanded_url && (l = l.replaceAll(h(e.url), () => h(e.expanded_url)));
	let p = [], x = [
		h(n.community_results?.result?.name),
		h(r.place?.full_name),
		n.edit_control?.edit_tweet_ids?.length > 1 ? "已编辑" : "",
		r.possibly_sensitive ? "可能包含敏感内容" : ""
	].filter(Boolean);
	x.length && p.push({
		text: x.join(" · "),
		style: "aside"
	}), l.trim() && p.push({ text: v(l.trimEnd()) }), f.length && p.push({ pictures: f }), s && p.push(...ee(s)), p.push(...y(n.card));
	let S = t < 3 ? b(n.quoted_status_result?.result, t + 1) : void 0;
	if (r.is_quote_status && !S) {
		let e = _(r.quoted_status_id_str), t = h(r.quoted_status_permalink?.expanded) || (e ? "https://x.com/i/status/" + e : "");
		t && !l.includes(t) && p.push({
			text: t,
			style: "aside"
		});
	}
	let C = h(n.birdwatch_pivot?.subtitle?.text);
	C && p.push({
		style: "aside",
		text: "社区附注 · " + C
	});
	let w = {
		回复: r.reply_count,
		转帖: r.retweet_count,
		引用: r.quote_count,
		喜欢: r.favorite_count,
		收藏: r.bookmark_count,
		浏览: n.views?.count
	}, T = [];
	for (let [e, t] of Object.entries(w)) /^\d+$/.test(String(t)) && T.push([e, String(t)]);
	return {
		id: a,
		parent: _(r.in_reply_to_status_id_str),
		replyingTo: h(r.in_reply_to_screen_name),
		name: h(i.core?.name || i.legacy?.name),
		handle: h(i.core?.screen_name || i.legacy?.screen_name),
		avatar: h(i.avatar?.image_url || i.legacy?.profile_image_url_https),
		verified: !!(i.is_blue_verified || i.verification?.verified || i.legacy?.verified),
		date: h(r.created_at),
		blocks: p,
		quote: S,
		stats: T
	};
}
function x(e) {
	let t = /* @__PURE__ */ new Map(), n = e.data, r = n?.threaded_conversation_with_injections_v2 ?? n?.threaded_conversation_with_injections;
	function i(e, n) {
		if (e?.promotedMetadata) return;
		let r = b(e?.tweet_results?.result);
		r && (n === "tweet-" + r.id || !t.has(r.id)) && t.set(r.id, r);
	}
	for (let e of m(r?.instructions)) {
		for (let t of [...m(e.entries), e.entry]) {
			let n = t?.content;
			i(n?.itemContent, e.type === "TimelineAddEntries" ? t?.entryId : void 0);
			for (let e of m(n?.items)) i(e.item?.itemContent);
		}
		for (let t of m(e.moduleItems)) i(t.item?.itemContent);
	}
	return t;
}
async function S(e, t, n, r) {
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
// src/query.ts
var C = "aUKBHJiWfuwX9tKsR-UKhg";
function w(e, t = C) {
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
var T = class extends Error {};
function te(e) {
	let t = String(e.cookie ?? "").trim().replace(/^cookie:\s*/i, ""), n = String(e.auth ?? "").trim().replace(/^authorization:\s*/i, "").replace(/^bearer\s+/i, ""), r = String(e.xcsrf ?? "").trim().replace(/^x-csrf-token:\s*/i, "") || t.match(/(?:^|;\s*)ct0=([^;\s]+)/)?.[1];
	if (!/(?:^|;\s*)auth_token=[^;\s]+/.test(t) || /[^\x20-\x7e]/.test(t)) throw new T("请检查 X 会话 Cookie，需包含 auth_token。");
	if (!/^[\x21-\x7e]+$/.test(n)) throw new T("请检查 Authorization。");
	if (!r || !/^[\x21-\x7e]+$/.test(r)) throw new T("请填写 X-CSRF-Token 或在 Cookie 中提供 ct0。");
	return {
		cookie: t,
		authorization: "Bearer " + n,
		"x-csrf-token": r,
		"x-twitter-active-user": "yes",
		"x-twitter-auth-type": "OAuth2Session",
		"x-twitter-client-language": "zh-cn"
	};
}
async function E(e, t) {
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
var D = /(?<![\w./@%?=&-])(?:https?:\/\/)?(?:(?:www|mobile)\.)?x\.com\/(?:[a-z0-9_]{1,15}\/status(?:es)?|i\/web\/status)\/([1-9]\d{0,19})(?![\w-])(?:\/(?:photo|video)\/\d+)?\/?(?:[?#][a-z0-9_~%&=+.:/?#-]*)?/gi;
async function O(e, t, n, r, i) {
	let a = te(t), o = await e(w(n, String(t.queryId || "").trim() || void 0), {
		method: "GET",
		redirect: "error",
		signal: AbortSignal.any([r, AbortSignal.timeout(18e3)]),
		headers: {
			...a,
			"user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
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
	if (!o.ok) throw await o.body?.cancel(), o.status === 401 || o.status === 403 ? new T("X 会话不可用，请检查 Cookie、Authorization、X-CSRF-Token 或访问权限。") : o.status === 429 ? new T("X 请求过于频繁，请稍后再试。") : o.status === 404 ? new T("X TweetDetail 返回 HTTP 404。请核对帖子链接、查询 ID 和会话。") : new T("X 请求失败，HTTP " + o.status);
	let s = x(JSON.parse((await E(o, 0xc00000)).toString("utf8")));
	if (!s.has(n)) throw new T("X 未返回可分享的帖子，请检查链接、会话或可见范围。");
	return s;
}
async function k(e, t, n) {
	let r = /* @__PURE__ */ new Set();
	function i(e) {
		for (let t of e.blocks) if ("pictures" in t) for (let e of t.pictures) r.add(e.url);
		e.quote && i(e.quote), e.avatar && r.add(e.avatar);
	}
	t.posts.forEach(i);
	let a = /* @__PURE__ */ new Map(), o = r.values(), s = 1048576, c = 32 * s;
	return await Promise.all(Array.from({ length: 4 }, async function() {
		for (let t of o) {
			if (n.throwIfAborted(), c <= 0) break;
			try {
				let r = new URL(t);
				if (r.origin !== "https://pbs.twimg.com" || r.username || r.password) continue;
				r.pathname.startsWith("/media/") && r.searchParams.set("name", "orig");
				let i = await e(r.href, {
					redirect: "error",
					signal: AbortSignal.any([n, AbortSignal.timeout(12e3)])
				}), o = i.headers.get("content-type")?.split(";")[0]?.toLowerCase();
				if (!i.ok || !o || !/^image\/(jpeg|png|webp|gif|avif)$/.test(o)) {
					await i.body?.cancel();
					continue;
				}
				let l = await E(i, Math.min(8 * s, c));
				if (l.length > c) continue;
				c -= l.length, a.set(t, `data:${o};base64,${l.toString("base64")}`);
			} catch {
				n.throwIfAborted();
			}
		}
	})), a;
}
// src/assets.ts
var A = n(i(import.meta.url)), ne = e(r(A, "assets")) ? A : r(A, "..");
function re(e) {
	return t(r(ne, "assets", e));
}
// src/mask.ts
var ie = class {
	next = /* @__PURE__ */ new Map();
	terminal = !1;
};
function ae(e) {
	return e.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}
function oe() {
	let e = new ie();
	for (let t of re("politics.txt").toString("utf8").split(/\r?\n/)) {
		let n = ae(t);
		if (!n) continue;
		let r = e;
		for (let e of n) {
			let t = r.next.get(e);
			t || (t = new ie(), r.next.set(e, t)), r = t;
		}
		r.terminal = !0;
	}
	if (!e.next.size) throw Error("政治词库为空");
	return e;
}
var se;
function j(e) {
	if (!e) return e;
	let t = se ??= oe(), n = Array.from(e), r = [], i = [];
	for (let e = 0; e < n.length; e++) for (let t of ae(n[e])) r.push(t), i.push(e);
	for (let e = 0; e < r.length; e++) {
		let a = t, o = -1;
		for (let t = e; t < r.length && (a = a.next.get(r[t])); t++) a.terminal && (o = i[t]);
		for (let t = i[e]; t <= o; t++) n[t] !== "\n" && n[t] !== "\r" && (n[t] = "*");
	}
	return n.join("");
}
function ce(e) {
	return {
		...e,
		id: j(e.id),
		name: j(e.name),
		handle: j(e.handle),
		date: Number.isFinite(Date.parse(e.date)) ? e.date : j(e.date),
		replyingTo: e.replyingTo && j(e.replyingTo),
		blocks: e.blocks.map((e) => "text" in e ? {
			...e,
			text: j(e.text)
		} : e),
		quote: e.quote && ce(e.quote)
	};
}
function le(e, t) {
	return [
		e.label ? j(e.label) + " · 预览" : "",
		t ? "" : "未能加载 " + j(e.url),
		e.alt && j(e.alt)
	].filter(Boolean).join(" · ");
}
// node_modules/@resvg/resvg-wasm/index.mjs
var M, N = Array(128).fill(void 0);
N.push(void 0, null, !0, !1);
var P = N.length;
function F(e) {
	P === N.length && N.push(N.length + 1);
	let t = P;
	return P = N[t], N[t] = e, t;
}
function I(e) {
	return N[e];
}
function L(e) {
	let t = I(e);
	return function(e) {
		e < 132 || (N[e] = P, P = e);
	}(e), t;
}
var R = 0, z = null;
function B() {
	return (z === null || z.byteLength === 0) && (z = new Uint8Array(M.memory.buffer)), z;
}
var V = typeof TextEncoder < "u" ? new TextEncoder("utf-8") : { encode: () => {
	throw Error("TextEncoder not available");
} }, ue = typeof V.encodeInto == "function" ? function(e, t) {
	return V.encodeInto(e, t);
} : function(e, t) {
	let n = V.encode(e);
	return t.set(n), {
		read: e.length,
		written: n.length
	};
};
function H(e, t, n) {
	if (n === void 0) {
		let n = V.encode(e), r = t(n.length, 1) >>> 0;
		return B().subarray(r, r + n.length).set(n), R = n.length, r;
	}
	let r = e.length, i = t(r, 1) >>> 0, a = B(), o = 0;
	for (; o < r; o++) {
		let t = e.charCodeAt(o);
		if (t > 127) break;
		a[i + o] = t;
	}
	if (o !== r) {
		o !== 0 && (e = e.slice(o)), i = n(i, r, r = o + e.length * 3, 1) >>> 0;
		let t = B().subarray(i + o, i + r), a = ue(e, t);
		o += a.written, i = n(i, r, o, 1) >>> 0;
	}
	return R = o, i;
}
function U(e) {
	return e == null;
}
var W = null;
function G() {
	return (W === null || W.byteLength === 0) && (W = new Int32Array(M.memory.buffer)), W;
}
var de = typeof TextDecoder < "u" ? new TextDecoder("utf-8", {
	ignoreBOM: !0,
	fatal: !0
}) : { decode: () => {
	throw Error("TextDecoder not available");
} };
typeof TextDecoder < "u" && de.decode();
function K(e, t) {
	return e >>>= 0, de.decode(B().subarray(e, e + t));
}
function et(e, t) {
	if (!(e instanceof t)) throw Error(`expected instance of ${t.name}`);
	return e.ptr;
}
var tt = typeof FinalizationRegistry > "u" ? {
	register: () => {},
	unregister: () => {}
} : new FinalizationRegistry((e) => M.__wbg_bbox_free(e >>> 0)), nt = class e {
	static __wrap(t) {
		t >>>= 0;
		let n = Object.create(e.prototype);
		return n.__wbg_ptr = t, tt.register(n, n.__wbg_ptr, n), n;
	}
	__destroy_into_raw() {
		let e = this.__wbg_ptr;
		return this.__wbg_ptr = 0, tt.unregister(this), e;
	}
	free() {
		let e = this.__destroy_into_raw();
		M.__wbg_bbox_free(e);
	}
	get x() {
		return M.__wbg_get_bbox_x(this.__wbg_ptr);
	}
	set x(e) {
		M.__wbg_set_bbox_x(this.__wbg_ptr, e);
	}
	get y() {
		return M.__wbg_get_bbox_y(this.__wbg_ptr);
	}
	set y(e) {
		M.__wbg_set_bbox_y(this.__wbg_ptr, e);
	}
	get width() {
		return M.__wbg_get_bbox_width(this.__wbg_ptr);
	}
	set width(e) {
		M.__wbg_set_bbox_width(this.__wbg_ptr, e);
	}
	get height() {
		return M.__wbg_get_bbox_height(this.__wbg_ptr);
	}
	set height(e) {
		M.__wbg_set_bbox_height(this.__wbg_ptr, e);
	}
}, rt = typeof FinalizationRegistry > "u" ? {
	register: () => {},
	unregister: () => {}
} : new FinalizationRegistry((e) => M.__wbg_renderedimage_free(e >>> 0)), it = class e {
	static __wrap(t) {
		t >>>= 0;
		let n = Object.create(e.prototype);
		return n.__wbg_ptr = t, rt.register(n, n.__wbg_ptr, n), n;
	}
	__destroy_into_raw() {
		let e = this.__wbg_ptr;
		return this.__wbg_ptr = 0, rt.unregister(this), e;
	}
	free() {
		let e = this.__destroy_into_raw();
		M.__wbg_renderedimage_free(e);
	}
	get width() {
		return M.renderedimage_width(this.__wbg_ptr) >>> 0;
	}
	get height() {
		return M.renderedimage_height(this.__wbg_ptr) >>> 0;
	}
	asPng() {
		try {
			let n = M.__wbindgen_add_to_stack_pointer(-16);
			M.renderedimage_asPng(n, this.__wbg_ptr);
			var e = G()[n / 4 + 0], t = G()[n / 4 + 1];
			if (G()[n / 4 + 2]) throw L(t);
			return L(e);
		} finally {
			M.__wbindgen_add_to_stack_pointer(16);
		}
	}
	get pixels() {
		return L(M.renderedimage_pixels(this.__wbg_ptr));
	}
}, at = typeof FinalizationRegistry > "u" ? {
	register: () => {},
	unregister: () => {}
} : new FinalizationRegistry((e) => M.__wbg_resvg_free(e >>> 0)), ot = class {
	__destroy_into_raw() {
		let e = this.__wbg_ptr;
		return this.__wbg_ptr = 0, at.unregister(this), e;
	}
	free() {
		let e = this.__destroy_into_raw();
		M.__wbg_resvg_free(e);
	}
	constructor(e, t, n) {
		try {
			let s = M.__wbindgen_add_to_stack_pointer(-16);
			var r = U(t) ? 0 : H(t, M.__wbindgen_malloc, M.__wbindgen_realloc), i = R;
			M.resvg_new(s, F(e), r, i, U(n) ? 0 : F(n));
			var a = G()[s / 4 + 0], o = G()[s / 4 + 1];
			if (G()[s / 4 + 2]) throw L(o);
			return this.__wbg_ptr = a >>> 0, this;
		} finally {
			M.__wbindgen_add_to_stack_pointer(16);
		}
	}
	get width() {
		return M.resvg_width(this.__wbg_ptr);
	}
	get height() {
		return M.resvg_height(this.__wbg_ptr);
	}
	render() {
		try {
			let n = M.__wbindgen_add_to_stack_pointer(-16);
			M.resvg_render(n, this.__wbg_ptr);
			var e = G()[n / 4 + 0], t = G()[n / 4 + 1];
			if (G()[n / 4 + 2]) throw L(t);
			return it.__wrap(e);
		} finally {
			M.__wbindgen_add_to_stack_pointer(16);
		}
	}
	toString() {
		let e, t;
		try {
			let i = M.__wbindgen_add_to_stack_pointer(-16);
			M.resvg_toString(i, this.__wbg_ptr);
			var n = G()[i / 4 + 0], r = G()[i / 4 + 1];
			return e = n, t = r, K(n, r);
		} finally {
			M.__wbindgen_add_to_stack_pointer(16), M.__wbindgen_free(e, t, 1);
		}
	}
	innerBBox() {
		let e = M.resvg_innerBBox(this.__wbg_ptr);
		return e === 0 ? void 0 : nt.__wrap(e);
	}
	getBBox() {
		let e = M.resvg_getBBox(this.__wbg_ptr);
		return e === 0 ? void 0 : nt.__wrap(e);
	}
	cropByBBox(e) {
		et(e, nt), M.resvg_cropByBBox(this.__wbg_ptr, e.__wbg_ptr);
	}
	imagesToResolve() {
		try {
			let n = M.__wbindgen_add_to_stack_pointer(-16);
			M.resvg_imagesToResolve(n, this.__wbg_ptr);
			var e = G()[n / 4 + 0], t = G()[n / 4 + 1];
			if (G()[n / 4 + 2]) throw L(t);
			return L(e);
		} finally {
			M.__wbindgen_add_to_stack_pointer(16);
		}
	}
	resolveImage(e, t) {
		try {
			let r = M.__wbindgen_add_to_stack_pointer(-16), i = H(e, M.__wbindgen_malloc, M.__wbindgen_realloc), a = R;
			M.resvg_resolveImage(r, this.__wbg_ptr, i, a, F(t));
			var n = G()[r / 4 + 0];
			if (G()[r / 4 + 1]) throw L(n);
		} finally {
			M.__wbindgen_add_to_stack_pointer(16);
		}
	}
};
async function st(e, t) {
	if (typeof Response == "function" && e instanceof Response) {
		if (typeof WebAssembly.instantiateStreaming == "function") try {
			return await WebAssembly.instantiateStreaming(e, t);
		} catch (t) {
			if (e.headers.get("Content-Type") != "application/wasm") console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", t);
			else throw t;
		}
		let n = await e.arrayBuffer();
		return await WebAssembly.instantiate(n, t);
	}
	{
		let n = await WebAssembly.instantiate(e, t);
		return n instanceof WebAssembly.Instance ? {
			instance: n,
			module: e
		} : n;
	}
}
function ct() {
	let e = {};
	return e.wbg = {}, e.wbg.__wbg_new_28c511d9baebfa89 = function(e, t) {
		return F(Error(K(e, t)));
	}, e.wbg.__wbindgen_memory = function() {
		return F(M.memory);
	}, e.wbg.__wbg_buffer_12d079cc21e14bdb = function(e) {
		return F(I(e).buffer);
	}, e.wbg.__wbg_newwithbyteoffsetandlength_aa4a17c33a06e5cb = function(e, t, n) {
		return F(new Uint8Array(I(e), t >>> 0, n >>> 0));
	}, e.wbg.__wbindgen_object_drop_ref = function(e) {
		L(e);
	}, e.wbg.__wbg_new_63b92bc8671ed464 = function(e) {
		return F(new Uint8Array(I(e)));
	}, e.wbg.__wbg_values_839f3396d5aac002 = function(e) {
		return F(I(e).values());
	}, e.wbg.__wbg_next_196c84450b364254 = function() {
		return function(e, t) {
			try {
				return e.apply(this, t);
			} catch (e) {
				M.__wbindgen_exn_store(F(e));
			}
		}(function(e) {
			return F(I(e).next());
		}, arguments);
	}, e.wbg.__wbg_done_298b57d23c0fc80c = function(e) {
		return I(e).done;
	}, e.wbg.__wbg_value_d93c65011f51a456 = function(e) {
		return F(I(e).value);
	}, e.wbg.__wbg_instanceof_Uint8Array_2b3bbecd033d19f6 = function(e) {
		let t;
		try {
			t = I(e) instanceof Uint8Array;
		} catch {
			t = !1;
		}
		return t;
	}, e.wbg.__wbindgen_string_get = function(e, t) {
		let n = I(t), r = typeof n == "string" ? n : void 0;
		var i = U(r) ? 0 : H(r, M.__wbindgen_malloc, M.__wbindgen_realloc), a = R;
		G()[e / 4 + 1] = a, G()[e / 4 + 0] = i;
	}, e.wbg.__wbg_new_16b304a2cfa7ff4a = function() {
		return F([]);
	}, e.wbg.__wbindgen_string_new = function(e, t) {
		return F(K(e, t));
	}, e.wbg.__wbg_push_a5b05aedc7234f9f = function(e, t) {
		return I(e).push(I(t));
	}, e.wbg.__wbg_length_c20a40f15020d68a = function(e) {
		return I(e).length;
	}, e.wbg.__wbg_set_a47bac70306a19a7 = function(e, t, n) {
		I(e).set(I(t), n >>> 0);
	}, e.wbg.__wbindgen_throw = function(e, t) {
		throw Error(K(e, t));
	}, e;
}
async function lt(e) {
	if (M !== void 0) return M;
	e === void 0 && (e = new URL("index_bg.wasm", void 0));
	let t = ct();
	(typeof e == "string" || typeof Request == "function" && e instanceof Request || typeof URL == "function" && e instanceof URL) && (e = fetch(e));
	let { instance: n, module: r } = await st(await e, t);
	return function(e, t) {
		return M = e.exports, lt.__wbindgen_wasm_module = t, z = W = null, M;
	}(n, r);
}
var ut = lt, dt = !1, en = async (e) => {
	if (dt) throw Error("Already initialized. The `initWasm()` function can be used only once.");
	await ut(await e), dt = !0;
}, tn = class extends ot {
	constructor(e, t) {
		if (!dt) throw Error("Wasm has not been initialized. Call `initWasm()` function.");
		let n = t?.font;
		if (n && nn(n)) {
			let r = {
				...t,
				font: {
					...n,
					fontBuffers: void 0
				}
			};
			super(e, JSON.stringify(r), n.fontBuffers);
		} else super(e, JSON.stringify(t));
	}
};
function nn(e) {
	return Object.prototype.hasOwnProperty.call(e, "fontBuffers");
}
// node_modules/image-size/dist/esm/types/bmp.js
var rn = {
	validate: (e) => e.is(0, "BM"),
	calculate: (e) => ({
		height: Math.abs(e.i32le(22)),
		width: e.u32le(18)
	})
}, an = 1, on = 6, sn = 16;
function cn(e, t) {
	let n = e.u8(t);
	return n === 0 ? 256 : n;
}
function ln(e, t) {
	let n = on + t * sn;
	return {
		height: cn(e, n + 1),
		width: cn(e, n)
	};
}
var un = {
	validate(e) {
		let t = e.u16le(0), n = e.u16le(4);
		return t !== 0 || n === 0 ? !1 : e.u16le(2) === an;
	},
	calculate(e) {
		let t = e.u16le(4);
		if (on + t * sn > e.byteLength) throw TypeError("Invalid ICO");
		let n = ln(e, 0);
		if (t === 1) return n;
		let r = [];
		for (let n = 0; n < t; n += 1) r.push(ln(e, n));
		return {
			width: n.width,
			height: n.height,
			images: r
		};
	}
}, dn = 2, er = {
	validate(e) {
		let t = e.u16le(0), n = e.u16le(4);
		return t !== 0 || n === 0 ? !1 : e.u16le(2) === dn;
	},
	calculate: (e) => un.calculate(e)
}, tr = {
	validate: (e) => e.u32le(0) === 542327876,
	calculate: (e) => ({
		height: e.u32le(12),
		width: e.u32le(16)
	})
}, nr = {
	validate: (e) => e.is(0, "GIF8") && (e.u8(4) === 55 || e.u8(4) === 57) && e.u8(5) === 97,
	calculate: (e) => ({
		height: e.u16le(8),
		width: e.u16le(6)
	})
}, rr = 8, ir = 16, ar = (e) => e.charCodeAt(0) << 24 | e.charCodeAt(1) << 16 | e.charCodeAt(2) << 8 | e.charCodeAt(3);
function or(e, t, n) {
	let r = e.byteLength - t;
	if (r < rr) return;
	let i = e.u32be(t), a;
	if (i === 1) {
		if (r < ir) return;
		let n = e.u64be(t + 8);
		if (n < BigInt(ir) || n > BigInt(r)) return;
		a = Number(n);
	} else a = i === 0 ? r : i;
	if (!(r < a)) return {
		offset: t,
		size: a,
		matches: e.u32be(t + 4) === n
	};
}
function q(e, t, n) {
	let r = ar(t), i = n;
	for (; i < e.byteLength && !(e.byteLength - i < rr);) {
		let n = or(e, i, r);
		if (!n) break;
		if (n.matches) return {
			name: t,
			offset: n.offset,
			size: n.size
		};
		i += Math.max(n.size, rr);
	}
}
// node_modules/image-size/dist/esm/types/heif.js
var sr = new Map(Object.keys({
	avif: "avif",
	avis: "avif",
	mif1: "heif",
	msf1: "heif",
	heic: "heic",
	heix: "heic",
	hevc: "heic",
	hevx: "heic"
}).map((e) => [ar(e), e])), cr = (e, t, n, r) => {
	if (t.size < 40) return;
	let i = e.u32be(t.offset + 8), a = e.u32be(t.offset + 12), o = e.u32be(t.offset + 16), s = e.u32be(t.offset + 20);
	if (a === 0 || s === 0) return;
	let c = Math.round(i / a), l = Math.round(o / s);
	if (!(c <= 0 || l <= 0) && !(c > n || l > r)) return {
		width: c,
		height: l
	};
}, lr = (e, t) => {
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
}, ur = (e, t) => {
	if (t) for (let n of e) {
		let e = t.get(n);
		if (e !== void 0) return e;
	}
}, dr = (e, t, n, r) => {
	if (!t || !n) return;
	let i = q(e, "ipma", r.offset + r.size);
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
}, ei = (e) => {
	let t = /* @__PURE__ */ new Map();
	if (e) for (let n of e.values()) for (let e of n) t.has(e) || t.set(e, n);
	return (e) => t.get(e);
}, ti = (e, t) => {
	e.length > 0 && !e[e.length - 1] && (e[e.length - 1] = t);
}, ni = {
	validate(e) {
		if (!e.is(4, "ftyp")) return !1;
		let t = q(e, "ftyp", 0);
		return t ? sr.has(e.u32be(t.offset + 8)) : !1;
	},
	calculate(e) {
		let t = q(e, "meta", 0), n = t && q(e, "iprp", t.offset + 12), r = n && q(e, "ipco", n.offset + 8);
		if (!r) throw TypeError("Invalid HEIF, no ipco box found");
		let i = sr.get(e.u32be(8)), a = [], o = [], s = [], c = [], l = /* @__PURE__ */ new Map(), u = 1, d = r.offset + 8, f = r.offset + r.size, p, m, h, g, _ = 1;
		for (; d + 8 <= f;) {
			let t = e.u32be(d);
			if (t < 8 || d + t > f) break;
			if (e.is(d + 4, "ispe")) {
				if (t < 20) throw TypeError("Invalid HEIF");
				let n = e.u32be(d + 12), r = e.u32be(d + 16);
				u = lr(p, m);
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
				l.set(_, e), ti(c, e);
			} else if (e.is(d + 4, "irot")) {
				let t = e.u8(d + 8) & 3;
				p = t, (h ||= /* @__PURE__ */ new Map()).set(_, t);
			} else if (e.is(d + 4, "imir")) {
				let t = e.u8(d + 8) & 1;
				m = t, (g ||= /* @__PURE__ */ new Map()).set(_, t);
			}
			_++, d += t;
		}
		let v = dr(e, t, n, r), ee = ei(v), y = t && q(e, "pitm", t.offset + 12), b = y ? e.u8(y.offset + 8) === 0 ? e.u16be(y.offset + 12) : e.u32be(y.offset + 12) : void 0, x = b === void 0 ? void 0 : v?.get(b);
		for (let t = 0; t < a.length; t++) {
			let n = ee(s[t]), r = n ? ur(n, l) : c[t], i = o[t];
			a[t] = r ? cr(e, r, i.width, i.height) ?? i : i;
		}
		if (x) {
			let e = ur(x, h), t = ur(x, g);
			(e !== void 0 || t !== void 0) && (u = lr(e, t));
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
}, ri = 8, ii = 4, ai = 4, oi = new Map(Object.entries({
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
}).map(([e, t]) => [ar(e), {
	size: t,
	type: e
}])), si = {
	validate: (e) => e.is(0, "icns"),
	calculate(e) {
		let t = e.u32be(ii), n = ri, r = [];
		for (; n < t && n < e.byteLength;) {
			let t = n + ai;
			if (t + 4 > e.byteLength) throw TypeError("Invalid ICNS");
			let i = e.u32be(t);
			if (i < 8) throw TypeError("Invalid ICNS");
			let a = oi.get(e.u32be(n));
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
}, ci = {
	validate: (e) => e.u32be(0) === 0xff4fff51,
	calculate: (e) => ({
		height: e.u32be(12),
		width: e.u32be(8)
	})
}, li = {
	validate(e) {
		if (!e.is(4, "jP  ")) return !1;
		let t = q(e, "ftyp", 0);
		return t ? e.is(t.offset + 8, "jp2 ") : !1;
	},
	calculate(e) {
		let t = q(e, "jp2h", 0), n = t && q(e, "ihdr", t.offset + 8);
		if (n) return {
			height: e.u32be(n.offset + 8),
			width: e.u32be(n.offset + 12)
		};
		throw TypeError("Unsupported JPEG 2000 format");
	}
}, ui = { ORIENTATION: 274 }, di = {
	BYTE: 1,
	ASCII: 2,
	SHORT: 3,
	LONG: 4,
	RATIONAL: 5
}, ea = (e, t = 0, n = Object.values(ui)) => {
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
		(c === di.SHORT || c === di.LONG) && e.getUint32(i + 4, r) === 1 && (s[a] = c === di.SHORT ? e.getUint16(i + 8, r) : e.getUint32(i + 8, r));
	}
	return {
		byteOrder: r ? "little-endian" : "big-endian",
		tags: s
	};
}, ta = (e, t = 0) => ea(e, t)?.tags[ui.ORIENTATION], na = new TextDecoder(), ra = class e extends DataView {
	static from(t) {
		return new e(t.buffer, t.byteOffset, t.length);
	}
	bytes() {
		return new Uint8Array(this.buffer, this.byteOffset, this.byteLength);
	}
	utf8(e = 0, t = this.byteLength) {
		let n = Math.max(0, Math.min(e, this.byteLength)), r = Math.max(0, Math.min(t, this.byteLength) - n);
		return na.decode(new DataView(this.buffer, this.byteOffset + n, r));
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
}, ia = "Exif", aa = 2, oa = 6, sa = 19789, ca = 18761;
function la(e, t, n) {
	let r = new ra(e.buffer, e.byteOffset + t + aa, n - aa), i = r.u16be(oa);
	if (i === sa || i === ca) return ta(r, oa);
}
var ua = {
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
				if (e.is(n + 2, ia) && (r = la(e, n, t)), (i = e.u8(n + t + 1)) === 192 || i === 193 || i === 194) {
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
}, da = class {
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
function eo(e, t) {
	if (t) return 8 * (1 + e.getBits(5));
	let n = [
		9,
		13,
		18,
		30
	][e.getBits(2)];
	return 1 + e.getBits(n);
}
function to(e, t, n, r) {
	return t && n === 0 ? 8 * (1 + e.getBits(5)) : n === 0 ? eo(e, !1) : Math.floor(r * [
		1,
		1.2,
		4 / 3,
		1.5,
		16 / 9,
		5 / 4,
		2
	][n - 1]);
}
var no = {
	validate: (e) => e.u8(0) === 255 && e.u8(1) === 10,
	calculate(e) {
		let t = new da(e.bytes(), "little-endian"), n = t.getBits(1) === 1, r = eo(t, n);
		return {
			width: to(t, n, t.getBits(3), r),
			height: r
		};
	}
}, ro = 16;
function io(e) {
	let t, n = 0, r = 0;
	for (; r < e.byteLength;) {
		let i = q(e, "jxlp", r);
		if (!i) break;
		if (i.size < 12) throw TypeError("Invalid JXL");
		t ??= new Uint8Array(ro);
		let a = Math.min(i.size - 12, t.length - n);
		if (t.set(new Uint8Array(e.buffer, e.byteOffset + i.offset + 12, a), n), (n += a) === ro) break;
		r = i.offset + i.size;
	}
	if (t) return t.subarray(0, n);
}
var ao = {
	validate(e) {
		if (!e.is(4, "JXL ")) return !1;
		let t = q(e, "ftyp", 0);
		return t ? e.is(t.offset + 8, "jxl ") : !1;
	},
	calculate(e) {
		let t = function(e) {
			let t = q(e, "jxlc", 0);
			return t ? function(e, t, n) {
				return new Uint8Array(e.buffer.slice(e.byteOffset + t, e.byteOffset + n));
			}(e, t.offset + 8, t.offset + t.size) : io(e);
		}(e);
		if (t) return no.calculate(ra.from(t));
		throw TypeError("Invalid JXL");
	}
}, oo = {
	WIDTH: 48256,
	HEIGHT: 48257
}, so = 12, co = {
	validate: (e) => e.u32be(0) === 0x4949bc01,
	calculate(e) {
		let t = e.u32le(4), n = e.u16le(t), r = 0, i = 0;
		for (let a = 0; a < n; a++) {
			let n = t + 2 + a * so, o = e.u16le(n);
			o === oo.WIDTH ? r = e.u32le(n + 8) : o === oo.HEIGHT && (i = e.u32le(n + 8));
		}
		return {
			width: r,
			height: i
		};
	}
}, lo = {
	validate: (e) => e.is(1, "KTX 11") || e.is(1, "KTX 20"),
	calculate: (e) => {
		let t = e.u8(5) === 49 ? "ktx" : "ktx2", n = t === "ktx" ? 36 : 20;
		return {
			height: e.u32le(n + 4),
			width: e.u32le(n),
			type: t
		};
	}
}, uo = "PNG\r\n\n", es = "IHDR", ts = "eXIf", ns = "CgBI";
function rs(e) {
	let t = 8;
	for (; t + 8 < e.byteLength;) {
		let n = e.u32be(t);
		if (e.is(t + 4, ts)) return t + 8;
		if (e.is(t + 4, "IDAT") || e.is(t + 4, "IEND")) return;
		t += 12 + n;
	}
}
var is = {
	validate(e) {
		if (e.is(1, uo)) {
			if (!(e.is(12, ns) ? e.is(28, es) : e.is(12, es))) throw TypeError("Invalid PNG");
			return !0;
		}
		return !1;
	},
	calculate(e) {
		if (e.is(12, ns)) return {
			height: e.u32be(36),
			width: e.u32be(32)
		};
		let t = rs(e), n = t ? ta(e, t) : void 0;
		return {
			height: e.u32be(20),
			...n ? { orientation: n } : {},
			width: e.u32be(16)
		};
	}
}, as = new Map(Object.entries({
	P1: "pbm/ascii",
	P2: "pgm/ascii",
	P3: "ppm/ascii",
	P4: "pbm",
	P5: "pgm",
	P6: "ppm",
	P7: "pam",
	PF: "pfm"
}).map(([e, t]) => [e.charCodeAt(0) * 256 + e.charCodeAt(1), t])), os = (e) => e.byteLength < 2 ? -1 : e.u8(0) * 256 + e.u8(1), ss = 16, cs = (e) => e === 32 || e === 9 || e === 10 || e === 13, ls = (e) => e === 10 || e === 13, us = {
	default: (e) => {
		let t = [], n = "", r = !1;
		for (let i = 2; i < e.byteLength && t.length < 2; i++) {
			let a = e.u8(i);
			r ? r = !ls(a) : a === 35 ? r = !0 : cs(a) ? n &&= (t.push(n), "") : n += String.fromCharCode(a);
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
			if (!ls(a)) n.length < ss ? n += String.fromCharCode(a) : r = !0;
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
}, ds = {
	validate: (e) => as.has(os(e)),
	calculate(e) {
		let t = as.get(os(e));
		return (t && us[t] || us.default)(e);
	}
}, ec = {
	validate: (e) => e.is(0, "8BPS"),
	calculate: (e) => ({
		height: e.u32be(14),
		width: e.u32be(18)
	})
}, tc = /<svg\s([^>"']|"[^"]*"|'[^']*')*>/, J = {
	height: /\sheight=(['"])([^%]+?)\1/,
	root: tc,
	viewbox: /\sviewBox=(['"])(.+?)\1/i,
	width: /\swidth=(['"])([^%]+?)\1/
}, nc = 2.54, rc = {
	in: 96,
	cm: 96 / nc,
	em: 16,
	ex: 8,
	m: 96 / nc * 100,
	mm: 96 / nc / 10,
	pc: 96 / 72 / 12,
	pt: 96 / 72,
	px: 1
}, ic = RegExp(`^([0-9.]+(?:e\\d+)?)(${Object.keys(rc).join("|")})?$`);
function Y(e) {
	let t = ic.exec(e);
	if (!t) return;
	let n = Number(t[1]) * (rc[t[2]] || 1);
	return Number.isFinite(n) ? Math.round(n) : void 0;
}
function ac(e) {
	let t = e.match(J.width), n = e.match(J.height), r = e.match(J.viewbox);
	return {
		height: n && Y(n[2]),
		viewbox: r && function(e) {
			let t = e.trim().split(/[\s,]+/);
			return {
				height: Y(t[3]),
				width: Y(t[2])
			};
		}(r[2]),
		width: t && Y(t[2])
	};
}
var oc = {
	validate: (e) => tc.test(e.utf8(0, 1e3)),
	calculate(e) {
		let t = e.utf8().match(J.root);
		if (t) {
			let e = ac(t[0]);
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
}, sc = /* @__PURE__ */ new Set([
	1,
	2,
	3,
	9,
	10,
	11
]), cc = /* @__PURE__ */ new Set([1, 9]), lc = /* @__PURE__ */ new Set([
	8,
	15,
	16,
	24,
	32
]), uc = (e) => e <= 1, dc = (e) => sc.has(e), el = (e) => cc.has(e), tl = (e, t) => t === (e === 1), nl = (e) => e.u16le(3) !== 0 || e.u16le(5) !== 0 || e.u8(7) !== 0, rl = (e) => lc.has(e), il = {
	validate(e) {
		let t = e.u8(1);
		if (!uc(t)) return !1;
		let n = e.u8(2);
		if (!dc(n)) return !1;
		let r = el(n);
		return !tl(t, r) || !r && nl(e) ? !1 : rl(e.u8(16));
	},
	calculate(e) {
		return {
			height: e.u16le(14),
			width: e.u16le(12)
		};
	}
}, X = {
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
function al(e, t, n, r) {
	switch (t) {
		case X.TYPE.SHORT: return e.getUint16(n, r);
		case X.TYPE.LONG: return e.getUint32(n, r);
		case X.TYPE.LONG8: {
			let t = Number(e.getBigUint64(n, r));
			if (t > 2 ** 53 - 1) throw TypeError("Invalid Tiff. Value too large");
			return t;
		}
		default: return 0;
	}
}
function ol(e, t, { isBigEndian: n, isBigTiff: r }) {
	let i = {}, a = r ? X.ENTRY_SIZE.BIG : X.ENTRY_SIZE.STANDARD, o = r ? 12 : 8, s = !n;
	for (let n = t; n + a < e.byteLength; n += a) {
		let t = e.getUint16(n, s), a = e.getUint16(n + 2, s), c = r ? Number(e.getBigUint64(n + 4, s)) : e.getUint32(n + 4, s);
		if (t === 0) break;
		c === 1 && (a === X.TYPE.SHORT || a === X.TYPE.LONG || r && a === X.TYPE.LONG8) && (i[t] = al(e, a, n + o, s));
	}
	return i;
}
var sl = /* @__PURE__ */ new Set([
	0x49492a00,
	0x4d4d002a,
	0x49492b00,
	0x4d4d002b
]);
function cl(e) {
	return {
		height: 1 + ((e.u8(24) & 15) << 10 | e.u8(23) << 2 | (e.u8(22) & 192) >> 6),
		width: 1 + ((e.u8(22) & 63) << 8 | e.u8(21))
	};
}
// node_modules/image-size/dist/esm/types/index.js
var ll = /* @__PURE__ */ new Map([
	["bmp", rn],
	["cur", er],
	["dds", tr],
	["gif", nr],
	["heif", ni],
	["icns", si],
	["ico", un],
	["j2c", ci],
	["jp2", li],
	["jpg", ua],
	["jxl", ao],
	["jxl-stream", no],
	["jxr", co],
	["ktx", lo],
	["png", is],
	["pnm", ds],
	["psd", ec],
	["svg", oc],
	["tga", il],
	["tiff", {
		validate: (e) => sl.has(e.u32be(0)),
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
			let r = n.isBigTiff ? X.COUNT_SIZE.BIG : X.COUNT_SIZE.STANDARD, i = !n.isBigEndian, a = ol(e, (n.isBigTiff ? Number(e.getBigUint64(8, i)) : e.getUint32(4, i)) + r, n), o = {
				height: a[X.TAG.HEIGHT],
				width: a[X.TAG.WIDTH],
				type: n.isBigTiff ? "bigtiff" : "tiff"
			};
			if (a[X.TAG.COMPRESSION] && (o.compression = a[X.TAG.COMPRESSION]), a[X.TAG.ORIENTATION] && (o.orientation = a[X.TAG.ORIENTATION]), !o.width || !o.height) throw TypeError("Invalid Tiff. Missing tags");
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
			if (e.is(12, "VP8L") && t) return cl(e);
			throw TypeError("Invalid WebP");
		}
	}]
]), ul = Array.from(ll.keys()), dl = /* @__PURE__ */ new Map([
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
function eu(e) {
	let t = e.byteLength > 0 ? e.u8(0) : -1, n = dl.get(t), r = (t) => {
		try {
			return !!ll.get(t)?.validate(e);
		} catch (e) {
			if (e instanceof RangeError) return !1;
			throw e;
		}
	};
	return n?.find(r) || ul.find(r);
}
// node_modules/image-size/dist/esm/lookup.js
var tu = { disabledTypes: [] };
function nu(e) {
	let t = ra.from(e), n = eu(t);
	if (n !== void 0) {
		if (tu.disabledTypes.indexOf(n) > -1) throw TypeError(`disabled file type: ${n}`);
		let e;
		try {
			e = ll.get(n)?.calculate(t);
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
var Z = {
	canvas: "#000000",
	panel: "#111113",
	inset: "#1a1a1d",
	border: "#343437",
	text: "#f4f4f5",
	muted: "#a4a4aa",
	like: "#ff494f"
}, ru = {
	x: "M1 1h6.6l5.62 7.54L19.8 1h2.3l-7.8 8.96L23.99 23h-6.6l-6.1-8.2L4.14 23H1.82l8.4-9.64ZM4.45 2.72l13.78 18.56h2.33L6.76 2.72Z",
	回复: "M21.9 11.55c0 4.81-4.38 8.73-9.86 8.73-1.77 0-3.44-.41-4.87-1.14L2 20.66l1.59-4.59a8.02 8.02 0 0 1-1.45-4.52c0-4.82 4.42-8.74 9.9-8.74s9.86 3.92 9.86 8.74Z",
	转帖: "M13.4 3.3 22 11.6l-8.6 8v-4.9c-5.3 0-8.9 2.2-11.4 5.7C3.1 12 6.6 8 13.4 8Z",
	喜欢: "M12 21.6C9.6 19.4 1.5 14.3 1.5 8.3A5.85 5.85 0 0 1 12 4.72 5.85 5.85 0 0 1 22.5 8.3c0 6-8.1 11.1-10.5 13.3Z",
	收藏: "m12 2 3.05 6.55 7.1.94-5.21 4.93 1.29 7.08L12 18.03 5.77 21.5l1.29-7.08-5.21-4.93 7.1-.94Z",
	引用: "M10 6H3v8h4l-2 5 5-5ZM21 6h-7v8h4l-2 5 5-5Z",
	浏览: "M4 19V9m5 10V4m6 15v-6m5 6V7",
	replyTo: "M4 3v8a4 4 0 0 0 4 4h12m-5-5 5 5-5 5"
};
function Q(e) {
	let t = e === "x" || e === "喜欢" ? `fill="${e === "喜欢" ? Z.like : Z.text}" fill-rule="evenodd"` : `fill="none" stroke="${e === "引用" || e === "浏览" || e === "replyTo" ? Z.muted : Z.text}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"`;
	return `<path d="${ru[e]}" ${t}/>`;
}
var iu = [
	"回复",
	"转帖",
	"喜欢",
	"收藏"
];
function au(e) {
	let t = new Map(e.stats), n = iu.flatMap((e) => {
		let n = t.get(e);
		return n === void 0 ? [] : [{
			key: e,
			count: n.length >= 4 && n.endsWith("00") ? n.slice(0, -3) + (n.at(-3) === "0" ? "" : "." + n.at(-3)) + "k" : n
		}];
	}), r = Date.parse(e.date);
	return {
		metrics: n,
		info: [Number.isFinite(r) ? new Date(r).toISOString().slice(0, 19).replace("T", " ") + " UTC" : e.date, "x.com/" + (e.handle || "i") + "/status/" + e.id].filter(Boolean).join("  ·  "),
		extra: ["引用", "浏览"].flatMap((e) => {
			let n = t.get(e);
			return n === void 0 ? [] : [{
				key: e,
				count: n
			}];
		})
	};
}
// src/size.ts
function ou(e, t, n, r) {
	let i = e / 720, a = Math.floor(Math.min(t, 32e3 / i, Math.sqrt(16e6 / i)));
	for (; a > 0;) {
		n.throwIfAborted();
		let e = r(a);
		n.throwIfAborted();
		let t = (e.length - e.indexOf(",") - 1) * 3 / 4 - (e.endsWith("==") ? 2 : +!!e.endsWith("="));
		if (t <= 8388608) return e;
		a = Math.floor(a * .9 * Math.sqrt(o / t));
	}
	throw new T("内容过长，无法生成符合附件大小限制的长图。");
}
// src/render.ts
var su, cu;
function lu(e) {
	return new Uint8Array(a(re(e)));
}
var uu = [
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
], du = (e) => e.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"), ed = /[（《「『【“‘(\[]/u, td = /[，。、；：！？”’）》」』】…,.!?;:%)\]]/u, nd = /[a-zA-Z0-9_]/;
function rd(e, t, n) {
	let r = [];
	for (let i of e.replaceAll("	", "    ").split(/\r?\n/)) {
		let e = Array.from(i);
		e.length || r.push("");
		let a = 0;
		for (; a < e.length;) {
			let i = a, o = 0, s = a;
			for (; i < e.length;) {
				let r = e[i], c = e[i - 1];
				if (!c || ed.test(c) || td.test(r) || /\s/.test(r) || nd.test(c) && nd.test(r) || (s = i), (o += uu[r.codePointAt(0) - 32] ?? 100) * n > t * 97 && i > a) break;
				i++;
			}
			for (i < e.length && s > a && (i = s), r.push(e.slice(a, i).join("").trimEnd()), a = i; e[a] === " ";) a++;
		}
	}
	return r;
}
function $(e, t, n, r, i, a = "start", o = !1) {
	return `<text x="${e}" y="${t}" font-size="${r}" fill="${i}" text-anchor="${a}" ${o ? `stroke="${i}" stroke-width="0.65"` : ""} xml:space="preserve">${du(n)}</text>`;
}
function id(e, t) {
	let n = {
		posts: e.posts.map(ce),
		missing: e.missing && j(e.missing)
	}, { text: r, muted: i } = Z, a = 0;
	function o(e, t, n, r, i, o = !1) {
		let s = "clip" + a++, c = Math.min(o ? 12 : 26, r / 2, i / 2), l = `<rect x="${t}" y="${n}" width="${r}" height="${i}" rx="${c}"/>`, u = o ? "" : `<rect x="${t + .5}" y="${n + .5}" width="${r - 1}" height="${i - 1}" rx="${c - .5}" fill="none" stroke="${Z.border}" stroke-width="1"/>`;
		return `<defs><clipPath id="${s}">${l}</clipPath></defs>
      <g clip-path="url(#${s})"><image x="${t}" y="${n}" width="${r}" height="${i}" preserveAspectRatio="${o ? "xMidYMid slice" : "xMidYMid meet"}" xlink:href="${e}"/></g>${u}`;
	}
	function s(e, n, a, c = !1) {
		let l = c ? 18 : 23, u = a + l, d = 720 - 2 * u, f = c ? 56 : 82, p = c ? 35 : 54, m = e.name || e.handle || "X", h = t.get(e.avatar ?? ""), g = "", _ = n + l + (c ? 0 : 6);
		function v(e, t, n = r, i = 12) {
			let a = Math.round(t * 1.42);
			for (let r of rd(e, d, t)) r && (g += $(u, _ + t, r, t, n)), _ += r ? a : Math.ceil(t * .7);
			_ += i;
		}
		function ee(e) {
			let n = t.get(e.url), r = !1;
			if (n && /^data:image\/(jpeg|png|gif);base64,/.test(n)) try {
				let e = nu(Buffer.from(n.slice(n.indexOf(",") + 1), "base64"));
				if (e.height * e.width <= 2e7) {
					let t = Math.min(d / e.width, 3200 / e.height), i = Math.max(1, Math.round(e.width * t)), a = Math.max(1, Math.round(e.height * t));
					_ += 8, g += o(n, u + (d - i) / 2, _, i, a), _ += a + 10, r = !0;
				}
			} catch {}
			let a = le(e, r);
			a && v(a, 17, i);
		}
		let y = _;
		g += h ? o(h, u, _, f, f, !0) : `<rect x="${u}" y="${_}" width="${f}" height="${f}" rx="12" fill="${Z.border}"/>` + $(u + f / 2, _ + f / 2 + 10, Array.from(m)[0], 30, r, "middle"), g += `<g transform="translate(${u + d - p - 12} ${_ + (f - p) / 2}) scale(${p / 24})">${Q("x")}</g>`;
		let b = u + f + 14, x = c ? 21 : 28, S = d - f - p - 50, C = rd(m + (e.verified ? " ✓" : ""), S, x), w = rd("@" + e.handle, S, x - 1), T = Math.round(x * 1.35);
		_ += Math.max(0, (f - (C.length + w.length) * T) / 2);
		for (let e of C) g += $(b, _ + x, e, x, r, "start", !0), _ += T;
		for (let e of w) g += $(b, _ + x - 1, e, x - 1, i), _ += T;
		_ = Math.max(_, y + f) + (c ? 12 : 18), e.replyingTo && (g += `<g transform="translate(${u} ${_ + 3}) scale(0.75)">${Q("replyTo")}</g>`, g += $(u + 24, _ + 18, "@" + e.replyingTo, 18, i), _ += 38);
		for (let t of e.blocks) if ("pictures" in t) t.pictures.forEach(ee);
		else {
			let e = t.style === "heading" || t.style === "title" ? 30 : t.style === "aside" ? 18 : c ? 22 : 26;
			v(t.text, e, t.style === "aside" ? i : r);
		}
		if (e.quote) {
			let t = s(e.quote, _ + 8, u, !0);
			g += t.svg, _ = t.bottom + 10;
		}
		let { metrics: te, info: E, extra: D } = au(e);
		if (te.length) {
			_ += c ? 6 : 14;
			let e = c ? 24 : 32, t = c ? 19 : 25, n = c ? 8 : 11, i = te.map(({ key: r, count: i }) => {
				let a = Array.from(i).reduce((e, n) => e + (uu[n.charCodeAt(0) - 32] ?? 100) * t / 100, 0);
				return {
					key: r,
					count: i,
					width: e + n + a
				};
			}), a = i.reduce((e, t) => e + t.width, 0), o = Math.min(1, d / (a + 18 * (i.length - 1))), s = (d / o - a) / Math.max(1, i.length - 1), l = 0;
			g += `<g transform="translate(${u} ${_}) scale(${o})">`;
			for (let a of i) g += `<g transform="translate(${l} 0) scale(${e / 24})">${Q(a.key)}</g>`, g += $(l + e + n, (e + t * .72) / 2, a.count, t, a.key === "喜欢" ? Z.like : r), l += a.width + s;
			g += "</g>", _ += Math.ceil(o * e) + 12;
		}
		let O = c ? 13 : 14;
		if (v(E, O, i, 0), D.length) {
			let e = D.reduce((e, t) => e + 36 + t.count.length * 8, 0) - 14;
			Array.from(E).reduce((e, t) => e + (uu[t.charCodeAt(0) - 32] ?? 100) * O / 100, 0) + e + 12 > d && (_ += 21);
			let t = u + d - e;
			for (let e of D) g += `<g transform="translate(${t} ${_ - 19}) scale(${17 / 24})">${Q(e.key)}</g>`, g += $(t + 22, _ - 6, e.count, 14, i), t += 36 + e.count.length * 8;
		}
		let k = _ + l - 4;
		return {
			svg: `<rect x="${a}" y="${n}" width="${720 - a * 2}" height="${k - n}" rx="${c ? 22 : 30}" fill="${c ? Z.inset : Z.panel}" stroke="${Z.border}" stroke-width="2"/>${g}`,
			bottom: k
		};
	}
	let c = 20, l = "";
	n.missing && (l += $(24, c + 17, "更早的上文未展开 · x.com/i/status/" + n.missing, 17, i), c += 36);
	for (let e of n.posts) {
		let t = s(e, c, 20);
		l += t.svg, c = t.bottom + 20;
	}
	let u = Math.ceil(c);
	return {
		svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="720" height="${u}" font-family="Noto Sans SC">
    <rect width="720" height="${u}" fill="${Z.canvas}"/>${l}</svg>`,
		height: u
	};
}
async function ad(e, t, n) {
	n.throwIfAborted(), await (su ??= en(lu("resvg.wasm.gz"))), n.throwIfAborted(), cu ??= lu("NotoSansSC.ttf.gz");
	let { svg: r, height: i } = id(e, t);
	return ou(i, 1080, n, (e) => {
		let t = new tn(r, {
			font: {
				fontBuffers: [cu],
				defaultFontFamily: "Noto Sans SC"
			},
			fitTo: {
				mode: "width",
				value: e
			}
		}), n;
		try {
			let e = t.render();
			try {
				n = e.asPng();
			} finally {
				e.free();
			}
		} finally {
			t.free();
		}
		return "data:image/png;base64," + Buffer.from(n).toString("base64");
	});
}
// src/index.ts
function od(e) {
	let t = e.segments?.map((e) => e.type === "text" ? e.text : " ").join("") ?? e.text, n = /* @__PURE__ */ new Map();
	for (let [e, r] of t.matchAll(D)) r && !n.has(r) && n.set(r, e.replace(/[.:?]+$/, ""));
	return n;
}
function sd(e) {
	return [...od(e).keys()];
}
function cd(e, t, n, r) {
	let i = String(e ?? "").trim();
	if (!i) return t;
	let a = Number(i);
	if (!/^\d+$/.test(i) || a < 1 || a > n) throw Error(`${r}需填写 1 至 ${n} 的整数`);
	return a;
}
var ld = { setup(e) {
	let { values: t } = e, n = cd(t.depth, 12, 40, "回复链最多显示帖数"), r = cd(t.maxLinks, 3, 10, "每条消息最多处理的链接数"), i = Promise.resolve();
	e.action("test-render", async (t, n) => {
		let r = AbortSignal.any([
			e.signal,
			n,
			AbortSignal.timeout(15e3)
		]), a = i.then(async () => {
			let e = await ad({ posts: [{
				id: "1",
				handle: "test",
				name: "渲染自检",
				verified: !1,
				date: "",
				blocks: [{ text: "中文排版 · Pi Bot" }],
				stats: []
			}] }, /* @__PURE__ */ new Map(), r), t = Buffer.from(e.slice(e.indexOf(",") + 1), "base64");
			if (t.readUInt32BE(0) !== 0x89504e47) throw new T("无效的卡片图片");
			return {
				ok: !0,
				pages: 1,
				bytes: t.length
			};
		});
		return i = a.then(() => {}, () => {}), a;
	}), e.on("bot.message", async (a, o) => {
		let s = [...od(a)].slice(0, r);
		if (!s.length) return;
		let c = AbortSignal.any([e.signal, o.signal]), l = i.then(async () => {
			for (let [r, i] of s) {
				if (c.aborted) return;
				let o = AbortSignal.any([c, AbortSignal.timeout(9e4)]);
				try {
					let s = await S(r, (n) => O(e.fetch, t, n, o, n === r ? i : void 0), n, o), c = await ad(s, await k(e.fetch, s, o), o);
					o.throwIfAborted();
					let l = j(r).replaceAll("*", "_");
					await a.reply([p.image(c, `x-${l}.png`)], { quote: !0 });
				} catch (e) {
					if (c.aborted) return;
					let t = e instanceof T ? e.message : o.aborted ? "处理超时。" : "获取或发送图片失败。";
					await a.reply("X 卡片 · " + t, { quote: !0 });
				}
			}
		});
		i = l.catch(() => {}), await l;
	}), e.dispose(() => i);
} };
export { ld as default, sd as links };
