import { existsSync as e, readFileSync as t } from "node:fs";
import { dirname as n, join as r } from "node:path";
import { fileURLToPath as i } from "node:url";
import { gunzipSync as a } from "node:zlib";
import { spawn as o } from "node:child_process";
import { mkdtemp as s, rm as c } from "node:fs/promises";
import { tmpdir as l } from "node:os";
var u = (e) => e.type === "image" || e.type === "audio" || e.type === "video" || e.type === "file";
function d(e) {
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
function f(e, t, n = !1) {
	if (e !== void 0 || n) {
		if (typeof e != "string" || !e || e.length > t || /[\0-\x1f\x7f]/.test(e)) throw Error("消息段属性无效");
		return e;
	}
}
function p(e, t) {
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
function m(e) {
	if (!e || typeof e != "object" || Array.isArray(e) || Object.keys(e).length > 32) throw Error("消息段属性无效");
	let t = {};
	for (let [n, r] of Object.entries(e)) {
		if (!/^[a-z][\w.-]{0,63}$/i.test(n) || Object.hasOwn(Object.prototype, n) || typeof r != "string" || r.includes("\0")) throw Error("消息段属性无效");
		t[n] = r;
	}
	return t;
}
function h(e) {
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
		let a = f(e.name, 255), o = (e) => {
			let t = m(e);
			if ((n += JSON.stringify(t).length) > 65536) throw Error("扩展消息段数据过大");
			return t;
		};
		if (i === "custom") {
			let t = f(e.kind, 100, !0);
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
			let t = f(e.id, 128, !0);
			if (!t.trim()) throw Error("无效的消息段 ID");
			return i === "at" ? {
				type: i,
				id: t,
				name: a
			} : {
				type: i,
				id: t,
				name: a,
				emoji: f(e.emoji, 32)
			};
		}
		if (!u(e)) throw Error("未知的消息段类型");
		let s = f(e.ref, 2048), c = e.src === void 0 ? void 0 : p(e.src, e.type);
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
var g = {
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
		let t = h(e), n = t.map(d).join("");
		if (!n.trim() || n.length > 16e3) throw Error("消息为空或过长");
		return {
			segments: t,
			text: n
		};
	}
}, _ = (e) => Array.isArray(e) ? e.filter((e) => e && typeof e == "object") : [], v = (e) => typeof e == "string" ? e : "", y = (e) => /^[1-9]\d{0,19}$/.test(v(e)) ? v(e) : void 0, b = (e) => e.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
function x(e) {
	let t = [];
	e.title && t.push({
		style: "title",
		text: v(e.title)
	});
	let n = e.content_state, r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Set();
	function a(e) {
		let t = e?.media_info, n = v(t?.original_img_url || t?.preview_image?.original_img_url);
		if (n) return {
			url: n,
			alt: v(e?.media_metadata?.alt_text?.text)
		};
	}
	let o = a(e.cover_media);
	o && (t.push({ pictures: [o] }), i.add(o.url));
	for (let t of _(e.media_entities)) {
		let e = a(t);
		e && r.set(String(t.media_id ?? t.id), e);
	}
	let s = new Map(_(n?.entityMap).map((e) => [String(e.key), e.value])), c = 0;
	for (let e of _(n?.blocks)) {
		let n = v(e.text), a = [];
		for (let t of _(e.entityRanges).reverse()) {
			let e = s.get(String(t.key))?.data;
			if (e) {
				for (let t of _(e.mediaItems)) {
					let e = r.get(String(t.mediaId));
					e && (a.push(e), i.add(e.url));
				}
				if (e.url) {
					let r = t.offset + t.length;
					n.slice(t.offset, r) !== e.url && (n = n.slice(0, r) + " (" + v(e.url) + ")" + n.slice(r));
				}
				y(e.tweetId) && (n += " https://x.com/i/status/" + e.tweetId), e.markdown && (n += v(e.markdown));
			}
		}
		let o = v(e.type);
		o === "ordered-list-item" ? n = ++c + ". " + n : c = 0, o === "unordered-list-item" && (n = "• " + n), (n.trim() || !a.length) && t.push({
			text: n,
			style: o.startsWith("header") ? "heading" : o === "blockquote" ? "aside" : o === "code-block" ? "code" : void 0
		}), a.length && t.push({ pictures: a });
	}
	if (!n?.blocks?.length) {
		let n = v(e.plain_text || e.preview_text);
		n && t.push({ text: n }), e.plain_text || t.push({
			text: "文章正文未返回，请打开原帖阅读全文",
			style: "aside"
		});
	}
	for (let e of r.values()) i.has(e.url) || t.push({ pictures: [e] });
	return t;
}
function S(e) {
	let t = new Map(_(e?.legacy?.binding_values).map((e) => [e.key, e.value])), n = (e) => v(t.get(e)?.string_value), r = [], i = v(t.get("thumbnail_image_large")?.image_value?.url || t.get("photo_image_full_size_large")?.image_value?.url);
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
function ee(e, t = 0) {
	let n = e?.tweet ?? e, r = n?.legacy, i = n?.core?.user_results?.result, a = y(n?.rest_id ?? r?.id_str);
	if (!n || !r || !a || !i || i.privacy?.protected || i.legacy?.protected || i.__typename === "UserUnavailable") return;
	let o = n.note_tweet?.note_tweet_results?.result, s = n.article?.article_results?.result, c = o?.entity_set ?? r.entities, l = v(o?.text || r.full_text), u = _(r.extended_entities?.media), d = u.length ? u : _(r.entities?.media), f = [];
	for (let e of d) {
		let t = v(e.media_url_https);
		t && (f.push({
			url: t,
			alt: v(e.ext_alt_text),
			label: e.type === "video" ? "视频" : e.type === "animated_gif" ? "GIF" : void 0
		}), e.url && (l = l.replaceAll(v(e.url), "")));
	}
	for (let e of _(c?.urls)) e.url && e.expanded_url && (l = l.replaceAll(v(e.url), () => v(e.expanded_url)));
	let p = [], m = [
		v(n.community_results?.result?.name),
		v(r.place?.full_name),
		n.edit_control?.edit_tweet_ids?.length > 1 ? "已编辑" : "",
		r.possibly_sensitive ? "可能包含敏感内容" : ""
	].filter(Boolean);
	m.length && p.push({
		text: m.join(" · "),
		style: "aside"
	}), l.trim() && p.push({ text: b(l.trimEnd()) }), f.length && p.push({ pictures: f }), s && p.push(...x(s)), p.push(...S(n.card));
	let h = t < 3 ? ee(n.quoted_status_result?.result, t + 1) : void 0;
	r.is_quote_status && !h && p.push({
		text: "引用帖未展开 " + v(r.quoted_status_permalink?.expanded),
		style: "aside"
	});
	let g = v(n.birdwatch_pivot?.subtitle?.text);
	g && p.push({
		style: "aside",
		text: "社区附注 · " + g
	});
	let te = {
		回复: r.reply_count,
		转帖: r.retweet_count,
		引用: r.quote_count,
		喜欢: r.favorite_count,
		收藏: r.bookmark_count,
		浏览: n.views?.count
	}, C = [];
	for (let [e, t] of Object.entries(te)) /^\d+$/.test(String(t)) && C.push([e, String(t)]);
	return {
		id: a,
		parent: y(r.in_reply_to_status_id_str),
		replyingTo: v(r.in_reply_to_screen_name),
		name: v(i.core?.name || i.legacy?.name),
		handle: v(i.core?.screen_name || i.legacy?.screen_name),
		avatar: v(i.avatar?.image_url || i.legacy?.profile_image_url_https),
		verified: !!(i.is_blue_verified || i.verification?.verified || i.legacy?.verified),
		date: v(r.created_at),
		blocks: p,
		quote: h,
		stats: C
	};
}
function te(e) {
	let t = /* @__PURE__ */ new Map(), n = e.data, r = n?.threaded_conversation_with_injections_v2 ?? n?.threaded_conversation_with_injections;
	function i(e, n) {
		if (e?.promotedMetadata) return;
		let r = ee(e?.tweet_results?.result);
		r && (n === "tweet-" + r.id || !t.has(r.id)) && t.set(r.id, r);
	}
	for (let e of _(r?.instructions)) {
		for (let t of [..._(e.entries), e.entry]) {
			let n = t?.content;
			i(n?.itemContent, e.type === "TimelineAddEntries" ? t?.entryId : void 0);
			for (let e of _(n?.items)) i(e.item?.itemContent);
		}
		for (let t of _(e.moduleItems)) i(t.item?.itemContent);
	}
	return t;
}
async function C(e, t, n, r) {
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
var ne = "aUKBHJiWfuwX9tKsR-UKhg";
function re(e, t = ne) {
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
	return n.searchParams.set("variables", JSON.stringify(r) + "&features=" + JSON.stringify({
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
	}) + "&fieldToggles=" + JSON.stringify({
		withArticleRichContentState: !0,
		withArticlePlainText: !1,
		withArticleSummaryText: !1,
		withArticleVoiceOver: !1,
		withGrokAnalyze: !1,
		withDisallowedReplyControls: !1
	})), n.href;
}
// src/x.ts
var w = class extends Error {};
function ie(e) {
	let t = String(e.cookie ?? "").trim().replace(/^cookie:\s*/i, ""), n = String(e.auth ?? "").trim().replace(/^authorization:\s*/i, "").replace(/^bearer\s+/i, ""), r = String(e.xcsrf ?? "").trim().replace(/^x-csrf-token:\s*/i, "") || t.match(/(?:^|;\s*)ct0=([^;\s]+)/)?.[1];
	if (!/(?:^|;\s*)auth_token=[^;\s]+/.test(t) || /[^\x20-\x7e]/.test(t)) throw new w("请检查 X 会话 Cookie，需包含 auth_token。");
	if (!/^[\x21-\x7e]+$/.test(n)) throw new w("请检查 Authorization。");
	if (!r || !/^[\x21-\x7e]+$/.test(r)) throw new w("请填写 X-CSRF-Token 或在 Cookie 中提供 ct0。");
	return {
		cookie: t,
		authorization: "Bearer " + n,
		"x-csrf-token": r,
		"x-twitter-active-user": "yes",
		"x-twitter-auth-type": "OAuth2Session",
		"x-twitter-client-language": "zh-cn"
	};
}
async function ae(e, t) {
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
var oe = /(?<![\w./@%?=&-])(?:https?:\/\/)?(?:(?:www|mobile)\.)?x\.com\/(?:[a-z0-9_]{1,15}\/status(?:es)?|i\/web\/status)\/([1-9]\d{0,19})(?![\w-])(?:\/(?:photo|video)\/\d+)?\/?(?:[?#][a-z0-9_~%&=+.:/?#-]*)?/gi;
async function se(e, t, n, r, i) {
	let a = ie(t), o = await e(re(n, String(t.queryId || "").trim() || void 0), {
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
				let n = t?.matchAll(oe).next().value;
				return !n || n[0] !== t || n[1] !== e ? "https://x.com/i/status/" + e : /^https?:\/\//i.test(t) ? t : "https://" + t;
			}(n, i)
		}
	});
	if (!o.ok) throw await o.body?.cancel(), o.status === 401 || o.status === 403 ? new w("X 会话不可用，请检查 Cookie、Authorization、X-CSRF-Token 或访问权限。") : o.status === 429 ? new w("X 请求过于频繁，请稍后再试。") : o.status === 404 ? new w("X TweetDetail 返回 HTTP 404。请核对帖子链接、查询 ID 和会话。") : new w("X 请求失败，HTTP " + o.status);
	let s = te(JSON.parse((await ae(o, 0xc00000)).toString("utf8")));
	if (!s.has(n)) throw new w("X 未返回可分享的帖子，请检查链接、会话或可见范围。");
	return s;
}
async function ce(e, t, n) {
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
				let l = await ae(i, Math.min(8 * s, c));
				if (l.length > c) continue;
				c -= l.length, a.set(t, `data:${o};base64,${l.toString("base64")}`);
			} catch {
				n.throwIfAborted();
			}
		}
	})), a;
}
// node_modules/@resvg/resvg-wasm/index.mjs
var T, E = Array(128).fill(void 0);
E.push(void 0, null, !0, !1);
var D = E.length;
function O(e) {
	D === E.length && E.push(E.length + 1);
	let t = D;
	return D = E[t], E[t] = e, t;
}
function k(e) {
	return E[e];
}
function A(e) {
	let t = k(e);
	return function(e) {
		e < 132 || (E[e] = D, D = e);
	}(e), t;
}
var j = 0, M = null;
function N() {
	return (M === null || M.byteLength === 0) && (M = new Uint8Array(T.memory.buffer)), M;
}
var P = typeof TextEncoder < "u" ? new TextEncoder("utf-8") : { encode: () => {
	throw Error("TextEncoder not available");
} }, le = typeof P.encodeInto == "function" ? function(e, t) {
	return P.encodeInto(e, t);
} : function(e, t) {
	let n = P.encode(e);
	return t.set(n), {
		read: e.length,
		written: n.length
	};
};
function F(e, t, n) {
	if (n === void 0) {
		let n = P.encode(e), r = t(n.length, 1) >>> 0;
		return N().subarray(r, r + n.length).set(n), j = n.length, r;
	}
	let r = e.length, i = t(r, 1) >>> 0, a = N(), o = 0;
	for (; o < r; o++) {
		let t = e.charCodeAt(o);
		if (t > 127) break;
		a[i + o] = t;
	}
	if (o !== r) {
		o !== 0 && (e = e.slice(o)), i = n(i, r, r = o + e.length * 3, 1) >>> 0;
		let t = N().subarray(i + o, i + r), a = le(e, t);
		o += a.written, i = n(i, r, o, 1) >>> 0;
	}
	return j = o, i;
}
function I(e) {
	return e == null;
}
var L = null;
function R() {
	return (L === null || L.byteLength === 0) && (L = new Int32Array(T.memory.buffer)), L;
}
var ue = typeof TextDecoder < "u" ? new TextDecoder("utf-8", {
	ignoreBOM: !0,
	fatal: !0
}) : { decode: () => {
	throw Error("TextDecoder not available");
} };
typeof TextDecoder < "u" && ue.decode();
function z(e, t) {
	return e >>>= 0, ue.decode(N().subarray(e, e + t));
}
function de(e, t) {
	if (!(e instanceof t)) throw Error(`expected instance of ${t.name}`);
	return e.ptr;
}
var et = typeof FinalizationRegistry > "u" ? {
	register: () => {},
	unregister: () => {}
} : new FinalizationRegistry((e) => T.__wbg_bbox_free(e >>> 0)), B = class e {
	static __wrap(t) {
		t >>>= 0;
		let n = Object.create(e.prototype);
		return n.__wbg_ptr = t, et.register(n, n.__wbg_ptr, n), n;
	}
	__destroy_into_raw() {
		let e = this.__wbg_ptr;
		return this.__wbg_ptr = 0, et.unregister(this), e;
	}
	free() {
		let e = this.__destroy_into_raw();
		T.__wbg_bbox_free(e);
	}
	get x() {
		return T.__wbg_get_bbox_x(this.__wbg_ptr);
	}
	set x(e) {
		T.__wbg_set_bbox_x(this.__wbg_ptr, e);
	}
	get y() {
		return T.__wbg_get_bbox_y(this.__wbg_ptr);
	}
	set y(e) {
		T.__wbg_set_bbox_y(this.__wbg_ptr, e);
	}
	get width() {
		return T.__wbg_get_bbox_width(this.__wbg_ptr);
	}
	set width(e) {
		T.__wbg_set_bbox_width(this.__wbg_ptr, e);
	}
	get height() {
		return T.__wbg_get_bbox_height(this.__wbg_ptr);
	}
	set height(e) {
		T.__wbg_set_bbox_height(this.__wbg_ptr, e);
	}
}, tt = typeof FinalizationRegistry > "u" ? {
	register: () => {},
	unregister: () => {}
} : new FinalizationRegistry((e) => T.__wbg_renderedimage_free(e >>> 0)), nt = class e {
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
		T.__wbg_renderedimage_free(e);
	}
	get width() {
		return T.renderedimage_width(this.__wbg_ptr) >>> 0;
	}
	get height() {
		return T.renderedimage_height(this.__wbg_ptr) >>> 0;
	}
	asPng() {
		try {
			let n = T.__wbindgen_add_to_stack_pointer(-16);
			T.renderedimage_asPng(n, this.__wbg_ptr);
			var e = R()[n / 4 + 0], t = R()[n / 4 + 1];
			if (R()[n / 4 + 2]) throw A(t);
			return A(e);
		} finally {
			T.__wbindgen_add_to_stack_pointer(16);
		}
	}
	get pixels() {
		return A(T.renderedimage_pixels(this.__wbg_ptr));
	}
}, rt = typeof FinalizationRegistry > "u" ? {
	register: () => {},
	unregister: () => {}
} : new FinalizationRegistry((e) => T.__wbg_resvg_free(e >>> 0)), it = class {
	__destroy_into_raw() {
		let e = this.__wbg_ptr;
		return this.__wbg_ptr = 0, rt.unregister(this), e;
	}
	free() {
		let e = this.__destroy_into_raw();
		T.__wbg_resvg_free(e);
	}
	constructor(e, t, n) {
		try {
			let s = T.__wbindgen_add_to_stack_pointer(-16);
			var r = I(t) ? 0 : F(t, T.__wbindgen_malloc, T.__wbindgen_realloc), i = j;
			T.resvg_new(s, O(e), r, i, I(n) ? 0 : O(n));
			var a = R()[s / 4 + 0], o = R()[s / 4 + 1];
			if (R()[s / 4 + 2]) throw A(o);
			return this.__wbg_ptr = a >>> 0, this;
		} finally {
			T.__wbindgen_add_to_stack_pointer(16);
		}
	}
	get width() {
		return T.resvg_width(this.__wbg_ptr);
	}
	get height() {
		return T.resvg_height(this.__wbg_ptr);
	}
	render() {
		try {
			let n = T.__wbindgen_add_to_stack_pointer(-16);
			T.resvg_render(n, this.__wbg_ptr);
			var e = R()[n / 4 + 0], t = R()[n / 4 + 1];
			if (R()[n / 4 + 2]) throw A(t);
			return nt.__wrap(e);
		} finally {
			T.__wbindgen_add_to_stack_pointer(16);
		}
	}
	toString() {
		let e, t;
		try {
			let i = T.__wbindgen_add_to_stack_pointer(-16);
			T.resvg_toString(i, this.__wbg_ptr);
			var n = R()[i / 4 + 0], r = R()[i / 4 + 1];
			return e = n, t = r, z(n, r);
		} finally {
			T.__wbindgen_add_to_stack_pointer(16), T.__wbindgen_free(e, t, 1);
		}
	}
	innerBBox() {
		let e = T.resvg_innerBBox(this.__wbg_ptr);
		return e === 0 ? void 0 : B.__wrap(e);
	}
	getBBox() {
		let e = T.resvg_getBBox(this.__wbg_ptr);
		return e === 0 ? void 0 : B.__wrap(e);
	}
	cropByBBox(e) {
		de(e, B), T.resvg_cropByBBox(this.__wbg_ptr, e.__wbg_ptr);
	}
	imagesToResolve() {
		try {
			let n = T.__wbindgen_add_to_stack_pointer(-16);
			T.resvg_imagesToResolve(n, this.__wbg_ptr);
			var e = R()[n / 4 + 0], t = R()[n / 4 + 1];
			if (R()[n / 4 + 2]) throw A(t);
			return A(e);
		} finally {
			T.__wbindgen_add_to_stack_pointer(16);
		}
	}
	resolveImage(e, t) {
		try {
			let r = T.__wbindgen_add_to_stack_pointer(-16), i = F(e, T.__wbindgen_malloc, T.__wbindgen_realloc), a = j;
			T.resvg_resolveImage(r, this.__wbg_ptr, i, a, O(t));
			var n = R()[r / 4 + 0];
			if (R()[r / 4 + 1]) throw A(n);
		} finally {
			T.__wbindgen_add_to_stack_pointer(16);
		}
	}
};
async function at(e, t) {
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
function ot() {
	let e = {};
	return e.wbg = {}, e.wbg.__wbg_new_28c511d9baebfa89 = function(e, t) {
		return O(Error(z(e, t)));
	}, e.wbg.__wbindgen_memory = function() {
		return O(T.memory);
	}, e.wbg.__wbg_buffer_12d079cc21e14bdb = function(e) {
		return O(k(e).buffer);
	}, e.wbg.__wbg_newwithbyteoffsetandlength_aa4a17c33a06e5cb = function(e, t, n) {
		return O(new Uint8Array(k(e), t >>> 0, n >>> 0));
	}, e.wbg.__wbindgen_object_drop_ref = function(e) {
		A(e);
	}, e.wbg.__wbg_new_63b92bc8671ed464 = function(e) {
		return O(new Uint8Array(k(e)));
	}, e.wbg.__wbg_values_839f3396d5aac002 = function(e) {
		return O(k(e).values());
	}, e.wbg.__wbg_next_196c84450b364254 = function() {
		return function(e, t) {
			try {
				return e.apply(this, t);
			} catch (e) {
				T.__wbindgen_exn_store(O(e));
			}
		}(function(e) {
			return O(k(e).next());
		}, arguments);
	}, e.wbg.__wbg_done_298b57d23c0fc80c = function(e) {
		return k(e).done;
	}, e.wbg.__wbg_value_d93c65011f51a456 = function(e) {
		return O(k(e).value);
	}, e.wbg.__wbg_instanceof_Uint8Array_2b3bbecd033d19f6 = function(e) {
		let t;
		try {
			t = k(e) instanceof Uint8Array;
		} catch {
			t = !1;
		}
		return t;
	}, e.wbg.__wbindgen_string_get = function(e, t) {
		let n = k(t), r = typeof n == "string" ? n : void 0;
		var i = I(r) ? 0 : F(r, T.__wbindgen_malloc, T.__wbindgen_realloc), a = j;
		R()[e / 4 + 1] = a, R()[e / 4 + 0] = i;
	}, e.wbg.__wbg_new_16b304a2cfa7ff4a = function() {
		return O([]);
	}, e.wbg.__wbindgen_string_new = function(e, t) {
		return O(z(e, t));
	}, e.wbg.__wbg_push_a5b05aedc7234f9f = function(e, t) {
		return k(e).push(k(t));
	}, e.wbg.__wbg_length_c20a40f15020d68a = function(e) {
		return k(e).length;
	}, e.wbg.__wbg_set_a47bac70306a19a7 = function(e, t, n) {
		k(e).set(k(t), n >>> 0);
	}, e.wbg.__wbindgen_throw = function(e, t) {
		throw Error(z(e, t));
	}, e;
}
async function st(e) {
	if (T !== void 0) return T;
	e === void 0 && (e = new URL("index_bg.wasm", void 0));
	let t = ot();
	(typeof e == "string" || typeof Request == "function" && e instanceof Request || typeof URL == "function" && e instanceof URL) && (e = fetch(e));
	let { instance: n, module: r } = await at(await e, t);
	return function(e, t) {
		return T = e.exports, st.__wbindgen_wasm_module = t, M = L = null, T;
	}(n, r);
}
var ct = st, V = !1, lt = async (e) => {
	if (V) throw Error("Already initialized. The `initWasm()` function can be used only once.");
	await ct(await e), V = !0;
}, ut = class extends it {
	constructor(e, t) {
		if (!V) throw Error("Wasm has not been initialized. Call `initWasm()` function.");
		let n = t?.font;
		if (n && dt(n)) {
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
function dt(e) {
	return Object.prototype.hasOwnProperty.call(e, "fontBuffers");
}
// node_modules/image-size/dist/esm/types/bmp.js
var en = {
	validate: (e) => e.is(0, "BM"),
	calculate: (e) => ({
		height: Math.abs(e.i32le(22)),
		width: e.u32le(18)
	})
}, tn = 1, nn = 6, rn = 16;
function an(e, t) {
	let n = e.u8(t);
	return n === 0 ? 256 : n;
}
function on(e, t) {
	let n = nn + t * rn;
	return {
		height: an(e, n + 1),
		width: an(e, n)
	};
}
var sn = {
	validate(e) {
		let t = e.u16le(0), n = e.u16le(4);
		return t !== 0 || n === 0 ? !1 : e.u16le(2) === tn;
	},
	calculate(e) {
		let t = e.u16le(4);
		if (nn + t * rn > e.byteLength) throw TypeError("Invalid ICO");
		let n = on(e, 0);
		if (t === 1) return n;
		let r = [];
		for (let n = 0; n < t; n += 1) r.push(on(e, n));
		return {
			width: n.width,
			height: n.height,
			images: r
		};
	}
}, cn = 2, ln = {
	validate(e) {
		let t = e.u16le(0), n = e.u16le(4);
		return t !== 0 || n === 0 ? !1 : e.u16le(2) === cn;
	},
	calculate: (e) => sn.calculate(e)
}, un = {
	validate: (e) => e.u32le(0) === 542327876,
	calculate: (e) => ({
		height: e.u32le(12),
		width: e.u32le(16)
	})
}, dn = {
	validate: (e) => e.is(0, "GIF8") && (e.u8(4) === 55 || e.u8(4) === 57) && e.u8(5) === 97,
	calculate: (e) => ({
		height: e.u16le(8),
		width: e.u16le(6)
	})
}, H = 8, er = 16, U = (e) => e.charCodeAt(0) << 24 | e.charCodeAt(1) << 16 | e.charCodeAt(2) << 8 | e.charCodeAt(3);
function tr(e, t, n) {
	let r = e.byteLength - t;
	if (r < H) return;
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
function W(e, t, n) {
	let r = U(t), i = n;
	for (; i < e.byteLength && !(e.byteLength - i < H);) {
		let n = tr(e, i, r);
		if (!n) break;
		if (n.matches) return {
			name: t,
			offset: n.offset,
			size: n.size
		};
		i += Math.max(n.size, H);
	}
}
// node_modules/image-size/dist/esm/types/heif.js
var nr = new Map(Object.keys({
	avif: "avif",
	avis: "avif",
	mif1: "heif",
	msf1: "heif",
	heic: "heic",
	heix: "heic",
	hevc: "heic",
	hevx: "heic"
}).map((e) => [U(e), e])), rr = (e, t, n, r) => {
	if (t.size < 40) return;
	let i = e.u32be(t.offset + 8), a = e.u32be(t.offset + 12), o = e.u32be(t.offset + 16), s = e.u32be(t.offset + 20);
	if (a === 0 || s === 0) return;
	let c = Math.round(i / a), l = Math.round(o / s);
	if (!(c <= 0 || l <= 0) && !(c > n || l > r)) return {
		width: c,
		height: l
	};
}, ir = (e, t) => {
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
}, G = (e, t) => {
	if (t) for (let n of e) {
		let e = t.get(n);
		if (e !== void 0) return e;
	}
}, ar = (e, t, n, r) => {
	if (!t || !n) return;
	let i = W(e, "ipma", r.offset + r.size);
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
}, or = (e) => {
	let t = /* @__PURE__ */ new Map();
	if (e) for (let n of e.values()) for (let e of n) t.has(e) || t.set(e, n);
	return (e) => t.get(e);
}, sr = (e, t) => {
	e.length > 0 && !e[e.length - 1] && (e[e.length - 1] = t);
}, cr = {
	validate(e) {
		if (!e.is(4, "ftyp")) return !1;
		let t = W(e, "ftyp", 0);
		return t ? nr.has(e.u32be(t.offset + 8)) : !1;
	},
	calculate(e) {
		let t = W(e, "meta", 0), n = t && W(e, "iprp", t.offset + 12), r = n && W(e, "ipco", n.offset + 8);
		if (!r) throw TypeError("Invalid HEIF, no ipco box found");
		let i = nr.get(e.u32be(8)), a = [], o = [], s = [], c = [], l = /* @__PURE__ */ new Map(), u = 1, d = r.offset + 8, f = r.offset + r.size, p, m, h, g, _ = 1;
		for (; d + 8 <= f;) {
			let t = e.u32be(d);
			if (t < 8 || d + t > f) break;
			if (e.is(d + 4, "ispe")) {
				if (t < 20) throw TypeError("Invalid HEIF");
				let n = e.u32be(d + 12), r = e.u32be(d + 16);
				u = ir(p, m);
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
				l.set(_, e), sr(c, e);
			} else if (e.is(d + 4, "irot")) {
				let t = e.u8(d + 8) & 3;
				p = t, (h ||= /* @__PURE__ */ new Map()).set(_, t);
			} else if (e.is(d + 4, "imir")) {
				let t = e.u8(d + 8) & 1;
				m = t, (g ||= /* @__PURE__ */ new Map()).set(_, t);
			}
			_++, d += t;
		}
		let v = ar(e, t, n, r), y = or(v), b = t && W(e, "pitm", t.offset + 12), x = b ? e.u8(b.offset + 8) === 0 ? e.u16be(b.offset + 12) : e.u32be(b.offset + 12) : void 0, S = x === void 0 ? void 0 : v?.get(x);
		for (let t = 0; t < a.length; t++) {
			let n = y(s[t]), r = n ? G(n, l) : c[t], i = o[t];
			a[t] = r ? rr(e, r, i.width, i.height) ?? i : i;
		}
		if (S) {
			let e = G(S, h), t = G(S, g);
			(e !== void 0 || t !== void 0) && (u = ir(e, t));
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
}, lr = 8, ur = 4, dr = 4, ei = new Map(Object.entries({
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
}).map(([e, t]) => [U(e), {
	size: t,
	type: e
}])), ti = {
	validate: (e) => e.is(0, "icns"),
	calculate(e) {
		let t = e.u32be(ur), n = lr, r = [];
		for (; n < t && n < e.byteLength;) {
			let t = n + dr;
			if (t + 4 > e.byteLength) throw TypeError("Invalid ICNS");
			let i = e.u32be(t);
			if (i < 8) throw TypeError("Invalid ICNS");
			let a = ei.get(e.u32be(n));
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
}, ni = {
	validate: (e) => e.u32be(0) === 0xff4fff51,
	calculate: (e) => ({
		height: e.u32be(12),
		width: e.u32be(8)
	})
}, ri = {
	validate(e) {
		if (!e.is(4, "jP  ")) return !1;
		let t = W(e, "ftyp", 0);
		return t ? e.is(t.offset + 8, "jp2 ") : !1;
	},
	calculate(e) {
		let t = W(e, "jp2h", 0), n = t && W(e, "ihdr", t.offset + 8);
		if (n) return {
			height: e.u32be(n.offset + 8),
			width: e.u32be(n.offset + 12)
		};
		throw TypeError("Unsupported JPEG 2000 format");
	}
}, ii = { ORIENTATION: 274 }, K = {
	BYTE: 1,
	ASCII: 2,
	SHORT: 3,
	LONG: 4,
	RATIONAL: 5
}, ai = (e, t = 0, n = Object.values(ii)) => {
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
		(c === K.SHORT || c === K.LONG) && e.getUint32(i + 4, r) === 1 && (s[a] = c === K.SHORT ? e.getUint16(i + 8, r) : e.getUint32(i + 8, r));
	}
	return {
		byteOrder: r ? "little-endian" : "big-endian",
		tags: s
	};
}, oi = (e, t = 0) => ai(e, t)?.tags[ii.ORIENTATION], si = new TextDecoder(), q = class e extends DataView {
	static from(t) {
		return new e(t.buffer, t.byteOffset, t.length);
	}
	bytes() {
		return new Uint8Array(this.buffer, this.byteOffset, this.byteLength);
	}
	utf8(e = 0, t = this.byteLength) {
		let n = Math.max(0, Math.min(e, this.byteLength)), r = Math.max(0, Math.min(t, this.byteLength) - n);
		return si.decode(new DataView(this.buffer, this.byteOffset + n, r));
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
}, ci = "Exif", li = 2, ui = 6, di = 19789, ea = 18761;
function ta(e, t, n) {
	let r = new q(e.buffer, e.byteOffset + t + li, n - li), i = r.u16be(ui);
	if (i === di || i === ea) return oi(r, ui);
}
var na = {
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
				if (e.is(n + 2, ci) && (r = ta(e, n, t)), (i = e.u8(n + t + 1)) === 192 || i === 193 || i === 194) {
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
}, ra = class {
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
function ia(e, t) {
	if (t) return 8 * (1 + e.getBits(5));
	let n = [
		9,
		13,
		18,
		30
	][e.getBits(2)];
	return 1 + e.getBits(n);
}
function aa(e, t, n, r) {
	return t && n === 0 ? 8 * (1 + e.getBits(5)) : n === 0 ? ia(e, !1) : Math.floor(r * [
		1,
		1.2,
		4 / 3,
		1.5,
		16 / 9,
		5 / 4,
		2
	][n - 1]);
}
var oa = {
	validate: (e) => e.u8(0) === 255 && e.u8(1) === 10,
	calculate(e) {
		let t = new ra(e.bytes(), "little-endian"), n = t.getBits(1) === 1, r = ia(t, n);
		return {
			width: aa(t, n, t.getBits(3), r),
			height: r
		};
	}
}, sa = 16;
function ca(e) {
	let t, n = 0, r = 0;
	for (; r < e.byteLength;) {
		let i = W(e, "jxlp", r);
		if (!i) break;
		if (i.size < 12) throw TypeError("Invalid JXL");
		t ??= new Uint8Array(sa);
		let a = Math.min(i.size - 12, t.length - n);
		if (t.set(new Uint8Array(e.buffer, e.byteOffset + i.offset + 12, a), n), (n += a) === sa) break;
		r = i.offset + i.size;
	}
	if (t) return t.subarray(0, n);
}
var la = {
	validate(e) {
		if (!e.is(4, "JXL ")) return !1;
		let t = W(e, "ftyp", 0);
		return t ? e.is(t.offset + 8, "jxl ") : !1;
	},
	calculate(e) {
		let t = function(e) {
			let t = W(e, "jxlc", 0);
			return t ? function(e, t, n) {
				return new Uint8Array(e.buffer.slice(e.byteOffset + t, e.byteOffset + n));
			}(e, t.offset + 8, t.offset + t.size) : ca(e);
		}(e);
		if (t) return oa.calculate(q.from(t));
		throw TypeError("Invalid JXL");
	}
}, ua = {
	WIDTH: 48256,
	HEIGHT: 48257
}, da = 12, eo = {
	validate: (e) => e.u32be(0) === 0x4949bc01,
	calculate(e) {
		let t = e.u32le(4), n = e.u16le(t), r = 0, i = 0;
		for (let a = 0; a < n; a++) {
			let n = t + 2 + a * da, o = e.u16le(n);
			o === ua.WIDTH ? r = e.u32le(n + 8) : o === ua.HEIGHT && (i = e.u32le(n + 8));
		}
		return {
			width: r,
			height: i
		};
	}
}, to = {
	validate: (e) => e.is(1, "KTX 11") || e.is(1, "KTX 20"),
	calculate: (e) => {
		let t = e.u8(5) === 49 ? "ktx" : "ktx2", n = t === "ktx" ? 36 : 20;
		return {
			height: e.u32le(n + 4),
			width: e.u32le(n),
			type: t
		};
	}
}, no = "PNG\r\n\n", ro = "IHDR", io = "eXIf", ao = "CgBI";
function oo(e) {
	let t = 8;
	for (; t + 8 < e.byteLength;) {
		let n = e.u32be(t);
		if (e.is(t + 4, io)) return t + 8;
		if (e.is(t + 4, "IDAT") || e.is(t + 4, "IEND")) return;
		t += 12 + n;
	}
}
var so = {
	validate(e) {
		if (e.is(1, no)) {
			if (!(e.is(12, ao) ? e.is(28, ro) : e.is(12, ro))) throw TypeError("Invalid PNG");
			return !0;
		}
		return !1;
	},
	calculate(e) {
		if (e.is(12, ao)) return {
			height: e.u32be(36),
			width: e.u32be(32)
		};
		let t = oo(e), n = t ? oi(e, t) : void 0;
		return {
			height: e.u32be(20),
			...n ? { orientation: n } : {},
			width: e.u32be(16)
		};
	}
}, co = new Map(Object.entries({
	P1: "pbm/ascii",
	P2: "pgm/ascii",
	P3: "ppm/ascii",
	P4: "pbm",
	P5: "pgm",
	P6: "ppm",
	P7: "pam",
	PF: "pfm"
}).map(([e, t]) => [e.charCodeAt(0) * 256 + e.charCodeAt(1), t])), lo = (e) => e.byteLength < 2 ? -1 : e.u8(0) * 256 + e.u8(1), uo = 16, es = (e) => e === 32 || e === 9 || e === 10 || e === 13, ts = (e) => e === 10 || e === 13, ns = {
	default: (e) => {
		let t = [], n = "", r = !1;
		for (let i = 2; i < e.byteLength && t.length < 2; i++) {
			let a = e.u8(i);
			r ? r = !ts(a) : a === 35 ? r = !0 : es(a) ? n &&= (t.push(n), "") : n += String.fromCharCode(a);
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
			if (!ts(a)) n.length < uo ? n += String.fromCharCode(a) : r = !0;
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
}, rs = {
	validate: (e) => co.has(lo(e)),
	calculate(e) {
		let t = co.get(lo(e));
		return (t && ns[t] || ns.default)(e);
	}
}, is = {
	validate: (e) => e.is(0, "8BPS"),
	calculate: (e) => ({
		height: e.u32be(14),
		width: e.u32be(18)
	})
}, as = /<svg\s([^>"']|"[^"]*"|'[^']*')*>/, J = {
	height: /\sheight=(['"])([^%]+?)\1/,
	root: as,
	viewbox: /\sviewBox=(['"])(.+?)\1/i,
	width: /\swidth=(['"])([^%]+?)\1/
}, Y = 2.54, os = {
	in: 96,
	cm: 96 / Y,
	em: 16,
	ex: 8,
	m: 96 / Y * 100,
	mm: 96 / Y / 10,
	pc: 96 / 72 / 12,
	pt: 96 / 72,
	px: 1
}, ss = RegExp(`^([0-9.]+(?:e\\d+)?)(${Object.keys(os).join("|")})?$`);
function X(e) {
	let t = ss.exec(e);
	if (!t) return;
	let n = Number(t[1]) * (os[t[2]] || 1);
	return Number.isFinite(n) ? Math.round(n) : void 0;
}
function cs(e) {
	let t = e.match(J.width), n = e.match(J.height), r = e.match(J.viewbox);
	return {
		height: n && X(n[2]),
		viewbox: r && function(e) {
			let t = e.trim().split(/[\s,]+/);
			return {
				height: X(t[3]),
				width: X(t[2])
			};
		}(r[2]),
		width: t && X(t[2])
	};
}
var ls = {
	validate: (e) => as.test(e.utf8(0, 1e3)),
	calculate(e) {
		let t = e.utf8().match(J.root);
		if (t) {
			let e = cs(t[0]);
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
}, us = /* @__PURE__ */ new Set([
	1,
	2,
	3,
	9,
	10,
	11
]), ds = /* @__PURE__ */ new Set([1, 9]), ec = /* @__PURE__ */ new Set([
	8,
	15,
	16,
	24,
	32
]), tc = (e) => e <= 1, nc = (e) => us.has(e), rc = (e) => ds.has(e), ic = (e, t) => t === (e === 1), ac = (e) => e.u16le(3) !== 0 || e.u16le(5) !== 0 || e.u8(7) !== 0, oc = (e) => ec.has(e), sc = {
	validate(e) {
		let t = e.u8(1);
		if (!tc(t)) return !1;
		let n = e.u8(2);
		if (!nc(n)) return !1;
		let r = rc(n);
		return !ic(t, r) || !r && ac(e) ? !1 : oc(e.u8(16));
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
function cc(e, t, n, r) {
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
function lc(e, t, { isBigEndian: n, isBigTiff: r }) {
	let i = {}, a = r ? Z.ENTRY_SIZE.BIG : Z.ENTRY_SIZE.STANDARD, o = r ? 12 : 8, s = !n;
	for (let n = t; n + a < e.byteLength; n += a) {
		let t = e.getUint16(n, s), a = e.getUint16(n + 2, s), c = r ? Number(e.getBigUint64(n + 4, s)) : e.getUint32(n + 4, s);
		if (t === 0) break;
		c === 1 && (a === Z.TYPE.SHORT || a === Z.TYPE.LONG || r && a === Z.TYPE.LONG8) && (i[t] = cc(e, a, n + o, s));
	}
	return i;
}
var uc = /* @__PURE__ */ new Set([
	0x49492a00,
	0x4d4d002a,
	0x49492b00,
	0x4d4d002b
]);
function dc(e) {
	return {
		height: 1 + ((e.u8(24) & 15) << 10 | e.u8(23) << 2 | (e.u8(22) & 192) >> 6),
		width: 1 + ((e.u8(22) & 63) << 8 | e.u8(21))
	};
}
// node_modules/image-size/dist/esm/types/index.js
var el = /* @__PURE__ */ new Map([
	["bmp", en],
	["cur", ln],
	["dds", un],
	["gif", dn],
	["heif", cr],
	["icns", ti],
	["ico", sn],
	["j2c", ni],
	["jp2", ri],
	["jpg", na],
	["jxl", la],
	["jxl-stream", oa],
	["jxr", eo],
	["ktx", to],
	["png", so],
	["pnm", rs],
	["psd", is],
	["svg", ls],
	["tga", sc],
	["tiff", {
		validate: (e) => uc.has(e.u32be(0)),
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
			let r = n.isBigTiff ? Z.COUNT_SIZE.BIG : Z.COUNT_SIZE.STANDARD, i = !n.isBigEndian, a = lc(e, (n.isBigTiff ? Number(e.getBigUint64(8, i)) : e.getUint32(4, i)) + r, n), o = {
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
			if (e.is(12, "VP8L") && t) return dc(e);
			throw TypeError("Invalid WebP");
		}
	}]
]), tl = Array.from(el.keys()), nl = /* @__PURE__ */ new Map([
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
function rl(e) {
	let t = e.byteLength > 0 ? e.u8(0) : -1, n = nl.get(t), r = (t) => {
		try {
			return !!el.get(t)?.validate(e);
		} catch (e) {
			if (e instanceof RangeError) return !1;
			throw e;
		}
	};
	return n?.find(r) || tl.find(r);
}
// node_modules/image-size/dist/esm/lookup.js
var il = { disabledTypes: [] };
function al(e) {
	let t = q.from(e), n = rl(t);
	if (n !== void 0) {
		if (il.disabledTypes.indexOf(n) > -1) throw TypeError(`disabled file type: ${n}`);
		let e;
		try {
			e = el.get(n)?.calculate(t);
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
// src/card.ts
var ol = "\n*{box-sizing:border-box}\nbody{margin:0;width:720px;padding:24px;background:#e8eff5;color:#122133;font:21px/1.55 \"Noto Sans CJK SC\",\"Microsoft YaHei\",Arial,sans-serif;overflow-wrap:anywhere}\nmain{background:white;border-radius:22px;overflow:hidden;box-shadow:0 4px 16px #1a40620e}\nheader, .author, .metrics, .who, .gallery, .source{display:flex;align-items:center}\nheader{gap:13px;font-size:17px;font-weight:600;padding:19px 28px 17px;border-bottom:1px solid #e7edf2}\nheader svg{width:24px;height:24px}\n#page{margin-left:auto;font-size:15px;font-weight:500;color:#597087;font-variant-numeric:tabular-nums}\n#window{overflow:hidden}\n#flow{padding:0 28px}\narticle{padding:24px 0}\narticle + article{border-top:1px solid #dbe4ee}\n.author{gap:14px;margin-bottom:17px}\n.avatar{background:#e8f3fc;color:#1478b7;flex:none;width:54px;height:54px;display:grid;place-items:center;border-radius:50%;overflow:hidden;font-size:24px;font-weight:bold}\n.avatar img{width:100%;height:100%;object-fit:cover}\n.who{font-weight:700;gap:6px;line-height:1.35}\n.who svg{width:19px;height:19px;flex:none}\nsmall,.meta,.source,.reply,figcaption{color:#597087;font-size:16px;line-height:1.55}\n.tag{margin-left:auto;flex:none;color:#0775ba;background:#edf7ff;padding:4px 11px;border-radius:20px;font-size:15px;font-weight:600}\n.reply{color:#087dbe;margin:-4px 0 10px}\np{margin:0;white-space:pre-wrap;min-height:1.55em;line-height:1.6}\np+p{margin-top:10px}\n.title,.heading{font-size:29px;font-weight:700;margin:16px 0 10px;line-height:1.45}\n.heading{font-size:24px}\n.aside,.code{color:#344e68;background:#f3f7fb;border-radius:12px;font-size:18px;padding:12px 16px;margin:14px 0}\n.code{font-family:monospace}\n.gallery{gap:9px;margin:12px 0;align-items:stretch}\nfigure{margin:0;flex:1;min-width:0;position:relative;border-radius:14px;border:1px solid #e6ecf2;overflow:hidden;background:#f6f8fa;display:grid;place-items:center}\nfigure img{width:100%;height:auto;max-height:1160px;object-fit:contain;display:block}\nfigure span{position:absolute;bottom:10px;left:10px;color:white;background:#102334ce;border-radius:7px;padding:3px 9px;font-size:15px}\nfigcaption{margin:8px 0}\nblockquote{margin:16px 0 0;padding:0 18px;border:1px solid #dbe4ee;border-radius:16px;font-size:19px}\nblockquote article{padding:16px 0}\nblockquote .avatar{width:40px;height:40px}\n.metrics{flex-wrap:wrap;gap:5px 16px;font-size:15px;color:#52667a;margin-top:16px;padding-top:12px;border-top:1px solid #edf1f5}\n.metrics span{white-space:nowrap}\n.metrics b{color:#142a40;font-size:16px;font-weight:600;margin-right:4px}\n.source{margin-top:9px;color:#137bb9;font-size:15px}\n.missing{padding:16px 0 0;font-size:16px;color:#60758a}\n", Q = (e) => e.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"), sl = "<svg viewBox=\"0 0 20 20\"><circle cx=\"10\" cy=\"10\" r=\"10\" fill=\"#168cd8\"/><path d=\"m5 10 3.5 3.5L15 6.5\" stroke=\"white\" stroke-width=\"2.2\" fill=\"none\"/></svg>", cl = "<svg viewBox=\"0 0 24 24\"><path d=\"M2 2h6l14 20h-6zM2 22l8.3-9.6M13.7 10 21 2\" fill=\"none\" stroke=\"#121c28\" stroke-width=\"2\"/></svg>";
function ll(e, t) {
	function n(e) {
		if ("text" in e) return `<p dir="auto" class="${e.style ?? ""}">${Q(e.text)}</p>`;
		let n = "";
		for (let r = 0; r < e.pictures.length; r += 2) {
			let i = e.pictures.slice(r, r + 2);
			n += "<div class=\"gallery atomic\">";
			for (let e of i) {
				let r = t.get(e.url);
				r && (n += `<figure><img src="${r}">${e.label ? `<span>${Q(e.label)} · 预览</span>` : ""}</figure>`);
			}
			n += "</div>", i.forEach((e, i) => {
				let a = [t.has(e.url) ? "" : "未能加载 " + e.url, e.alt].filter(Boolean).join("\n");
				a && (n += `<figcaption><p dir="auto">${r + i + 1} · ${Q(a)}</p></figcaption>`);
			});
		}
		return n;
	}
	function r(e, i) {
		let a = t.get(e.avatar ?? ""), o = e.name || e.handle || "X", s = Date.parse(e.date), c = Number.isFinite(s) ? new Date(s).toISOString().slice(0, 19).replace("T", " ") + " UTC" : Q(e.date);
		return `<article>
      <div class="author atomic">
        <div class="avatar">${a ? `<img src="${a}">` : Q(Array.from(o)[0])}</div>
        <div><div class="who">${Q(o)}${e.verified ? sl : ""}</div>
        <div class="meta">@${Q(e.handle)} · ${c}</div></div>
        ${i ? `<div class="tag">${i}</div>` : ""}
      </div>
      ${e.replyingTo ? `<div class="reply atomic">回复 @${Q(e.replyingTo)}</div>` : ""}
      ${e.blocks.map(n).join("")}
      ${e.quote ? `<blockquote>${r(e.quote, "引用")}</blockquote>` : ""}
      <div class="atomic">
        ${e.stats.length ? `<div class="metrics">${e.stats.map(([e, t]) => `<span><b>${Q(t)}</b>${Q(e)}</span>`).join("")}</div>` : ""}
        <div class="source">x.com/${Q(e.handle || "i")}/status/${e.id}</div>
      </div>
    </article>`;
	}
	let i = e.posts.length;
	return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
  <style>${ol}</style></head><body><main>
  <header>${cl}${i > 1 ? "回复链 · " + i + " 帖" : "帖子详情"}<div id="page"></div></header>
  <div id="window"><div id="flow">
  ${e.missing ? `<div class="missing atomic">更早的上文未展开 · x.com/i/status/${e.missing}</div>` : ""}
  ${e.posts.map((e, t) => r(e, i === 1 ? "" : t === i - 1 ? "分享帖" : String(t + 1))).join("")}
  </div></div></main></body></html>`;
}
var ul = "(async () => {\n  await document.fonts.ready\n  await Promise.all(Array.from(document.images, img => img.decode().catch(() => {\n    img.replaceWith(document.createTextNode(\"图片解码失败\"))\n  })))\n  const flow=document.querySelector(\"#flow\")\n  const base=flow.getBoundingClientRect().top\n  const breaks=[]\n  let bottom=0\n  for(const el of flow.querySelectorAll(\".atomic,p\")) {\n    const range=document.createRange()\n    range.selectNodeContents(el)\n    const lines=el.matches(\"p\") && el.textContent ? range.getClientRects() : [el.getBoundingClientRect()]\n    for (const rect of lines) {\n      const top=rect.top-base\n      if(top>bottom) breaks.push(Math.round((top+bottom)/2))\n      bottom=Math.max(bottom,rect.bottom-base)\n    }\n  }\n  const cuts=[0]\n  let start=0\n  while(flow.offsetHeight-start>1680) {\n    const end=breaks.findLast(y=>y<=start+1680)\n    if(!end || end<=start) throw Error(\"page overflow\")\n    cuts.push(end)\n    start=end\n  }\n  cuts.push(flow.offsetHeight)\n  window.showPage=i=>{\n    const box=document.querySelector(\"#window\")\n    box.style.height=(cuts[i+1]-cuts[i])+\"px\"\n    box.style.marginTop=i?\"18px\":\"0\"\n    box.style.marginBottom=i<cuts.length-2?\"18px\":\"0\"\n    flow.style.transform=\"translateY(-\"+cuts[i]+\"px)\"\n    document.querySelector(\"#page\").textContent=(i+1)+\" / \"+(cuts.length-1)\n    return document.body.offsetHeight\n  }\n  return cuts.length-1\n})()";
// src/browser.ts
async function* dl(e, t) {
	t.throwIfAborted();
	let n = await s(r(l(), "social-link-img-"));
	try {
		yield* eu(e, n, t);
	} finally {
		await c(n, {
			force: !0,
			recursive: !0,
			maxRetries: 3
		});
	}
}
async function* eu(t, n, r) {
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
	}), c, l = new Promise((e) => s.once("close", () => e())), u = () => {}, d = () => u(new w("无法渲染卡片，请检查 Chromium 和字体安装。")), f = () => {
		u(r.reason), s.kill();
	};
	s.on("error", (e) => {
		e.code === "ENOENT" ? u(new w("未找到 Chromium。")) : d();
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
			if (r.throwIfAborted(), n.readyState !== WebSocket.OPEN) throw new w("浏览器已关闭。");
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
			height: 1900,
			deviceScaleFactor: 1.5,
			mobile: !1
		});
		let { frameTree: f } = await o("Page.getFrameTree");
		await o("Page.setDocumentContent", {
			frameId: f.frame.id,
			html: t
		});
		async function p(e) {
			let { result: t, exceptionDetails: n } = await o("Runtime.evaluate", {
				expression: e,
				returnByValue: !0,
				awaitPromise: !0
			});
			if (n || !Number.isSafeInteger(t.value)) throw new w("卡片排版失败。");
			return t.value;
		}
		let m = await p(ul);
		for (let e = 0; e < m; e++) {
			let { data: t } = await o("Page.captureScreenshot", {
				format: "jpeg",
				quality: 93,
				clip: {
					x: 0,
					y: 0,
					width: 720,
					height: await p(`window.showPage(${e})`),
					scale: 1
				}
			});
			yield "data:image/jpeg;base64," + t;
		}
	} finally {
		r.removeEventListener("abort", f), c?.close(), s.exitCode === null && s.kill();
		let e = setTimeout(() => s.kill("SIGKILL"), 1500);
		await l, clearTimeout(e);
	}
}
// src/render.ts
var tu, nu;
function ru(o) {
	let s = n(i(import.meta.url)), c = e(r(s, "assets")) ? s : r(s, "..");
	return new Uint8Array(a(t(r(c, "assets", o))));
}
var iu = [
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
], au = (e) => e.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
function ou(e, t, n) {
	let r = [];
	for (let i of e.replaceAll("	", "    ").split(/\r?\n/)) {
		let e = "", a = 0;
		for (let o of i) {
			let i = iu[o.codePointAt(0) - 32] ?? 100;
			(a + i) * n > t * 97 && (r.push(e), e = "", a = 0), e += o, a += i;
		}
		r.push(e);
	}
	return r;
}
function $(e, t, n, r, i) {
	return `<text x="${e}" y="${t}" font-size="${r}" fill="${i}" xml:space="preserve">${au(n)}</text>`;
}
function su(e, t, n, r, i) {
	return `<image x="${t}" y="${n}" width="${r}" height="${i}" preserveAspectRatio="xMidYMid meet" xlink:href="${e}"/>`;
}
function cu(e, t) {
	let n = [], r = 108, i = "", a = 52, o = "#112235", s = "#52677e", c = "#0878b7";
	function l() {
		n.push({
			body: i,
			height: r + 44
		}), r = 108, i = "";
	}
	function u(e) {
		r + e > 1730 && i && l();
	}
	function d(e, t = 22, n = o) {
		let s = Math.round(t * 1.55);
		for (let o of ou(e, 668 - a, t)) u(s), i += $(a, r + t, o, t, n), r += s;
		r += 9;
	}
	function f(e) {
		let n = t.get(e.url), o = !1;
		if (n && /^data:image\/(jpeg|png|gif);base64,/.test(n)) try {
			let e = al(Buffer.from(n.slice(n.indexOf(",") + 1), "base64")), t = 668 - a;
			if (e.height * e.width <= 2e7) {
				let s = Math.min(1160, Math.max(1, Math.round(t * e.height / e.width)));
				u(s), i += su(n, a, r, t, s), r += s + 10, o = !0;
			}
		} catch {}
		let c = [
			e.label ? e.label + " · 预览" : "",
			o ? "" : "未能加载 " + e.url,
			e.alt
		].filter(Boolean);
		c.length && d(c.join(" · "), 17, s);
	}
	function p(e, n, l = 0) {
		a = 52 + l * 22, u(140);
		let m = t.get(e.avatar ?? ""), h = a;
		i += m ? su(m, h, r, 52, 52) : `<circle cx="${h + 26}" cy="${r + 26}" r="26" fill="#eaf5fd"/>` + $(h + 15, r + 34, Array.from(e.name || e.handle || "X")[0], 22, c), a += 66, d([
			n,
			e.name,
			e.verified ? "✓" : ""
		].filter(Boolean).join("  "), 22, o);
		let g = Date.parse(e.date), _ = Number.isFinite(g) ? new Date(g).toISOString().slice(0, 19).replace("T", " ") + " UTC" : e.date;
		d("@" + e.handle + "  ·  " + _, 16, s), a = h, e.replyingTo && d("回复 @" + e.replyingTo, 17, c);
		for (let t of e.blocks) "pictures" in t ? t.pictures.forEach(f) : d(t.text, t.style === "heading" || t.style === "title" ? 27 : t.style === "aside" ? 18 : 22, t.style === "aside" ? s : o);
		e.quote && p(e.quote, "引用", l + 1), a = h, u(73), e.stats.length && d(e.stats.map(([e, t]) => t + " " + e).join("    "), 16, s), d(`x.com/${e.handle || "i"}/status/${e.id}`, 16, c), i += `<path d="M${h} ${r}H668" stroke="#dce7ef"/>`, r += 22;
	}
	return e.missing && d("更早的上文未展开 · x.com/i/status/" + e.missing, 17, s), e.posts.forEach((t, n) => p(t, e.posts.length === 1 ? "" : n === e.posts.length - 1 ? "分享帖" : String(n + 1))), i && l(), n.map(({ body: t, height: r }, i) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="720" height="${r}" font-family="Noto Sans SC">
    <rect width="720" height="${r}" fill="#e8eff5"/>
    <rect x="24" y="24" width="672" height="${r - 48}" rx="22" fill="white"/>
    <path d="M52 47h6l14 20h-6zM52 67l8-10M64 56l8-9" fill="none" stroke="#122133" stroke-width="2"/>
    ${$(86, 64, e.posts.length > 1 ? "回复链 · " + e.posts.length + " 帖" : "帖子详情", 18, o)}
    ${$(590, 64, i + 1 + " / " + n.length, 16, s)}
    <path d="M24 86H696" stroke="#dce7ef"/>${t}</svg>`);
}
async function* lu(t, n, r) {
	if (r.throwIfAborted(), process.env.SOCIAL_LINK_CHROMIUM || [
		"/usr/bin/chromium",
		"/usr/bin/chromium-browser",
		"/usr/bin/google-chrome",
		"/usr/bin/chrome-headless-shell"
	].some((t) => e(t))) {
		let e = !1;
		try {
			for await (let i of dl(ll(t, n), r)) e = !0, yield i;
			return;
		} catch (t) {
			if (e || r.aborted) throw t;
		}
	}
	await (tu ??= lt(ru("resvg.wasm.gz"))), nu ??= ru("NotoSansSC.ttf.gz");
	for (let e of cu(t, n)) {
		r.throwIfAborted();
		let t = new ut(e, {
			font: {
				fontBuffers: [nu],
				defaultFontFamily: "Noto Sans SC"
			},
			fitTo: {
				mode: "width",
				value: 900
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
		yield "data:image/png;base64," + Buffer.from(n).toString("base64");
	}
}
// src/index.ts
function uu(e) {
	let t = e.segments?.map((e) => e.type === "text" ? e.text : " ").join("") ?? e.text, n = /* @__PURE__ */ new Map();
	for (let [e, r] of t.matchAll(oe)) r && !n.has(r) && n.set(r, e.replace(/[.:?]+$/, ""));
	return n;
}
function du(e) {
	return [...uu(e).keys()];
}
function ed(e, t, n, r) {
	let i = String(e ?? "").trim();
	if (!i) return t;
	let a = Number(i);
	if (!/^\d+$/.test(i) || a < 1 || a > n) throw Error(`${r}需填写 1 至 ${n} 的整数`);
	return a;
}
var td = { setup(e) {
	let { values: t } = e, n = ed(t.depth, 12, 40, "回复链最多显示帖数"), r = ed(t.maxLinks, 3, 10, "每条消息最多处理的链接数"), i = Promise.resolve();
	e.action("test-render", async (t, n) => {
		let r = AbortSignal.any([
			e.signal,
			n,
			AbortSignal.timeout(15e3)
		]), a = i.then(async () => {
			let e = lu({ posts: [{
				id: "1",
				handle: "test",
				name: "渲染自检",
				verified: !1,
				date: "",
				blocks: [{ text: "中文排版 · Pi Bot" }],
				stats: []
			}] }, /* @__PURE__ */ new Map(), r), t = 0, n = 0;
			for await (let r of e) {
				let e = Buffer.from(r.slice(r.indexOf(",") + 1), "base64");
				if (!(e[0] === 255 && e[1] === 216 || e[0] === 137 && e[1] === 80)) throw new w("无效的卡片图片");
				t++, n += e.length;
			}
			return {
				ok: t === 1 && n > 0,
				pages: t,
				bytes: n
			};
		});
		return i = a.then(() => {}, () => {}), a;
	}), e.on("bot.message", async (a, o) => {
		let s = [...uu(a)].slice(0, r);
		if (!s.length) return;
		let c = AbortSignal.any([e.signal, o.signal]), l = i.then(async () => {
			for (let [r, i] of s) {
				if (c.aborted) return;
				let o = AbortSignal.any([c, AbortSignal.timeout(9e4)]);
				try {
					let s = await C(r, (n) => se(e.fetch, t, n, o, n === r ? i : void 0), n, o), c = await ce(e.fetch, s, o), l = 0;
					for await (let e of lu(s, c, o)) {
						o.throwIfAborted();
						let t = e.startsWith("data:image/png") ? "png" : "jpg";
						await a.reply([g.image(e, `x-${r}-${++l}.${t}`)], { quote: !0 });
					}
				} catch (e) {
					if (c.aborted) return;
					let t = e instanceof w ? e.message : o.aborted ? "处理超时。" : "获取或发送图片失败。";
					await a.reply("X 卡片 · " + t, { quote: !0 });
				}
			}
		});
		i = l.catch(() => {}), await l;
	}), e.dispose(() => i);
} };
export { td as default, du as links };
