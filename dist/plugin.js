import { existsSync as e, readFileSync as t } from "node:fs";
import { dirname as n, join as r } from "node:path";
import { fileURLToPath as i } from "node:url";
import { gunzipSync as a } from "node:zlib";
import { spawn as o } from "node:child_process";
import { mkdtemp as s, rm as c } from "node:fs/promises";
import { tmpdir as l } from "node:os";
// pi-bot/segments.ts
var u = 8388608, d = (e) => e.type === "image" || e.type === "audio" || e.type === "video" || e.type === "file";
function f(e) {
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
function p(e, t, n = !1) {
	if (e !== void 0 || n) {
		if (typeof e != "string" || !e || e.length > t || /[\0-\x1f\x7f]/.test(e)) throw Error("消息段属性无效");
		return e;
	}
}
function m(e, t) {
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
function h(e) {
	if (!e || typeof e != "object" || Array.isArray(e) || Object.keys(e).length > 32) throw Error("消息段属性无效");
	let t = {};
	for (let [n, r] of Object.entries(e)) {
		if (!/^[a-z][\w.-]{0,63}$/i.test(n) || Object.hasOwn(Object.prototype, n) || typeof r != "string" || r.includes("\0")) throw Error("消息段属性无效");
		t[n] = r;
	}
	return t;
}
function g(e) {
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
		let a = p(e.name, 255), o = (e) => {
			let t = h(e);
			if ((n += JSON.stringify(t).length) > 65536) throw Error("扩展消息段数据过大");
			return t;
		};
		if (i === "custom") {
			let t = p(e.kind, 100, !0);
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
			let t = p(e.id, 128, !0);
			if (!t.trim()) throw Error("无效的消息段 ID");
			return i === "at" ? {
				type: i,
				id: t,
				name: a
			} : {
				type: i,
				id: t,
				name: a,
				emoji: p(e.emoji, 32)
			};
		}
		if (!d(e)) throw Error("未知的消息段类型");
		let s = p(e.ref, 2048), c = e.src === void 0 ? void 0 : m(e.src, e.type);
		if (!c && !s) throw Error("缺少媒体来源");
		let l = e.size;
		if (c?.startsWith("data:") && (l = (c.length - c.indexOf(",") - 1) * 3 / 4 - (c.endsWith("==") ? 2 : +!!c.endsWith("=")), t += l), l !== void 0 && (!Number.isSafeInteger(l) || l < 0)) throw Error("无效的文件大小");
		if (++r > 12 || t > 8388608) throw Error("每条消息最多 12 个附件，内嵌数据合计不超过 8 MiB");
		return {
			type: e.type,
			src: c,
			ref: s,
			name: a,
			size: l,
			options: e.options ? o(e.options) : void 0
		};
	});
}
var _ = {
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
		let t = g(e), n = t.map(f).join("");
		if (!n.trim() || n.length > 16e3) throw Error("消息为空或过长");
		return {
			segments: t,
			text: n
		};
	}
}, v = (e) => Array.isArray(e) ? e.filter((e) => e && typeof e == "object") : [], y = (e) => typeof e == "string" ? e : "", b = (e) => y(e).trim().replace(/^配图\s*(?:\d+\s*)?(?:[：:]\s*|$)/u, ""), x = (e) => /^[1-9]\d{0,19}$/.test(y(e)) ? y(e) : void 0, S = (e) => e.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
function ee(e) {
	let t = [];
	e.title && t.push({
		style: "title",
		text: y(e.title)
	});
	let n = e.content_state, r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Set();
	function a(e) {
		let t = e?.media_info, n = y(t?.original_img_url || t?.preview_image?.original_img_url);
		if (n) return {
			url: n,
			alt: b(e?.media_metadata?.alt_text?.text)
		};
	}
	let o = a(e.cover_media);
	o && (t.push({ pictures: [o] }), i.add(o.url));
	for (let t of v(e.media_entities)) {
		let e = a(t);
		e && r.set(String(t.media_id ?? t.id), e);
	}
	let s = new Map(v(n?.entityMap).map((e) => [String(e.key), e.value])), c = 0;
	for (let e of v(n?.blocks)) {
		let n = y(e.text), a = [];
		for (let t of v(e.entityRanges).reverse()) {
			let e = s.get(String(t.key))?.data;
			if (e) {
				for (let t of v(e.mediaItems)) {
					let e = r.get(String(t.mediaId));
					e && (a.push(e), i.add(e.url));
				}
				if (e.url) {
					let r = t.offset + t.length;
					n.slice(t.offset, r) !== e.url && (n = n.slice(0, r) + " (" + y(e.url) + ")" + n.slice(r));
				}
				x(e.tweetId) && (n += " https://x.com/i/status/" + e.tweetId), e.markdown && (n += y(e.markdown));
			}
		}
		let o = y(e.type);
		o === "ordered-list-item" ? n = ++c + ". " + n : c = 0, o === "unordered-list-item" && (n = "• " + n), (n.trim() || !a.length) && t.push({
			text: n,
			style: o.startsWith("header") ? "heading" : o === "blockquote" ? "aside" : o === "code-block" ? "code" : void 0
		}), a.length && t.push({ pictures: a });
	}
	if (!n?.blocks?.length) {
		let n = y(e.plain_text || e.preview_text);
		n && t.push({ text: n }), e.plain_text || t.push({
			text: "文章正文未返回，请打开原帖阅读全文",
			style: "aside"
		});
	}
	for (let e of r.values()) i.has(e.url) || t.push({ pictures: [e] });
	return t;
}
function te(e) {
	let t = new Map(v(e?.legacy?.binding_values).map((e) => [e.key, e.value])), n = (e) => y(t.get(e)?.string_value), r = [], i = y(t.get("thumbnail_image_large")?.image_value?.url || t.get("photo_image_full_size_large")?.image_value?.url);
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
function C(e, t = 0) {
	let n = e?.tweet ?? e, r = n?.legacy, i = n?.core?.user_results?.result, a = x(n?.rest_id ?? r?.id_str);
	if (!n || !r || !a || !i || i.privacy?.protected || i.legacy?.protected || i.__typename === "UserUnavailable") return;
	let o = n.note_tweet?.note_tweet_results?.result, s = n.article?.article_results?.result, c = o?.entity_set ?? r.entities, l = y(o?.text || r.full_text), u = v(r.extended_entities?.media), d = u.length ? u : v(r.entities?.media), f = [];
	for (let e of d) {
		let t = y(e.media_url_https);
		t && (f.push({
			url: t,
			alt: b(e.ext_alt_text),
			label: e.type === "video" ? "视频" : e.type === "animated_gif" ? "GIF" : void 0
		}), e.url && (l = l.replaceAll(y(e.url), "")));
	}
	for (let e of v(c?.urls)) e.url && e.expanded_url && (l = l.replaceAll(y(e.url), () => y(e.expanded_url)));
	let p = [], m = [
		y(n.community_results?.result?.name),
		y(r.place?.full_name),
		n.edit_control?.edit_tweet_ids?.length > 1 ? "已编辑" : "",
		r.possibly_sensitive ? "可能包含敏感内容" : ""
	].filter(Boolean);
	m.length && p.push({
		text: m.join(" · "),
		style: "aside"
	}), l.trim() && p.push({ text: S(l.trimEnd()) }), f.length && p.push({ pictures: f }), s && p.push(...ee(s)), p.push(...te(n.card));
	let h = t < 3 ? C(n.quoted_status_result?.result, t + 1) : void 0;
	if (r.is_quote_status && !h) {
		let e = x(r.quoted_status_id_str), t = y(r.quoted_status_permalink?.expanded) || (e ? "https://x.com/i/status/" + e : "");
		t && !l.includes(t) && p.push({
			text: t,
			style: "aside"
		});
	}
	let g = y(n.birdwatch_pivot?.subtitle?.text);
	g && p.push({
		style: "aside",
		text: "社区附注 · " + g
	});
	let _ = {
		回复: r.reply_count,
		转帖: r.retweet_count,
		引用: r.quote_count,
		喜欢: r.favorite_count,
		收藏: r.bookmark_count,
		浏览: n.views?.count
	}, w = [];
	for (let [e, t] of Object.entries(_)) /^\d+$/.test(String(t)) && w.push([e, String(t)]);
	return {
		id: a,
		parent: x(r.in_reply_to_status_id_str),
		replyingTo: y(r.in_reply_to_screen_name),
		name: y(i.core?.name || i.legacy?.name),
		handle: y(i.core?.screen_name || i.legacy?.screen_name),
		avatar: y(i.avatar?.image_url || i.legacy?.profile_image_url_https),
		verified: !!(i.is_blue_verified || i.verification?.verified || i.legacy?.verified),
		date: y(r.created_at),
		blocks: p,
		quote: h,
		stats: w
	};
}
function w(e) {
	let t = /* @__PURE__ */ new Map(), n = e.data, r = n?.threaded_conversation_with_injections_v2 ?? n?.threaded_conversation_with_injections;
	function i(e, n) {
		if (e?.promotedMetadata) return;
		let r = C(e?.tweet_results?.result);
		r && (n === "tweet-" + r.id || !t.has(r.id)) && t.set(r.id, r);
	}
	for (let e of v(r?.instructions)) {
		for (let t of [...v(e.entries), e.entry]) {
			let n = t?.content;
			i(n?.itemContent, e.type === "TimelineAddEntries" ? t?.entryId : void 0);
			for (let e of v(n?.items)) i(e.item?.itemContent);
		}
		for (let t of v(e.moduleItems)) i(t.item?.itemContent);
	}
	return t;
}
async function T(e, t, n, r) {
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
var E = "aUKBHJiWfuwX9tKsR-UKhg";
function D(e, t = E) {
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
var O = class extends Error {};
function ne(e) {
	let t = String(e.cookie ?? "").trim().replace(/^cookie:\s*/i, ""), n = String(e.auth ?? "").trim().replace(/^authorization:\s*/i, "").replace(/^bearer\s+/i, ""), r = String(e.xcsrf ?? "").trim().replace(/^x-csrf-token:\s*/i, "") || t.match(/(?:^|;\s*)ct0=([^;\s]+)/)?.[1];
	if (!/(?:^|;\s*)auth_token=[^;\s]+/.test(t) || /[^\x20-\x7e]/.test(t)) throw new O("请检查 X 会话 Cookie，需包含 auth_token。");
	if (!/^[\x21-\x7e]+$/.test(n)) throw new O("请检查 Authorization。");
	if (!r || !/^[\x21-\x7e]+$/.test(r)) throw new O("请填写 X-CSRF-Token 或在 Cookie 中提供 ct0。");
	return {
		cookie: t,
		authorization: "Bearer " + n,
		"x-csrf-token": r,
		"x-twitter-active-user": "yes",
		"x-twitter-auth-type": "OAuth2Session",
		"x-twitter-client-language": "zh-cn"
	};
}
async function re(e, t) {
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
var ie = /(?<![\w./@%?=&-])(?:https?:\/\/)?(?:(?:www|mobile)\.)?x\.com\/(?:[a-z0-9_]{1,15}\/status(?:es)?|i\/web\/status)\/([1-9]\d{0,19})(?![\w-])(?:\/(?:photo|video)\/\d+)?\/?(?:[?#][a-z0-9_~%&=+.:/?#-]*)?/gi;
async function ae(e, t, n, r, i) {
	let a = ne(t), o = await e(D(n, String(t.queryId || "").trim() || void 0), {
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
				let n = t?.matchAll(ie).next().value;
				return !n || n[0] !== t || n[1] !== e ? "https://x.com/i/status/" + e : /^https?:\/\//i.test(t) ? t : "https://" + t;
			}(n, i)
		}
	});
	if (!o.ok) throw await o.body?.cancel(), o.status === 401 || o.status === 403 ? new O("X 会话不可用，请检查 Cookie、Authorization、X-CSRF-Token 或访问权限。") : o.status === 429 ? new O("X 请求过于频繁，请稍后再试。") : o.status === 404 ? new O("X TweetDetail 返回 HTTP 404。请核对帖子链接、查询 ID 和会话。") : new O("X 请求失败，HTTP " + o.status);
	let s = w(JSON.parse((await re(o, 0xc00000)).toString("utf8")));
	if (!s.has(n)) throw new O("X 未返回可分享的帖子，请检查链接、会话或可见范围。");
	return s;
}
async function oe(e, t, n) {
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
				let l = await re(i, Math.min(8 * s, c));
				if (l.length > c) continue;
				c -= l.length, a.set(t, `data:${o};base64,${l.toString("base64")}`);
			} catch {
				n.throwIfAborted();
			}
		}
	})), a;
}
// src/assets.ts
var se = n(i(import.meta.url)), ce = e(r(se, "assets")) ? se : r(se, "..");
function le(e) {
	return t(r(ce, "assets", e));
}
// src/mask.ts
var ue = class {
	next = /* @__PURE__ */ new Map();
	terminal = !1;
};
function de(e) {
	return e.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}
function et() {
	let e = new ue();
	for (let t of le("politics.txt").toString("utf8").split(/\r?\n/)) {
		let n = de(t);
		if (!n) continue;
		let r = e;
		for (let e of n) {
			let t = r.next.get(e);
			t || (t = new ue(), r.next.set(e, t)), r = t;
		}
		r.terminal = !0;
	}
	if (!e.next.size) throw Error("政治词库为空");
	return e;
}
var tt;
function k(e) {
	if (!e) return e;
	let t = tt ??= et(), n = Array.from(e), r = [], i = [];
	for (let e = 0; e < n.length; e++) for (let t of de(n[e])) r.push(t), i.push(e);
	for (let e = 0; e < r.length; e++) {
		let a = t, o = -1;
		for (let t = e; t < r.length && (a = a.next.get(r[t])); t++) a.terminal && (o = i[t]);
		for (let t = i[e]; t <= o; t++) n[t] !== "\n" && n[t] !== "\r" && (n[t] = "*");
	}
	return n.join("");
}
function nt(e) {
	return {
		...e,
		id: k(e.id),
		name: k(e.name),
		handle: k(e.handle),
		date: Number.isFinite(Date.parse(e.date)) ? e.date : k(e.date),
		replyingTo: e.replyingTo && k(e.replyingTo),
		blocks: e.blocks.map((e) => "text" in e ? {
			...e,
			text: k(e.text)
		} : e),
		quote: e.quote && nt(e.quote)
	};
}
function rt(e) {
	return {
		posts: e.posts.map(nt),
		missing: e.missing && k(e.missing)
	};
}
function it(e, t) {
	return [
		e.label ? k(e.label) + " · 预览" : "",
		t ? "" : "未能加载 " + k(e.url),
		e.alt && k(e.alt)
	].filter(Boolean).join(" · ");
}
// node_modules/@resvg/resvg-wasm/index.mjs
var A, j = Array(128).fill(void 0);
j.push(void 0, null, !0, !1);
var M = j.length;
function N(e) {
	M === j.length && j.push(j.length + 1);
	let t = M;
	return M = j[t], j[t] = e, t;
}
function P(e) {
	return j[e];
}
function F(e) {
	let t = P(e);
	return function(e) {
		e < 132 || (j[e] = M, M = e);
	}(e), t;
}
var I = 0, L = null;
function R() {
	return (L === null || L.byteLength === 0) && (L = new Uint8Array(A.memory.buffer)), L;
}
var z = typeof TextEncoder < "u" ? new TextEncoder("utf-8") : { encode: () => {
	throw Error("TextEncoder not available");
} }, at = typeof z.encodeInto == "function" ? function(e, t) {
	return z.encodeInto(e, t);
} : function(e, t) {
	let n = z.encode(e);
	return t.set(n), {
		read: e.length,
		written: n.length
	};
};
function ot(e, t, n) {
	if (n === void 0) {
		let n = z.encode(e), r = t(n.length, 1) >>> 0;
		return R().subarray(r, r + n.length).set(n), I = n.length, r;
	}
	let r = e.length, i = t(r, 1) >>> 0, a = R(), o = 0;
	for (; o < r; o++) {
		let t = e.charCodeAt(o);
		if (t > 127) break;
		a[i + o] = t;
	}
	if (o !== r) {
		o !== 0 && (e = e.slice(o)), i = n(i, r, r = o + e.length * 3, 1) >>> 0;
		let t = R().subarray(i + o, i + r), a = at(e, t);
		o += a.written, i = n(i, r, o, 1) >>> 0;
	}
	return I = o, i;
}
function st(e) {
	return e == null;
}
var B = null;
function V() {
	return (B === null || B.byteLength === 0) && (B = new Int32Array(A.memory.buffer)), B;
}
var ct = typeof TextDecoder < "u" ? new TextDecoder("utf-8", {
	ignoreBOM: !0,
	fatal: !0
}) : { decode: () => {
	throw Error("TextDecoder not available");
} };
typeof TextDecoder < "u" && ct.decode();
function H(e, t) {
	return e >>>= 0, ct.decode(R().subarray(e, e + t));
}
function lt(e, t) {
	if (!(e instanceof t)) throw Error(`expected instance of ${t.name}`);
	return e.ptr;
}
var ut = typeof FinalizationRegistry > "u" ? {
	register: () => {},
	unregister: () => {}
} : new FinalizationRegistry((e) => A.__wbg_bbox_free(e >>> 0)), dt = class e {
	static __wrap(t) {
		t >>>= 0;
		let n = Object.create(e.prototype);
		return n.__wbg_ptr = t, ut.register(n, n.__wbg_ptr, n), n;
	}
	__destroy_into_raw() {
		let e = this.__wbg_ptr;
		return this.__wbg_ptr = 0, ut.unregister(this), e;
	}
	free() {
		let e = this.__destroy_into_raw();
		A.__wbg_bbox_free(e);
	}
	get x() {
		return A.__wbg_get_bbox_x(this.__wbg_ptr);
	}
	set x(e) {
		A.__wbg_set_bbox_x(this.__wbg_ptr, e);
	}
	get y() {
		return A.__wbg_get_bbox_y(this.__wbg_ptr);
	}
	set y(e) {
		A.__wbg_set_bbox_y(this.__wbg_ptr, e);
	}
	get width() {
		return A.__wbg_get_bbox_width(this.__wbg_ptr);
	}
	set width(e) {
		A.__wbg_set_bbox_width(this.__wbg_ptr, e);
	}
	get height() {
		return A.__wbg_get_bbox_height(this.__wbg_ptr);
	}
	set height(e) {
		A.__wbg_set_bbox_height(this.__wbg_ptr, e);
	}
}, en = typeof FinalizationRegistry > "u" ? {
	register: () => {},
	unregister: () => {}
} : new FinalizationRegistry((e) => A.__wbg_renderedimage_free(e >>> 0)), tn = class e {
	static __wrap(t) {
		t >>>= 0;
		let n = Object.create(e.prototype);
		return n.__wbg_ptr = t, en.register(n, n.__wbg_ptr, n), n;
	}
	__destroy_into_raw() {
		let e = this.__wbg_ptr;
		return this.__wbg_ptr = 0, en.unregister(this), e;
	}
	free() {
		let e = this.__destroy_into_raw();
		A.__wbg_renderedimage_free(e);
	}
	get width() {
		return A.renderedimage_width(this.__wbg_ptr) >>> 0;
	}
	get height() {
		return A.renderedimage_height(this.__wbg_ptr) >>> 0;
	}
	asPng() {
		try {
			let n = A.__wbindgen_add_to_stack_pointer(-16);
			A.renderedimage_asPng(n, this.__wbg_ptr);
			var e = V()[n / 4 + 0], t = V()[n / 4 + 1];
			if (V()[n / 4 + 2]) throw F(t);
			return F(e);
		} finally {
			A.__wbindgen_add_to_stack_pointer(16);
		}
	}
	get pixels() {
		return F(A.renderedimage_pixels(this.__wbg_ptr));
	}
}, nn = typeof FinalizationRegistry > "u" ? {
	register: () => {},
	unregister: () => {}
} : new FinalizationRegistry((e) => A.__wbg_resvg_free(e >>> 0)), rn = class {
	__destroy_into_raw() {
		let e = this.__wbg_ptr;
		return this.__wbg_ptr = 0, nn.unregister(this), e;
	}
	free() {
		let e = this.__destroy_into_raw();
		A.__wbg_resvg_free(e);
	}
	constructor(e, t, n) {
		try {
			let s = A.__wbindgen_add_to_stack_pointer(-16);
			var r = st(t) ? 0 : ot(t, A.__wbindgen_malloc, A.__wbindgen_realloc), i = I;
			A.resvg_new(s, N(e), r, i, st(n) ? 0 : N(n));
			var a = V()[s / 4 + 0], o = V()[s / 4 + 1];
			if (V()[s / 4 + 2]) throw F(o);
			return this.__wbg_ptr = a >>> 0, this;
		} finally {
			A.__wbindgen_add_to_stack_pointer(16);
		}
	}
	get width() {
		return A.resvg_width(this.__wbg_ptr);
	}
	get height() {
		return A.resvg_height(this.__wbg_ptr);
	}
	render() {
		try {
			let n = A.__wbindgen_add_to_stack_pointer(-16);
			A.resvg_render(n, this.__wbg_ptr);
			var e = V()[n / 4 + 0], t = V()[n / 4 + 1];
			if (V()[n / 4 + 2]) throw F(t);
			return tn.__wrap(e);
		} finally {
			A.__wbindgen_add_to_stack_pointer(16);
		}
	}
	toString() {
		let e, t;
		try {
			let i = A.__wbindgen_add_to_stack_pointer(-16);
			A.resvg_toString(i, this.__wbg_ptr);
			var n = V()[i / 4 + 0], r = V()[i / 4 + 1];
			return e = n, t = r, H(n, r);
		} finally {
			A.__wbindgen_add_to_stack_pointer(16), A.__wbindgen_free(e, t, 1);
		}
	}
	innerBBox() {
		let e = A.resvg_innerBBox(this.__wbg_ptr);
		return e === 0 ? void 0 : dt.__wrap(e);
	}
	getBBox() {
		let e = A.resvg_getBBox(this.__wbg_ptr);
		return e === 0 ? void 0 : dt.__wrap(e);
	}
	cropByBBox(e) {
		lt(e, dt), A.resvg_cropByBBox(this.__wbg_ptr, e.__wbg_ptr);
	}
	imagesToResolve() {
		try {
			let n = A.__wbindgen_add_to_stack_pointer(-16);
			A.resvg_imagesToResolve(n, this.__wbg_ptr);
			var e = V()[n / 4 + 0], t = V()[n / 4 + 1];
			if (V()[n / 4 + 2]) throw F(t);
			return F(e);
		} finally {
			A.__wbindgen_add_to_stack_pointer(16);
		}
	}
	resolveImage(e, t) {
		try {
			let r = A.__wbindgen_add_to_stack_pointer(-16), i = ot(e, A.__wbindgen_malloc, A.__wbindgen_realloc), a = I;
			A.resvg_resolveImage(r, this.__wbg_ptr, i, a, N(t));
			var n = V()[r / 4 + 0];
			if (V()[r / 4 + 1]) throw F(n);
		} finally {
			A.__wbindgen_add_to_stack_pointer(16);
		}
	}
};
async function an(e, t) {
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
function on() {
	let e = {};
	return e.wbg = {}, e.wbg.__wbg_new_28c511d9baebfa89 = function(e, t) {
		return N(Error(H(e, t)));
	}, e.wbg.__wbindgen_memory = function() {
		return N(A.memory);
	}, e.wbg.__wbg_buffer_12d079cc21e14bdb = function(e) {
		return N(P(e).buffer);
	}, e.wbg.__wbg_newwithbyteoffsetandlength_aa4a17c33a06e5cb = function(e, t, n) {
		return N(new Uint8Array(P(e), t >>> 0, n >>> 0));
	}, e.wbg.__wbindgen_object_drop_ref = function(e) {
		F(e);
	}, e.wbg.__wbg_new_63b92bc8671ed464 = function(e) {
		return N(new Uint8Array(P(e)));
	}, e.wbg.__wbg_values_839f3396d5aac002 = function(e) {
		return N(P(e).values());
	}, e.wbg.__wbg_next_196c84450b364254 = function() {
		return function(e, t) {
			try {
				return e.apply(this, t);
			} catch (e) {
				A.__wbindgen_exn_store(N(e));
			}
		}(function(e) {
			return N(P(e).next());
		}, arguments);
	}, e.wbg.__wbg_done_298b57d23c0fc80c = function(e) {
		return P(e).done;
	}, e.wbg.__wbg_value_d93c65011f51a456 = function(e) {
		return N(P(e).value);
	}, e.wbg.__wbg_instanceof_Uint8Array_2b3bbecd033d19f6 = function(e) {
		let t;
		try {
			t = P(e) instanceof Uint8Array;
		} catch {
			t = !1;
		}
		return t;
	}, e.wbg.__wbindgen_string_get = function(e, t) {
		let n = P(t), r = typeof n == "string" ? n : void 0;
		var i = st(r) ? 0 : ot(r, A.__wbindgen_malloc, A.__wbindgen_realloc), a = I;
		V()[e / 4 + 1] = a, V()[e / 4 + 0] = i;
	}, e.wbg.__wbg_new_16b304a2cfa7ff4a = function() {
		return N([]);
	}, e.wbg.__wbindgen_string_new = function(e, t) {
		return N(H(e, t));
	}, e.wbg.__wbg_push_a5b05aedc7234f9f = function(e, t) {
		return P(e).push(P(t));
	}, e.wbg.__wbg_length_c20a40f15020d68a = function(e) {
		return P(e).length;
	}, e.wbg.__wbg_set_a47bac70306a19a7 = function(e, t, n) {
		P(e).set(P(t), n >>> 0);
	}, e.wbg.__wbindgen_throw = function(e, t) {
		throw Error(H(e, t));
	}, e;
}
async function sn(e) {
	if (A !== void 0) return A;
	e === void 0 && (e = new URL("index_bg.wasm", void 0));
	let t = on();
	(typeof e == "string" || typeof Request == "function" && e instanceof Request || typeof URL == "function" && e instanceof URL) && (e = fetch(e));
	let { instance: n, module: r } = await an(await e, t);
	return function(e, t) {
		return A = e.exports, sn.__wbindgen_wasm_module = t, L = B = null, A;
	}(n, r);
}
var cn = sn, U = !1, ln = async (e) => {
	if (U) throw Error("Already initialized. The `initWasm()` function can be used only once.");
	await cn(await e), U = !0;
}, un = class extends rn {
	constructor(e, t) {
		if (!U) throw Error("Wasm has not been initialized. Call `initWasm()` function.");
		let n = t?.font;
		if (n && dn(n)) {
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
function dn(e) {
	return Object.prototype.hasOwnProperty.call(e, "fontBuffers");
}
// node_modules/image-size/dist/esm/types/bmp.js
var er = {
	validate: (e) => e.is(0, "BM"),
	calculate: (e) => ({
		height: Math.abs(e.i32le(22)),
		width: e.u32le(18)
	})
}, tr = 1, nr = 6, rr = 16;
function ir(e, t) {
	let n = e.u8(t);
	return n === 0 ? 256 : n;
}
function ar(e, t) {
	let n = nr + t * rr;
	return {
		height: ir(e, n + 1),
		width: ir(e, n)
	};
}
var or = {
	validate(e) {
		let t = e.u16le(0), n = e.u16le(4);
		return t !== 0 || n === 0 ? !1 : e.u16le(2) === tr;
	},
	calculate(e) {
		let t = e.u16le(4);
		if (nr + t * rr > e.byteLength) throw TypeError("Invalid ICO");
		let n = ar(e, 0);
		if (t === 1) return n;
		let r = [];
		for (let n = 0; n < t; n += 1) r.push(ar(e, n));
		return {
			width: n.width,
			height: n.height,
			images: r
		};
	}
}, sr = 2, cr = {
	validate(e) {
		let t = e.u16le(0), n = e.u16le(4);
		return t !== 0 || n === 0 ? !1 : e.u16le(2) === sr;
	},
	calculate: (e) => or.calculate(e)
}, lr = {
	validate: (e) => e.u32le(0) === 542327876,
	calculate: (e) => ({
		height: e.u32le(12),
		width: e.u32le(16)
	})
}, ur = {
	validate: (e) => e.is(0, "GIF8") && (e.u8(4) === 55 || e.u8(4) === 57) && e.u8(5) === 97,
	calculate: (e) => ({
		height: e.u16le(8),
		width: e.u16le(6)
	})
}, W = 8, dr = 16, G = (e) => e.charCodeAt(0) << 24 | e.charCodeAt(1) << 16 | e.charCodeAt(2) << 8 | e.charCodeAt(3);
function ei(e, t, n) {
	let r = e.byteLength - t;
	if (r < W) return;
	let i = e.u32be(t), a;
	if (i === 1) {
		if (r < dr) return;
		let n = e.u64be(t + 8);
		if (n < BigInt(dr) || n > BigInt(r)) return;
		a = Number(n);
	} else a = i === 0 ? r : i;
	if (!(r < a)) return {
		offset: t,
		size: a,
		matches: e.u32be(t + 4) === n
	};
}
function K(e, t, n) {
	let r = G(t), i = n;
	for (; i < e.byteLength && !(e.byteLength - i < W);) {
		let n = ei(e, i, r);
		if (!n) break;
		if (n.matches) return {
			name: t,
			offset: n.offset,
			size: n.size
		};
		i += Math.max(n.size, W);
	}
}
// node_modules/image-size/dist/esm/types/heif.js
var ti = new Map(Object.keys({
	avif: "avif",
	avis: "avif",
	mif1: "heif",
	msf1: "heif",
	heic: "heic",
	heix: "heic",
	hevc: "heic",
	hevx: "heic"
}).map((e) => [G(e), e])), ni = (e, t, n, r) => {
	if (t.size < 40) return;
	let i = e.u32be(t.offset + 8), a = e.u32be(t.offset + 12), o = e.u32be(t.offset + 16), s = e.u32be(t.offset + 20);
	if (a === 0 || s === 0) return;
	let c = Math.round(i / a), l = Math.round(o / s);
	if (!(c <= 0 || l <= 0) && !(c > n || l > r)) return {
		width: c,
		height: l
	};
}, ri = (e, t) => {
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
}, ii = (e, t) => {
	if (t) for (let n of e) {
		let e = t.get(n);
		if (e !== void 0) return e;
	}
}, ai = (e, t, n, r) => {
	if (!t || !n) return;
	let i = K(e, "ipma", r.offset + r.size);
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
}, oi = (e) => {
	let t = /* @__PURE__ */ new Map();
	if (e) for (let n of e.values()) for (let e of n) t.has(e) || t.set(e, n);
	return (e) => t.get(e);
}, si = (e, t) => {
	e.length > 0 && !e[e.length - 1] && (e[e.length - 1] = t);
}, ci = {
	validate(e) {
		if (!e.is(4, "ftyp")) return !1;
		let t = K(e, "ftyp", 0);
		return t ? ti.has(e.u32be(t.offset + 8)) : !1;
	},
	calculate(e) {
		let t = K(e, "meta", 0), n = t && K(e, "iprp", t.offset + 12), r = n && K(e, "ipco", n.offset + 8);
		if (!r) throw TypeError("Invalid HEIF, no ipco box found");
		let i = ti.get(e.u32be(8)), a = [], o = [], s = [], c = [], l = /* @__PURE__ */ new Map(), u = 1, d = r.offset + 8, f = r.offset + r.size, p, m, h, g, _ = 1;
		for (; d + 8 <= f;) {
			let t = e.u32be(d);
			if (t < 8 || d + t > f) break;
			if (e.is(d + 4, "ispe")) {
				if (t < 20) throw TypeError("Invalid HEIF");
				let n = e.u32be(d + 12), r = e.u32be(d + 16);
				u = ri(p, m);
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
				l.set(_, e), si(c, e);
			} else if (e.is(d + 4, "irot")) {
				let t = e.u8(d + 8) & 3;
				p = t, (h ||= /* @__PURE__ */ new Map()).set(_, t);
			} else if (e.is(d + 4, "imir")) {
				let t = e.u8(d + 8) & 1;
				m = t, (g ||= /* @__PURE__ */ new Map()).set(_, t);
			}
			_++, d += t;
		}
		let v = ai(e, t, n, r), y = oi(v), b = t && K(e, "pitm", t.offset + 12), x = b ? e.u8(b.offset + 8) === 0 ? e.u16be(b.offset + 12) : e.u32be(b.offset + 12) : void 0, S = x === void 0 ? void 0 : v?.get(x);
		for (let t = 0; t < a.length; t++) {
			let n = y(s[t]), r = n ? ii(n, l) : c[t], i = o[t];
			a[t] = r ? ni(e, r, i.width, i.height) ?? i : i;
		}
		if (S) {
			let e = ii(S, h), t = ii(S, g);
			(e !== void 0 || t !== void 0) && (u = ri(e, t));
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
}, li = 8, ui = 4, di = 4, ea = new Map(Object.entries({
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
}).map(([e, t]) => [G(e), {
	size: t,
	type: e
}])), ta = {
	validate: (e) => e.is(0, "icns"),
	calculate(e) {
		let t = e.u32be(ui), n = li, r = [];
		for (; n < t && n < e.byteLength;) {
			let t = n + di;
			if (t + 4 > e.byteLength) throw TypeError("Invalid ICNS");
			let i = e.u32be(t);
			if (i < 8) throw TypeError("Invalid ICNS");
			let a = ea.get(e.u32be(n));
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
}, na = {
	validate: (e) => e.u32be(0) === 0xff4fff51,
	calculate: (e) => ({
		height: e.u32be(12),
		width: e.u32be(8)
	})
}, ra = {
	validate(e) {
		if (!e.is(4, "jP  ")) return !1;
		let t = K(e, "ftyp", 0);
		return t ? e.is(t.offset + 8, "jp2 ") : !1;
	},
	calculate(e) {
		let t = K(e, "jp2h", 0), n = t && K(e, "ihdr", t.offset + 8);
		if (n) return {
			height: e.u32be(n.offset + 8),
			width: e.u32be(n.offset + 12)
		};
		throw TypeError("Unsupported JPEG 2000 format");
	}
}, ia = { ORIENTATION: 274 }, aa = {
	BYTE: 1,
	ASCII: 2,
	SHORT: 3,
	LONG: 4,
	RATIONAL: 5
}, oa = (e, t = 0, n = Object.values(ia)) => {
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
		(c === aa.SHORT || c === aa.LONG) && e.getUint32(i + 4, r) === 1 && (s[a] = c === aa.SHORT ? e.getUint16(i + 8, r) : e.getUint32(i + 8, r));
	}
	return {
		byteOrder: r ? "little-endian" : "big-endian",
		tags: s
	};
}, sa = (e, t = 0) => oa(e, t)?.tags[ia.ORIENTATION], ca = new TextDecoder(), la = class e extends DataView {
	static from(t) {
		return new e(t.buffer, t.byteOffset, t.length);
	}
	bytes() {
		return new Uint8Array(this.buffer, this.byteOffset, this.byteLength);
	}
	utf8(e = 0, t = this.byteLength) {
		let n = Math.max(0, Math.min(e, this.byteLength)), r = Math.max(0, Math.min(t, this.byteLength) - n);
		return ca.decode(new DataView(this.buffer, this.byteOffset + n, r));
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
}, ua = "Exif", da = 2, eo = 6, to = 19789, no = 18761;
function ro(e, t, n) {
	let r = new la(e.buffer, e.byteOffset + t + da, n - da), i = r.u16be(eo);
	if (i === to || i === no) return sa(r, eo);
}
var io = {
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
				if (e.is(n + 2, ua) && (r = ro(e, n, t)), (i = e.u8(n + t + 1)) === 192 || i === 193 || i === 194) {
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
}, ao = class {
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
function oo(e, t) {
	if (t) return 8 * (1 + e.getBits(5));
	let n = [
		9,
		13,
		18,
		30
	][e.getBits(2)];
	return 1 + e.getBits(n);
}
function so(e, t, n, r) {
	return t && n === 0 ? 8 * (1 + e.getBits(5)) : n === 0 ? oo(e, !1) : Math.floor(r * [
		1,
		1.2,
		4 / 3,
		1.5,
		16 / 9,
		5 / 4,
		2
	][n - 1]);
}
var co = {
	validate: (e) => e.u8(0) === 255 && e.u8(1) === 10,
	calculate(e) {
		let t = new ao(e.bytes(), "little-endian"), n = t.getBits(1) === 1, r = oo(t, n);
		return {
			width: so(t, n, t.getBits(3), r),
			height: r
		};
	}
}, lo = 16;
function uo(e) {
	let t, n = 0, r = 0;
	for (; r < e.byteLength;) {
		let i = K(e, "jxlp", r);
		if (!i) break;
		if (i.size < 12) throw TypeError("Invalid JXL");
		t ??= new Uint8Array(lo);
		let a = Math.min(i.size - 12, t.length - n);
		if (t.set(new Uint8Array(e.buffer, e.byteOffset + i.offset + 12, a), n), (n += a) === lo) break;
		r = i.offset + i.size;
	}
	if (t) return t.subarray(0, n);
}
var es = {
	validate(e) {
		if (!e.is(4, "JXL ")) return !1;
		let t = K(e, "ftyp", 0);
		return t ? e.is(t.offset + 8, "jxl ") : !1;
	},
	calculate(e) {
		let t = function(e) {
			let t = K(e, "jxlc", 0);
			return t ? function(e, t, n) {
				return new Uint8Array(e.buffer.slice(e.byteOffset + t, e.byteOffset + n));
			}(e, t.offset + 8, t.offset + t.size) : uo(e);
		}(e);
		if (t) return co.calculate(la.from(t));
		throw TypeError("Invalid JXL");
	}
}, ts = {
	WIDTH: 48256,
	HEIGHT: 48257
}, ns = 12, rs = {
	validate: (e) => e.u32be(0) === 0x4949bc01,
	calculate(e) {
		let t = e.u32le(4), n = e.u16le(t), r = 0, i = 0;
		for (let a = 0; a < n; a++) {
			let n = t + 2 + a * ns, o = e.u16le(n);
			o === ts.WIDTH ? r = e.u32le(n + 8) : o === ts.HEIGHT && (i = e.u32le(n + 8));
		}
		return {
			width: r,
			height: i
		};
	}
}, is = {
	validate: (e) => e.is(1, "KTX 11") || e.is(1, "KTX 20"),
	calculate: (e) => {
		let t = e.u8(5) === 49 ? "ktx" : "ktx2", n = t === "ktx" ? 36 : 20;
		return {
			height: e.u32le(n + 4),
			width: e.u32le(n),
			type: t
		};
	}
}, as = "PNG\r\n\n", os = "IHDR", ss = "eXIf", cs = "CgBI";
function ls(e) {
	let t = 8;
	for (; t + 8 < e.byteLength;) {
		let n = e.u32be(t);
		if (e.is(t + 4, ss)) return t + 8;
		if (e.is(t + 4, "IDAT") || e.is(t + 4, "IEND")) return;
		t += 12 + n;
	}
}
var us = {
	validate(e) {
		if (e.is(1, as)) {
			if (!(e.is(12, cs) ? e.is(28, os) : e.is(12, os))) throw TypeError("Invalid PNG");
			return !0;
		}
		return !1;
	},
	calculate(e) {
		if (e.is(12, cs)) return {
			height: e.u32be(36),
			width: e.u32be(32)
		};
		let t = ls(e), n = t ? sa(e, t) : void 0;
		return {
			height: e.u32be(20),
			...n ? { orientation: n } : {},
			width: e.u32be(16)
		};
	}
}, ds = new Map(Object.entries({
	P1: "pbm/ascii",
	P2: "pgm/ascii",
	P3: "ppm/ascii",
	P4: "pbm",
	P5: "pgm",
	P6: "ppm",
	P7: "pam",
	PF: "pfm"
}).map(([e, t]) => [e.charCodeAt(0) * 256 + e.charCodeAt(1), t])), ec = (e) => e.byteLength < 2 ? -1 : e.u8(0) * 256 + e.u8(1), tc = 16, nc = (e) => e === 32 || e === 9 || e === 10 || e === 13, rc = (e) => e === 10 || e === 13, ic = {
	default: (e) => {
		let t = [], n = "", r = !1;
		for (let i = 2; i < e.byteLength && t.length < 2; i++) {
			let a = e.u8(i);
			r ? r = !rc(a) : a === 35 ? r = !0 : nc(a) ? n &&= (t.push(n), "") : n += String.fromCharCode(a);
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
			if (!rc(a)) n.length < tc ? n += String.fromCharCode(a) : r = !0;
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
}, ac = {
	validate: (e) => ds.has(ec(e)),
	calculate(e) {
		let t = ds.get(ec(e));
		return (t && ic[t] || ic.default)(e);
	}
}, oc = {
	validate: (e) => e.is(0, "8BPS"),
	calculate: (e) => ({
		height: e.u32be(14),
		width: e.u32be(18)
	})
}, sc = /<svg\s([^>"']|"[^"]*"|'[^']*')*>/, q = {
	height: /\sheight=(['"])([^%]+?)\1/,
	root: sc,
	viewbox: /\sviewBox=(['"])(.+?)\1/i,
	width: /\swidth=(['"])([^%]+?)\1/
}, cc = 2.54, lc = {
	in: 96,
	cm: 96 / cc,
	em: 16,
	ex: 8,
	m: 96 / cc * 100,
	mm: 96 / cc / 10,
	pc: 96 / 72 / 12,
	pt: 96 / 72,
	px: 1
}, uc = RegExp(`^([0-9.]+(?:e\\d+)?)(${Object.keys(lc).join("|")})?$`);
function J(e) {
	let t = uc.exec(e);
	if (!t) return;
	let n = Number(t[1]) * (lc[t[2]] || 1);
	return Number.isFinite(n) ? Math.round(n) : void 0;
}
function dc(e) {
	let t = e.match(q.width), n = e.match(q.height), r = e.match(q.viewbox);
	return {
		height: n && J(n[2]),
		viewbox: r && function(e) {
			let t = e.trim().split(/[\s,]+/);
			return {
				height: J(t[3]),
				width: J(t[2])
			};
		}(r[2]),
		width: t && J(t[2])
	};
}
var el = {
	validate: (e) => sc.test(e.utf8(0, 1e3)),
	calculate(e) {
		let t = e.utf8().match(q.root);
		if (t) {
			let e = dc(t[0]);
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
}, tl = /* @__PURE__ */ new Set([
	1,
	2,
	3,
	9,
	10,
	11
]), nl = /* @__PURE__ */ new Set([1, 9]), rl = /* @__PURE__ */ new Set([
	8,
	15,
	16,
	24,
	32
]), il = (e) => e <= 1, al = (e) => tl.has(e), ol = (e) => nl.has(e), sl = (e, t) => t === (e === 1), cl = (e) => e.u16le(3) !== 0 || e.u16le(5) !== 0 || e.u8(7) !== 0, ll = (e) => rl.has(e), ul = {
	validate(e) {
		let t = e.u8(1);
		if (!il(t)) return !1;
		let n = e.u8(2);
		if (!al(n)) return !1;
		let r = ol(n);
		return !sl(t, r) || !r && cl(e) ? !1 : ll(e.u8(16));
	},
	calculate(e) {
		return {
			height: e.u16le(14),
			width: e.u16le(12)
		};
	}
}, Y = {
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
function dl(e, t, n, r) {
	switch (t) {
		case Y.TYPE.SHORT: return e.getUint16(n, r);
		case Y.TYPE.LONG: return e.getUint32(n, r);
		case Y.TYPE.LONG8: {
			let t = Number(e.getBigUint64(n, r));
			if (t > 2 ** 53 - 1) throw TypeError("Invalid Tiff. Value too large");
			return t;
		}
		default: return 0;
	}
}
function eu(e, t, { isBigEndian: n, isBigTiff: r }) {
	let i = {}, a = r ? Y.ENTRY_SIZE.BIG : Y.ENTRY_SIZE.STANDARD, o = r ? 12 : 8, s = !n;
	for (let n = t; n + a < e.byteLength; n += a) {
		let t = e.getUint16(n, s), a = e.getUint16(n + 2, s), c = r ? Number(e.getBigUint64(n + 4, s)) : e.getUint32(n + 4, s);
		if (t === 0) break;
		c === 1 && (a === Y.TYPE.SHORT || a === Y.TYPE.LONG || r && a === Y.TYPE.LONG8) && (i[t] = dl(e, a, n + o, s));
	}
	return i;
}
var tu = /* @__PURE__ */ new Set([
	0x49492a00,
	0x4d4d002a,
	0x49492b00,
	0x4d4d002b
]);
function nu(e) {
	return {
		height: 1 + ((e.u8(24) & 15) << 10 | e.u8(23) << 2 | (e.u8(22) & 192) >> 6),
		width: 1 + ((e.u8(22) & 63) << 8 | e.u8(21))
	};
}
// node_modules/image-size/dist/esm/types/index.js
var ru = /* @__PURE__ */ new Map([
	["bmp", er],
	["cur", cr],
	["dds", lr],
	["gif", ur],
	["heif", ci],
	["icns", ta],
	["ico", or],
	["j2c", na],
	["jp2", ra],
	["jpg", io],
	["jxl", es],
	["jxl-stream", co],
	["jxr", rs],
	["ktx", is],
	["png", us],
	["pnm", ac],
	["psd", oc],
	["svg", el],
	["tga", ul],
	["tiff", {
		validate: (e) => tu.has(e.u32be(0)),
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
			let r = n.isBigTiff ? Y.COUNT_SIZE.BIG : Y.COUNT_SIZE.STANDARD, i = !n.isBigEndian, a = eu(e, (n.isBigTiff ? Number(e.getBigUint64(8, i)) : e.getUint32(4, i)) + r, n), o = {
				height: a[Y.TAG.HEIGHT],
				width: a[Y.TAG.WIDTH],
				type: n.isBigTiff ? "bigtiff" : "tiff"
			};
			if (a[Y.TAG.COMPRESSION] && (o.compression = a[Y.TAG.COMPRESSION]), a[Y.TAG.ORIENTATION] && (o.orientation = a[Y.TAG.ORIENTATION]), !o.width || !o.height) throw TypeError("Invalid Tiff. Missing tags");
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
			if (e.is(12, "VP8L") && t) return nu(e);
			throw TypeError("Invalid WebP");
		}
	}]
]), iu = Array.from(ru.keys()), au = /* @__PURE__ */ new Map([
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
function ou(e) {
	let t = e.byteLength > 0 ? e.u8(0) : -1, n = au.get(t), r = (t) => {
		try {
			return !!ru.get(t)?.validate(e);
		} catch (e) {
			if (e instanceof RangeError) return !1;
			throw e;
		}
	};
	return n?.find(r) || iu.find(r);
}
// node_modules/image-size/dist/esm/lookup.js
var su = { disabledTypes: [] };
function cu(e) {
	let t = la.from(e), n = ou(t);
	if (n !== void 0) {
		if (su.disabledTypes.indexOf(n) > -1) throw TypeError(`disabled file type: ${n}`);
		let e;
		try {
			e = ru.get(n)?.calculate(t);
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
var X = {
	canvas: "#000000",
	panel: "#111113",
	inset: "#1a1a1d",
	border: "#343437",
	text: "#f4f4f5",
	muted: "#a4a4aa",
	like: "#ff494f"
}, lu = {
	x: "M1 1h6.6l5.62 7.54L19.8 1h2.3l-7.8 8.96L23.99 23h-6.6l-6.1-8.2L4.14 23H1.82l8.4-9.64ZM4.45 2.72l13.78 18.56h2.33L6.76 2.72Z",
	回复: "M21.9 11.55c0 4.81-4.38 8.73-9.86 8.73-1.77 0-3.44-.41-4.87-1.14L2 20.66l1.59-4.59a8.02 8.02 0 0 1-1.45-4.52c0-4.82 4.42-8.74 9.9-8.74s9.86 3.92 9.86 8.74Z",
	转帖: "M13.4 3.3 22 11.6l-8.6 8v-4.9c-5.3 0-8.9 2.2-11.4 5.7C3.1 12 6.6 8 13.4 8Z",
	喜欢: "M12 21.6C9.6 19.4 1.5 14.3 1.5 8.3A5.85 5.85 0 0 1 12 4.72 5.85 5.85 0 0 1 22.5 8.3c0 6-8.1 11.1-10.5 13.3Z",
	收藏: "m12 2 3.05 6.55 7.1.94-5.21 4.93 1.29 7.08L12 18.03 5.77 21.5l1.29-7.08-5.21-4.93 7.1-.94Z",
	引用: "M10 6H3v8h4l-2 5 5-5ZM21 6h-7v8h4l-2 5 5-5Z",
	浏览: "M4 19V9m5 10V4m6 15v-6m5 6V7",
	replyTo: "M4 3v8a4 4 0 0 0 4 4h12m-5-5 5 5-5 5"
};
function Z(e) {
	let t = e === "x" || e === "喜欢" ? `fill="${e === "喜欢" ? X.like : X.text}" fill-rule="evenodd"` : `fill="none" stroke="${e === "引用" || e === "浏览" || e === "replyTo" ? X.muted : X.text}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"`;
	return `<path d="${lu[e]}" ${t}/>`;
}
var uu = [
	"回复",
	"转帖",
	"喜欢",
	"收藏"
];
function du(e) {
	let t = new Map(e.stats), n = uu.flatMap((e) => {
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
// src/card.ts
var ed = `
*{box-sizing:border-box}
body{margin:0;width:720px;padding:20px;background:${X.canvas};color:${X.text};font:26px/1.42 "Noto Sans CJK SC","Microsoft YaHei",Arial,sans-serif;overflow-wrap:anywhere;line-break:strict}
article{background:${X.panel};border:2px solid ${X.border};border-radius:30px;padding:27px 21px 17px}
article+article{margin-top:20px}
.author,.metrics,.who,.metrics span{display:flex;align-items:center}
.author{gap:14px;margin-bottom:18px}
.avatar{background:${X.border};flex:none;width:82px;height:82px;display:grid;place-items:center;border-radius:12px;overflow:hidden;font-size:30px}
.avatar img{width:100%;height:100%;object-fit:cover}
.identity{min-width:0;flex:1;font:27px/1.35 Arial,"Microsoft YaHei",sans-serif}
.who{font-size:28px;font-weight:600;gap:7px}
.who svg{width:21px;height:21px;flex:none}
.brand{width:54px;height:54px;flex:none;margin-right:12px}
.handle,.source,.reply,figcaption,.missing,.aside{color:${X.muted}}
.reply,.missing,.aside{font-size:18px;margin-bottom:12px}
.reply{display:flex;align-items:center;gap:6px}
.reply svg{width:18px;height:18px;flex:none}
p{margin:0 0 12px;white-space:pre-wrap;min-height:1.42em}
.title,.heading{font-size:30px;font-weight:600}
.code{font-family:monospace}
figure{margin:20px 0 10px}
.photo{position:relative;width:100%;max-width:100%;border-radius:26px;overflow:hidden;margin:auto}
.photo img{display:block;width:100%;height:auto;max-height:3200px;object-fit:contain}
.photo::after{content:"";position:absolute;inset:0;border:1px solid ${X.border};border-radius:inherit}
figcaption{font-size:17px;margin-top:8px;white-space:pre-wrap}
blockquote{margin:20px 0 10px;font-size:22px}
blockquote article{padding:16px 16px 12px;background:${X.inset};border-radius:22px}
blockquote .avatar{width:56px;height:56px}
blockquote .author{margin-bottom:12px}
blockquote .identity{font-size:20px}
blockquote .who{font-size:21px}
blockquote .brand{width:35px;height:35px}
.metrics{font:25px/1.25 Arial,sans-serif;flex-wrap:wrap;justify-content:space-between;gap:12px;margin:24px 0 12px}
.metrics span{gap:11px}
.metrics svg{width:32px;height:32px}
.metrics .like{color:${X.like}}
blockquote .metrics{font-size:19px;margin-top:16px}
blockquote .metrics svg{width:24px;height:24px}
.source,.source span{display:flex;align-items:center;gap:5px}
.source{font-size:14px;line-height:1.4;white-space:pre-wrap;flex-wrap:wrap;gap:5px 14px}
.source svg{width:17px;height:17px}
.source .link{margin-right:auto}
blockquote .source{font-size:13px}
`, Q = (e) => e.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"), td = "<svg viewBox=\"0 0 20 20\"><circle cx=\"10\" cy=\"10\" r=\"10\" fill=\"#168cd8\"/><path d=\"m5 10 3.5 3.5L15 6.5\" stroke=\"white\" stroke-width=\"2.2\" fill=\"none\"/></svg>";
function nd(e, t) {
	let n = rt(e);
	function r(e) {
		return "text" in e ? `<p dir="auto" class="${e.style ?? ""}">${Q(e.text)}</p>` : e.pictures.map((e) => {
			let n = t.get(e.url), r = it(e, !!n);
			return `<figure>${n ? `<div class="photo"><img src="${n}"></div>` : ""}${r ? `<figcaption dir="auto">${Q(r)}</figcaption>` : ""}</figure>`;
		}).join("");
	}
	function i(e) {
		let n = t.get(e.avatar ?? ""), a = e.name || e.handle || "X", { metrics: o, info: s, extra: c } = du(e);
		return `<article>
      <div class="author">
        <div class="avatar">${n ? `<img src="${n}">` : Q(Array.from(a)[0])}</div>
        <div class="identity"><div class="who">${Q(a)}${e.verified ? td : ""}</div>
        <div class="handle">@${Q(e.handle)}</div></div>
        <svg class="brand" viewBox="0 0 24 24">${Z("x")}</svg>
      </div>
      ${e.replyingTo ? `<div class="reply"><svg viewBox="0 0 24 24">${Z("replyTo")}</svg>@${Q(e.replyingTo)}</div>` : ""}
      ${e.blocks.map(r).join("")}
      ${e.quote ? `<blockquote>${i(e.quote)}</blockquote>` : ""}
      ${o.length ? `<div class="metrics">${o.map(({ key: e, count: t }) => `<span class="${e === "喜欢" ? "like" : ""}"><svg viewBox="0 0 24 24">${Z(e)}</svg>${Q(t)}</span>`).join("")}</div>` : ""}
      <div class="source"><div class="link">${Q(s)}</div>${c.map(({ key: e, count: t }) => `<span><svg viewBox="0 0 24 24">${Z(e)}</svg>${Q(t)}</span>`).join("")}</div>
    </article>`;
	}
	return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
  <style>${ed}</style></head><body><main>
  ${n.missing ? `<div class="missing">更早的上文未展开 · x.com/i/status/${n.missing}</div>` : ""}
  ${n.posts.map(i).join("")}
  </main></body></html>`;
}
var rd = "(async () => {\n  await document.fonts.ready\n  await Promise.all(Array.from(document.images, img => img.decode().catch(() => {\n    img.replaceWith(document.createTextNode(\"图片解码失败\"))\n  })))\n  return Math.ceil(document.body.getBoundingClientRect().height)\n})()";
// src/size.ts
async function id(e, t, n, r) {
	let i = e / 720, a = Math.floor(Math.min(t, 32e3 / i, Math.sqrt(16e6 / i)));
	for (; a > 0;) {
		n.throwIfAborted();
		let e = await r(a);
		n.throwIfAborted();
		let t = (e.length - e.indexOf(",") - 1) * 3 / 4 - (e.endsWith("==") ? 2 : +!!e.endsWith("="));
		if (t <= 8388608) return e;
		a = Math.floor(a * .9 * Math.sqrt(u / t));
	}
	throw new O("内容过长，无法生成符合附件大小限制的长图。");
}
// src/browser.ts
async function ad(e, t) {
	t.throwIfAborted();
	let n = await s(r(l(), "social-link-img-"));
	try {
		return await od(e, n, t);
	} finally {
		await c(n, {
			force: !0,
			recursive: !0,
			maxRetries: 3
		});
	}
}
async function od(t, n, r) {
	let i = {};
	for (let e of [
		"PATH",
		"HOME",
		"LANG",
		"LD_LIBRARY_PATH",
		"FONTCONFIG_FILE",
		"FONTCONFIG_PATH",
		"XDG_RUNTIME_DIR"
	]) process.env[e] && (i[e] = process.env[e]);
	let a = process.env.SOCIAL_LINK_CHROMIUM || [
		"/usr/bin/chromium",
		"/usr/bin/chromium-browser",
		"/usr/bin/google-chrome",
		"/usr/bin/chrome-headless-shell"
	].find((t) => e(t)) || "chromium", s = o(a, [
		"--headless",
		"--disable-gpu",
		"--disable-background-networking",
		"--disable-extensions",
		"--no-first-run",
		"--host-resolver-rules=MAP * ~NOTFOUND",
		"--remote-debugging-port=0",
		"--user-data-dir=" + n,
		"about:blank"
	], {
		stdio: [
			"ignore",
			"ignore",
			"pipe"
		],
		env: i
	}), c, l = new Promise((e) => s.once("close", () => e())), u = () => {}, d = () => u(new O("无法渲染卡片，请检查 Chromium 和字体安装。")), f = () => {
		u(r.reason), s.kill();
	};
	s.on("error", (e) => {
		e.code === "ENOENT" ? u(new O("未找到 Chromium。")) : d();
	}), s.on("exit", d), r.addEventListener("abort", f, { once: !0 });
	try {
		r.throwIfAborted();
		let e = await new Promise((e, t) => {
			u = t;
			let n = "";
			s.stderr.on("data", (t) => {
				n = (n + t.toString()).slice(-4096);
				let r = n.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[\da-f-]{36})/);
				r && e(r[1]);
			});
		}), n = c = new WebSocket(e);
		await new Promise((e, t) => {
			u = t, n.onopen = () => e(), n.onerror = n.onclose = d;
		});
		let i = 0, a;
		function o(e, t = {}) {
			if (r.throwIfAborted(), n.readyState !== WebSocket.OPEN) throw new O("浏览器已关闭。");
			return new Promise((r, o) => {
				u = o, n.onmessage = (e) => {
					let t = JSON.parse(e.data);
					t.id === i && (t.error ? d() : r(t.result));
				}, n.send(JSON.stringify({
					id: ++i,
					sessionId: a,
					method: e,
					params: t
				}));
			});
		}
		let { targetId: l } = await o("Target.createTarget", { url: "about:blank" });
		a = (await o("Target.attachToTarget", {
			targetId: l,
			flatten: !0
		})).sessionId, await o("Emulation.setDeviceMetricsOverride", {
			width: 720,
			height: 900,
			deviceScaleFactor: 1,
			mobile: !1
		});
		let { frameTree: f } = await o("Page.getFrameTree");
		await o("Page.setDocumentContent", {
			frameId: f.frame.id,
			html: t
		});
		let p = await async function(e) {
			let { result: t, exceptionDetails: n } = await o("Runtime.evaluate", {
				expression: e,
				returnByValue: !0,
				awaitPromise: !0
			});
			if (n || !Number.isSafeInteger(t.value)) throw new O("卡片排版失败。");
			return t.value;
		}(rd);
		return await id(p, 1080, r, async (e) => {
			let { data: t } = await o("Page.captureScreenshot", {
				format: "jpeg",
				quality: 93,
				captureBeyondViewport: !0,
				clip: {
					x: 0,
					y: 0,
					width: 720,
					height: p,
					scale: e / 720
				}
			});
			return "data:image/jpeg;base64," + t;
		});
	} finally {
		r.removeEventListener("abort", f), c?.close(), s.exitCode === null && s.kill();
		let e = setTimeout(() => s.kill("SIGKILL"), 1500);
		await l, clearTimeout(e);
	}
}
// src/render.ts
var sd, cd;
function ld(e) {
	return new Uint8Array(a(le(e)));
}
var ud = [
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
], dd = (e) => e.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"), ef = /[（《「『【“‘(\[]/u, tf = /[，。、；：！？”’）》」』】…,.!?;:%)\]]/u, nf = /[a-zA-Z0-9_]/;
function rf(e, t, n) {
	let r = [];
	for (let i of e.replaceAll("	", "    ").split(/\r?\n/)) {
		let e = Array.from(i);
		e.length || r.push("");
		let a = 0;
		for (; a < e.length;) {
			let i = a, o = 0, s = a;
			for (; i < e.length;) {
				let r = e[i], c = e[i - 1];
				if (!c || ef.test(c) || tf.test(r) || /\s/.test(r) || nf.test(c) && nf.test(r) || (s = i), (o += ud[r.codePointAt(0) - 32] ?? 100) * n > t * 97 && i > a) break;
				i++;
			}
			for (i < e.length && s > a && (i = s), r.push(e.slice(a, i).join("").trimEnd()), a = i; e[a] === " ";) a++;
		}
	}
	return r;
}
function $(e, t, n, r, i, a = "start", o = !1) {
	return `<text x="${e}" y="${t}" font-size="${r}" fill="${i}" text-anchor="${a}" ${o ? `stroke="${i}" stroke-width="0.65"` : ""} xml:space="preserve">${dd(n)}</text>`;
}
function af(e, t) {
	let n = rt(e), { text: r, muted: i } = X, a = 0;
	function o(e, t, n, r, i, o = !1) {
		let s = "clip" + a++, c = Math.min(o ? 12 : 26, r / 2, i / 2), l = `<rect x="${t}" y="${n}" width="${r}" height="${i}" rx="${c}"/>`, u = o ? "" : `<rect x="${t + .5}" y="${n + .5}" width="${r - 1}" height="${i - 1}" rx="${c - .5}" fill="none" stroke="${X.border}" stroke-width="1"/>`;
		return `<defs><clipPath id="${s}">${l}</clipPath></defs>
      <g clip-path="url(#${s})"><image x="${t}" y="${n}" width="${r}" height="${i}" preserveAspectRatio="${o ? "xMidYMid slice" : "xMidYMid meet"}" xlink:href="${e}"/></g>${u}`;
	}
	function s(e, n, a, c = !1) {
		let l = c ? 18 : 23, u = a + l, d = 720 - 2 * u, f = c ? 56 : 82, p = c ? 35 : 54, m = e.name || e.handle || "X", h = t.get(e.avatar ?? ""), g = "", _ = n + l + (c ? 0 : 6);
		function v(e, t, n = r, i = 12) {
			let a = Math.round(t * 1.42);
			for (let r of rf(e, d, t)) r && (g += $(u, _ + t, r, t, n)), _ += r ? a : Math.ceil(t * .7);
			_ += i;
		}
		function y(e) {
			let n = t.get(e.url), r = !1;
			if (n && /^data:image\/(jpeg|png|gif);base64,/.test(n)) try {
				let e = cu(Buffer.from(n.slice(n.indexOf(",") + 1), "base64"));
				if (e.height * e.width <= 2e7) {
					let t = Math.min(d / e.width, 3200 / e.height), i = Math.max(1, Math.round(e.width * t)), a = Math.max(1, Math.round(e.height * t));
					_ += 8, g += o(n, u + (d - i) / 2, _, i, a), _ += a + 10, r = !0;
				}
			} catch {}
			let a = it(e, r);
			a && v(a, 17, i);
		}
		let b = _;
		g += h ? o(h, u, _, f, f, !0) : `<rect x="${u}" y="${_}" width="${f}" height="${f}" rx="12" fill="${X.border}"/>` + $(u + f / 2, _ + f / 2 + 10, Array.from(m)[0], 30, r, "middle"), g += `<g transform="translate(${u + d - p - 12} ${_ + (f - p) / 2}) scale(${p / 24})">${Z("x")}</g>`;
		let x = u + f + 14, S = c ? 21 : 28, ee = d - f - p - 50, te = rf(m + (e.verified ? " ✓" : ""), ee, S), C = rf("@" + e.handle, ee, S - 1), w = Math.round(S * 1.35);
		_ += Math.max(0, (f - (te.length + C.length) * w) / 2);
		for (let e of te) g += $(x, _ + S, e, S, r, "start", !0), _ += w;
		for (let e of C) g += $(x, _ + S - 1, e, S - 1, i), _ += w;
		_ = Math.max(_, b + f) + (c ? 12 : 18), e.replyingTo && (g += `<g transform="translate(${u} ${_ + 3}) scale(0.75)">${Z("replyTo")}</g>`, g += $(u + 24, _ + 18, "@" + e.replyingTo, 18, i), _ += 38);
		for (let t of e.blocks) if ("pictures" in t) t.pictures.forEach(y);
		else {
			let e = t.style === "heading" || t.style === "title" ? 30 : t.style === "aside" ? 18 : c ? 22 : 26;
			v(t.text, e, t.style === "aside" ? i : r);
		}
		if (e.quote) {
			let t = s(e.quote, _ + 8, u, !0);
			g += t.svg, _ = t.bottom + 10;
		}
		let { metrics: T, info: E, extra: D } = du(e);
		if (T.length) {
			_ += c ? 6 : 14;
			let e = c ? 24 : 32, t = c ? 19 : 25, n = c ? 8 : 11, i = T.map(({ key: r, count: i }) => {
				let a = Array.from(i).reduce((e, n) => e + (ud[n.charCodeAt(0) - 32] ?? 100) * t / 100, 0);
				return {
					key: r,
					count: i,
					width: e + n + a
				};
			}), a = i.reduce((e, t) => e + t.width, 0), o = Math.min(1, d / (a + 18 * (i.length - 1))), s = (d / o - a) / Math.max(1, i.length - 1), l = 0;
			g += `<g transform="translate(${u} ${_}) scale(${o})">`;
			for (let a of i) g += `<g transform="translate(${l} 0) scale(${e / 24})">${Z(a.key)}</g>`, g += $(l + e + n, (e + t * .72) / 2, a.count, t, a.key === "喜欢" ? X.like : r), l += a.width + s;
			g += "</g>", _ += Math.ceil(o * e) + 12;
		}
		let O = c ? 13 : 14;
		if (v(E, O, i, 0), D.length) {
			let e = D.reduce((e, t) => e + 36 + t.count.length * 8, 0) - 14;
			Array.from(E).reduce((e, t) => e + (ud[t.charCodeAt(0) - 32] ?? 100) * O / 100, 0) + e + 12 > d && (_ += 21);
			let t = u + d - e;
			for (let e of D) g += `<g transform="translate(${t} ${_ - 19}) scale(${17 / 24})">${Z(e.key)}</g>`, g += $(t + 22, _ - 6, e.count, 14, i), t += 36 + e.count.length * 8;
		}
		let ne = _ + l - 4;
		return {
			svg: `<rect x="${a}" y="${n}" width="${720 - a * 2}" height="${ne - n}" rx="${c ? 22 : 30}" fill="${c ? X.inset : X.panel}" stroke="${X.border}" stroke-width="2"/>${g}`,
			bottom: ne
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
    <rect width="720" height="${u}" fill="${X.canvas}"/>${l}</svg>`,
		height: u
	};
}
async function of(t, n, r) {
	if (r.throwIfAborted(), process.env.SOCIAL_LINK_CHROMIUM || [
		"/usr/bin/chromium",
		"/usr/bin/chromium-browser",
		"/usr/bin/google-chrome",
		"/usr/bin/chrome-headless-shell"
	].some((t) => e(t))) try {
		return await ad(nd(t, n), r);
	} catch {
		r.throwIfAborted();
	}
	await (sd ??= ln(ld("resvg.wasm.gz"))), cd ??= ld("NotoSansSC.ttf.gz");
	let { svg: i, height: a } = af(t, n);
	return id(a, 1080, r, (e) => {
		let t = new un(i, {
			font: {
				fontBuffers: [cd],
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
function sf(e) {
	let t = e.segments?.map((e) => e.type === "text" ? e.text : " ").join("") ?? e.text, n = /* @__PURE__ */ new Map();
	for (let [e, r] of t.matchAll(ie)) r && !n.has(r) && n.set(r, e.replace(/[.:?]+$/, ""));
	return n;
}
function cf(e) {
	return [...sf(e).keys()];
}
function lf(e, t, n, r) {
	let i = String(e ?? "").trim();
	if (!i) return t;
	let a = Number(i);
	if (!/^\d+$/.test(i) || a < 1 || a > n) throw Error(`${r}需填写 1 至 ${n} 的整数`);
	return a;
}
var uf = { setup(e) {
	let { values: t } = e, n = lf(t.depth, 12, 40, "回复链最多显示帖数"), r = lf(t.maxLinks, 3, 10, "每条消息最多处理的链接数"), i = Promise.resolve();
	e.action("test-render", async (t, n) => {
		let r = AbortSignal.any([
			e.signal,
			n,
			AbortSignal.timeout(15e3)
		]), a = i.then(async () => {
			let e = await of({ posts: [{
				id: "1",
				handle: "test",
				name: "渲染自检",
				verified: !1,
				date: "",
				blocks: [{ text: "中文排版 · Pi Bot" }],
				stats: []
			}] }, /* @__PURE__ */ new Map(), r), t = Buffer.from(e.slice(e.indexOf(",") + 1), "base64");
			if (!(t[0] === 255 && t[1] === 216 || t[0] === 137 && t[1] === 80)) throw new O("无效的卡片图片");
			return {
				ok: !0,
				pages: 1,
				bytes: t.length
			};
		});
		return i = a.then(() => {}, () => {}), a;
	}), e.on("bot.message", async (a, o) => {
		let s = [...sf(a)].slice(0, r);
		if (!s.length) return;
		let c = AbortSignal.any([e.signal, o.signal]), l = i.then(async () => {
			for (let [r, i] of s) {
				if (c.aborted) return;
				let o = AbortSignal.any([c, AbortSignal.timeout(9e4)]);
				try {
					let s = await T(r, (n) => ae(e.fetch, t, n, o, n === r ? i : void 0), n, o), c = await of(s, await oe(e.fetch, s, o), o);
					o.throwIfAborted();
					let l = c.startsWith("data:image/png") ? "png" : "jpg", u = k(r).replaceAll("*", "_");
					await a.reply([_.image(c, `x-${u}.${l}`)], { quote: !0 });
				} catch (e) {
					if (c.aborted) return;
					let t = e instanceof O ? e.message : o.aborted ? "处理超时。" : "获取或发送图片失败。";
					await a.reply("X 卡片 · " + t, { quote: !0 });
				}
			}
		});
		i = l.catch(() => {}), await l;
	}), e.dispose(() => i);
} };
export { uf as default, cf as links };
