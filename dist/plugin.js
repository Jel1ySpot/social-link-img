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
	let b = [], x = [
		u(n.community_results?.result?.name),
		u(r.place?.full_name),
		n.edit_control?.edit_tweet_ids?.length > 1 ? "已编辑" : "",
		r.possibly_sensitive ? "可能包含敏感内容" : ""
	].filter(Boolean);
	x.length && b.push({
		text: x.join(" · "),
		style: "aside"
	}), g.trim() && b.push({ text: f(g.trimEnd()) }), y.length && b.push({ pictures: y }), s && b.push(...p(s)), b.push(...m(n.card));
	let S = t < 3 ? h(n.quoted_status_result?.result, t + 1) : void 0;
	if (r.is_quote_status && !S) {
		let e = d(r.quoted_status_id_str), t = u(r.quoted_status_permalink?.expanded) || (e ? "https://x.com/i/status/" + e : "");
		t && !g.includes(t) && b.push({
			text: t,
			style: "aside"
		});
	}
	let C = u(n.birdwatch_pivot?.subtitle?.text);
	C && b.push({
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
		parent: d(r.in_reply_to_status_id_str),
		replyingTo: u(r.in_reply_to_screen_name),
		name: u(i.core?.name || i.legacy?.name),
		handle: u(i.core?.screen_name || i.legacy?.screen_name),
		avatar: u(i.avatar?.image_url || i.legacy?.profile_image_url_https),
		verified: !!(i.is_blue_verified || i.verification?.verified || i.legacy?.verified),
		date: u(r.created_at),
		blocks: b,
		quote: S,
		stats: T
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
// src/query.ts
var v = "aUKBHJiWfuwX9tKsR-UKhg";
function y(e, t = v) {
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
var b = class extends Error {};
function x(e) {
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
async function S(e, t) {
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
var C = /(?<![\w./@%?=&-])(?:https?:\/\/)?(?:(?:www|mobile)\.)?x\.com\/(?:[a-z0-9_]{1,15}\/status(?:es)?|i\/web\/status)\/([1-9]\d{0,19})(?![\w-])(?:\/(?:photo|video)\/\d+)?\/?(?:[?#][a-z0-9_~%&=+.:/?#-]*)?/gi;
async function w(e, t, n, r, i) {
	let a = x(t), o = await e(y(n, String(t.queryId || "").trim() || void 0), {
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
				let n = t?.matchAll(C).next().value;
				return !n || n[0] !== t || n[1] !== e ? "https://x.com/i/status/" + e : /^https?:\/\//i.test(t) ? t : "https://" + t;
			}(n, i)
		}
	});
	if (!o.ok) throw await o.body?.cancel(), o.status === 401 || o.status === 403 ? new b("X 会话不可用，请检查 Cookie、Authorization、X-CSRF-Token 或访问权限。") : o.status === 429 ? new b("X 请求过于频繁，请稍后再试。") : o.status === 404 ? new b("X TweetDetail 返回 HTTP 404。请核对帖子链接、查询 ID 和会话。") : new b("X 请求失败，HTTP " + o.status);
	let s = g(JSON.parse((await S(o, 0xc00000)).toString("utf8")));
	if (!s.has(n)) throw new b("X 未返回可分享的帖子，请检查链接、会话或可见范围。");
	return s;
}
function T(e) {
	if (e.pathname.startsWith("/profile_images/")) {
		let t = e.href;
		return e.pathname = e.pathname.replace(/_(normal|mini|bigger|48x48|73x73|96x96|200x200)(?=\.[a-z0-9]+$|$)/i, "_400x400"), e.href === t ? [t] : [e.href, t];
	}
	return (e.pathname.startsWith("/media/") || e.pathname.startsWith("/article_images/")) && (e.pathname = e.pathname.replace(/:(?:orig|large|medium|small|thumb)$/i, ""), e.searchParams.set("name", "large")), [e.href];
}
function E(e) {
	let t = /* @__PURE__ */ new Set();
	function n(e) {
		for (let n of e.blocks) if ("pictures" in n) for (let e of n.pictures) t.add(e.url);
		e.quote && n(e.quote), e.avatar && t.add(e.avatar);
	}
	return e.posts.forEach(n), t;
}
async function ee(e, t, n) {
	let r = E(t), i = /* @__PURE__ */ new Map(), a = r.values(), o = 1048576, s = 32 * o;
	if (await Promise.all(Array.from({ length: 4 }, async function() {
		for (let t of a) {
			if (n.throwIfAborted(), s <= 0) break;
			if (!URL.canParse(t)) continue;
			let r = new URL(t);
			if (!(r.origin !== "https://pbs.twimg.com" || r.username || r.password)) for (let a of T(r)) try {
				let r = await e(a, {
					redirect: "error",
					signal: AbortSignal.any([n, AbortSignal.timeout(12e3)])
				}), c = r.headers.get("content-type")?.split(";")[0]?.toLowerCase();
				if (!r.ok || !c || !/^image\/(jpeg|png|gif)$/.test(c)) {
					await r.body?.cancel();
					continue;
				}
				let l = await S(r, Math.min(8 * o, s));
				if (!l.length || l.length > s) continue;
				s -= l.length, i.set(t, `data:${c};base64,${l.toString("base64")}`);
				break;
			} catch {
				n.throwIfAborted();
			}
		}
	})), n.throwIfAborted(), i.size !== r.size) throw new b("图片加载失败，未生成卡片。");
	return i;
}
// src/assets.ts
var D = typeof window > "u" ? {
	fs: await import("node:fs"),
	path: await import("node:path"),
	url: await import("node:url"),
	crypto: await import("node:crypto"),
	zlib: await import("node:zlib")
} : void 0;
function O(e) {
	let { fs: t, path: n, url: r } = D, i = n.dirname(r.fileURLToPath(import.meta.url)), a = t.existsSync(n.join(i, "assets")) ? i : n.join(i, "..");
	return t.readFileSync(n.join(a, "assets", e));
}
function k(e) {
	return new Uint8Array(D.zlib.gunzipSync(O(e)));
}
// src/style.ts
var A = {
	canvas: "#000000",
	panel: "#111113",
	inset: "#1a1a1d",
	border: "#343437",
	text: "#f4f4f5",
	muted: "#a4a4aa",
	like: "#ff494f"
}, j = [
	"回复",
	"转帖",
	"喜欢",
	"收藏"
];
function te(e) {
	let t = new Map(e.stats), n = j.flatMap((e) => {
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
// src/photon.ts
function M() {
	let e = O("sprites.bin"), t = e.readUInt32LE(0) + 4;
	return {
		file: e,
		base: t,
		index: JSON.parse(e.toString("utf8", 4, t))
	};
}
var N;
function P(e) {
	return Object.hasOwn((N ??= M()).index, e);
}
var F, I = (e) => parseInt(e.slice(1), 16), L = () => new b("图片无效、格式不支持或尺寸过大，未生成卡片。");
function R() {
	F ??= new WebAssembly.Module(k("photon.wasm.gz"));
	let e = new WebAssembly.Instance(F, {}).exports, t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map();
	function r(t) {
		let n = e.buffer(t.length);
		new Uint8Array(e.memory.buffer, n, t.length).set(t);
	}
	function i(t) {
		let i = n.get(t);
		if (i !== void 0) return i;
		let { file: a, base: o, index: s } = N ??= M(), [c, l, u] = s[t];
		r(D.zlib.inflateRawSync(a.subarray(o + l, o + l + u)));
		let d = e.add_sprite(c);
		return n.set(t, d), d;
	}
	return {
		photo: function(n) {
			if (!n || !/^data:image\/(jpeg|png|gif);base64,/.test(n)) throw L();
			let i = t.get(n), a;
			if (i) return i;
			r(Buffer.from(n.slice(n.indexOf(",") + 1), "base64"));
			try {
				a = e.add_photo();
			} catch {
				throw L();
			}
			if (a === -2) throw new b("图片解码总量超过 6400 万像素，未生成卡片。");
			if (a < 0) throw L();
			let o = {
				data: n,
				id: a,
				width: e.source_width(a),
				height: e.source_height(a)
			};
			return t.set(n, o), o;
		},
		sample: function(t, n, r) {
			let i = e.edges(t.id, n, r);
			return new Uint8Array(e.memory.buffer, i, n * r * 8).slice();
		},
		fonts: function(t) {
			for (let n of t) if (r(n), !e.add_font()) throw new b("卡片字体加载失败。");
		},
		encode: function(t, n, a, o) {
			let s = n / 720, c = (e) => Math.round(e * s);
			e.begin(n, Math.max(1, c(a)));
			for (let n of t) {
				o.throwIfAborted();
				let t = c(n.x), a = c(n.y);
				if (n.kind === "text") {
					r(Buffer.from(n.text)), e.label(n.x * s, n.y * s, n.size * s, I(n.color), +n.bold, +n.center);
					continue;
				}
				if (n.kind === "sprite") {
					let r = Math.max(1, c(n.size));
					e.tile(i(n.key), t, a, r, r, t, a, t + r, a + r, 0, 3);
					continue;
				}
				let l = c(n.x + n.w), u = c(n.y + n.h), d = Math.min(c(n.radius), Math.floor((l - t) / 2), Math.floor((u - a) / 2)), f = n.kind === "rect" ? c(n.stroke ?? 0) : n.mode === "avatar" ? 0 : 1;
				f && e.rect(t, a, l, u, d, I(A.border));
				let p = [
					t + f,
					a + f,
					l - f,
					u - f,
					Math.max(0, d - f)
				];
				if (n.kind === "rect") {
					e.rect(...p, I(n.fill));
					continue;
				}
				f && n.images.some(({ image: e }) => !e.data.startsWith("data:image/jpeg;")) && e.rect(...p, I(n.background));
				let m = n.mode === "rotate", h = m ? n.y : n.x;
				for (let r of n.images) {
					let i = c(h);
					h += r.width;
					let o = c(h) - i, s = m ? l - t : o, d = m ? o : u - a;
					s < 1 || d < 1 || e.tile(r.image.id, m ? t : i, m ? i : a, s, d, ...p, m ? 2 : +(n.mode === "avatar"));
				}
			}
			let l = e.png();
			return "data:image/png;base64," + Buffer.from(e.memory.buffer, e.output(), l).toString("base64");
		}
	};
}
// node_modules/@twemoji/parser/dist/lib/regex.js
var ne = /* @__PURE__ */ e(((e) => {
	Object.defineProperty(e, "__esModule", { value: !0 }), e.default = /(?:\ud83d\udc68\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffc-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffb\udffd-\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffb-\udffd\udfff]|\ud83e\uddd1\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffb-\udffe]|\ud83d\udc68\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffb\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffc-\udfff]|\ud83d\udc68\ud83c\udffb\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffc-\udfff]|\ud83d\udc68\ud83c\udffb\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffc-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffb\udffd-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb\udffd-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffb\udffd-\udfff]|\ud83d\udc68\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffd\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc68\ud83c\udffd\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc68\ud83c\udffd\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc68\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffe\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffb-\udffd\udfff]|\ud83d\udc68\ud83c\udffe\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb-\udffd\udfff]|\ud83d\udc68\ud83c\udffe\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffb-\udffd\udfff]|\ud83d\udc68\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udfff\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffb-\udffe]|\ud83d\udc68\ud83c\udfff\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb-\udffe]|\ud83d\udc68\ud83c\udfff\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffb-\udffe]|\ud83d\udc69\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffc-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffc-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffc-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffc-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffb\udffd-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb\udffd-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffb\udffd-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffb\udffd-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc69\ud83c\udffd\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc69\ud83c\udffd\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc69\ud83c\udffd\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc69\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffe\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffb-\udffd\udfff]|\ud83d\udc69\ud83c\udffe\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb-\udffd\udfff]|\ud83d\udc69\ud83c\udffe\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffb-\udffd\udfff]|\ud83d\udc69\ud83c\udffe\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffb-\udffd\udfff]|\ud83d\udc69\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udfff\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffb-\udffe]|\ud83d\udc69\ud83c\udfff\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb-\udffe]|\ud83d\udc69\ud83c\udfff\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffb-\udffe]|\ud83d\udc69\ud83c\udfff\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffb-\udffe]|\ud83e\uddd1\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffc-\udfff]|\ud83e\uddd1\ud83c\udffb\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffc-\udfff]|\ud83e\uddd1\ud83c\udffb\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffb\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffc-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffb\udffd-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffb\udffd-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffb\udffd-\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffb-\udffd\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffb-\udffd\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffb-\udffd\udfff]|\ud83e\uddd1\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffb-\udffe]|\ud83e\uddd1\ud83c\udfff\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffb-\udffe]|\ud83e\uddd1\ud83c\udfff\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udfff\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffb-\udffe]|\ud83d\udc68\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68|\ud83d\udc69\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d[\udc68\udc69]|\ud83e\udef1\ud83c\udffb\u200d\ud83e\udef2\ud83c[\udffc-\udfff]|\ud83e\udef1\ud83c\udffc\u200d\ud83e\udef2\ud83c[\udffb\udffd-\udfff]|\ud83e\udef1\ud83c\udffd\u200d\ud83e\udef2\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\udef1\ud83c\udffe\u200d\ud83e\udef2\ud83c[\udffb-\udffd\udfff]|\ud83e\udef1\ud83c\udfff\u200d\ud83e\udef2\ud83c[\udffb-\udffe]|\ud83d\udc68\u200d\u2764\ufe0f\u200d\ud83d\udc68|\ud83d\udc69\u200d\u2764\ufe0f\u200d\ud83d[\udc68\udc69]|\ud83e\uddd1\u200d\ud83e\udd1d\u200d\ud83e\uddd1|\ud83d\udc6f\ud83c\udffb\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udffb\u200d\u2642\ufe0f|\ud83d\udc6f\ud83c\udffc\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udffc\u200d\u2642\ufe0f|\ud83d\udc6f\ud83c\udffd\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udffd\u200d\u2642\ufe0f|\ud83d\udc6f\ud83c\udffe\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udffe\u200d\u2642\ufe0f|\ud83d\udc6f\ud83c\udfff\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udfff\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udffb\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udffb\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udffc\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udffc\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udffd\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udffd\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udffe\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udffe\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udfff\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udfff\u200d\u2642\ufe0f|\ud83d\udc6f\u200d\u2640\ufe0f|\ud83d\udc6f\u200d\u2642\ufe0f|\ud83e\udd3c\u200d\u2640\ufe0f|\ud83e\udd3c\u200d\u2642\ufe0f|\ud83d\udc6b\ud83c[\udffb-\udfff]|\ud83d\udc6c\ud83c[\udffb-\udfff]|\ud83d\udc6d\ud83c[\udffb-\udfff]|\ud83d\udc6f\ud83c[\udffb-\udfff]|\ud83d\udc8f\ud83c[\udffb-\udfff]|\ud83d\udc91\ud83c[\udffb-\udfff]|\ud83e\udd1d\ud83c[\udffb-\udfff]|\ud83e\udd3c\ud83c[\udffb-\udfff]|\ud83d[\udc6b-\udc6d\udc6f\udc8f\udc91]|\ud83e[\udd1d\udd3c])|(?:\ud83d[\udc68\udc69]|\ud83e\uddd1)(?:\ud83c[\udffb-\udfff])?\u200d(?:\u2695\ufe0f|\u2696\ufe0f|\u2708\ufe0f|\ud83c[\udf3e\udf73\udf7c\udf84\udf93\udfa4\udfa8\udfeb\udfed]|\ud83d[\udcbb\udcbc\udd27\udd2c\ude80\ude92]|\ud83e[\uddaf-\uddb3\uddbc\uddbd\ude70])(?:\u200d\u27a1\ufe0f)?|(?:\ud83c[\udfcb\udfcc]|\ud83d[\udd74\udd75]|\u26f9)((?:\ud83c[\udffb-\udfff]|\ufe0f)\u200d[\u2640\u2642]\ufe0f(?:\u200d\u27a1\ufe0f)?)|(?:\ud83c[\udfc3\udfc4\udfca]|\ud83d[\udc6e\udc70\udc71\udc73\udc77\udc81\udc82\udc86\udc87\ude45-\ude47\ude4b\ude4d\ude4e\udea3\udeb4-\udeb6]|\ud83e[\udd26\udd35\udd37-\udd39\udd3d\udd3e\uddb8\uddb9\uddcd-\uddcf\uddd4\uddd6-\udddd])(?:\ud83c[\udffb-\udfff])?\u200d[\u2640\u2642]\ufe0f(?:\u200d\u27a1\ufe0f)?|(?:\ud83d\udc68\u200d\ud83d\udc68\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc68\u200d\ud83d\udc68\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83d\udc69\u200d\ud83d\udc69\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc69\u200d\ud83d\udc69\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83e\uddd1\u200d\ud83e\uddd1\u200d\ud83e\uddd2\u200d\ud83e\uddd2|\ud83d\udc68\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc68\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83d\udc68\u200d\ud83d\udc68\u200d\ud83d[\udc66\udc67]|\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d[\udc66\udc67]|\ud83d\udc69\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc69\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83d\udc69\u200d\ud83d\udc69\u200d\ud83d[\udc66\udc67]|\ud83e\uddd1\u200d\ud83e\uddd1\u200d\ud83e\uddd2|\ud83e\uddd1\u200d\ud83e\uddd2\u200d\ud83e\uddd2|\ud83d\udc41\ufe0f\u200d\ud83d\udde8\ufe0f|\ud83c\udff3\ufe0f\u200d\u26a7\ufe0f|\ud83c\udff3\ufe0f\u200d\ud83c\udf08|\ud83d\ude36\u200d\ud83c\udf2b\ufe0f|\u26d3\ufe0f\u200d\ud83d\udca5|\u2764\ufe0f\u200d\ud83d\udd25|\u2764\ufe0f\u200d\ud83e\ude79|\ud83c\udf44\u200d\ud83d\udfeb|\ud83c\udf4b\u200d\ud83d\udfe9|\ud83c\udff4\u200d\u2620\ufe0f|\ud83d\udc15\u200d\ud83e\uddba|\ud83d\udc26\u200d\ud83d\udd25|\ud83d\udc3b\u200d\u2744\ufe0f|\ud83d\udc68\u200d\ud83d[\udc66\udc67]|\ud83d\udc69\u200d\ud83d[\udc66\udc67]|\ud83d\ude2e\u200d\ud83d\udca8|\ud83d\ude35\u200d\ud83d\udcab|\ud83d\ude42\u200d\u2194\ufe0f|\ud83d\ude42\u200d\u2195\ufe0f|\ud83e\uddd1\u200d\ud83e\uddd2|\ud83e\uddde\u200d\u2640\ufe0f|\ud83e\uddde\u200d\u2642\ufe0f|\ud83e\udddf\u200d\u2640\ufe0f|\ud83e\udddf\u200d\u2642\ufe0f|\ud83d\udc08\u200d\u2b1b|\ud83d\udc26\u200d\u2b1b)|[#*0-9]\ufe0f?\u20e3|(?:(?:\ud83c[\udd70\udd71\udd7e\udd7f\ude02\ude37\udf21\udf24-\udf2c\udf36\udf7d\udf96\udf97\udf99-\udf9b\udf9e\udf9f\udfcd\udfce\udfd4-\udfdf\udff3\udff5\udff7]|\ud83d[\udc3f\udc41\udcfd\udd49\udd4a\udd6f\udd70\udd73\udd76-\udd79\udd87\udd8a-\udd8d\udda5\udda8\uddb1\uddb2\uddbc\uddc2-\uddc4\uddd1-\uddd3\udddc-\uddde\udde1\udde3\udde8\uddef\uddf3\uddfa\udecb\udecd-\udecf\udee0-\udee5\udee9\udef0\udef3]|[©®\u203c\u2049\u2122\u2139\u2194-\u2199\u21a9\u21aa\u2328\u23cf\u23ed-\u23ef\u23f1\u23f2\u23f8-\u23fa\u24c2\u25aa\u25ab\u25b6\u25c0\u25fb\u25fc\u2600-\u2604\u260e\u2611\u2618\u2620\u2622\u2623\u2626\u262a\u262e\u262f\u2638-\u263a\u2640\u2642\u265f\u2660\u2663\u2665\u2666\u2668\u267b\u267e\u2692\u2694-\u2697\u2699\u269b\u269c\u26a0\u26a7\u26b0\u26b1\u26c8\u26cf\u26d1\u26d3\u26e9\u26f0\u26f1\u26f4\u26f8\u2702\u2708\u2709\u270f\u2712\u2714\u2716\u271d\u2721\u2733\u2734\u2744\u2747\u2763\u27a1\u2934\u2935\u2b05-\u2b07\u3030\u303d\u3297\u3299])\ufe0f)|(?:\ud83c[\udc04\ude1a\ude2f]|[\u231a\u231b\u25fd\u25fe\u2614\u2615\u2648-\u2653\u267f\u2693\u26a1\u26aa\u26ab\u26bd\u26be\u26c4\u26c5\u26d4\u26ea\u26f2\u26f3\u26f5\u26fa\u26fd\u2757\u2764\u2b1b\u2b1c\u2b50\u2b55])(?:\ufe0f|(?!\ufe0e))|(?:(?:\ud83e\udef0)(?:\ufe0f|(?!\ufe0e))|(?:\ud83c\udfc3|\ud83d\udeb6|\ud83e\uddce)(?:\ud83c[\udffb-\udfff])?(?:\u200d\u27a1\ufe0f)?|(?:\ud83c[\udf85\udfc2\udfc4\udfc7\udfca]|\ud83d[\udc42\udc43\udc46-\udc50\udc66-\udc69\udc6e\udc70-\udc78\udc7c\udc81-\udc83\udc85-\udc87\udcaa\udd7a\udd95\udd96\ude45-\ude47\ude4b-\ude4f\udea3\udeb4\udeb5\udec0\udecc]|\ud83e[\udd0c\udd0f\udd18-\udd1c\udd1e\udd1f\udd26\udd30-\udd39\udd3d\udd3e\udd77\uddb5\uddb6\uddb8\uddb9\uddbb\uddcd\uddcf\uddd1-\udddd\udec3-\udec5\udef1-\udef8]|[\u270a\u270b]))(?:\ud83c[\udffb-\udfff])?|(?:\ud83c\udff4\udb40\udc67\udb40\udc62\udb40\udc65\udb40\udc6e\udb40\udc67\udb40\udc7f|\ud83c\udff4\udb40\udc67\udb40\udc62\udb40\udc73\udb40\udc63\udb40\udc74\udb40\udc7f|\ud83c\udff4\udb40\udc67\udb40\udc62\udb40\udc77\udb40\udc6c\udb40\udc73\udb40\udc7f|\ud83c\udde6\ud83c[\udde8-\uddec\uddee\uddf1\uddf2\uddf4\uddf6-\uddfa\uddfc\uddfd\uddff]|\ud83c\udde7\ud83c[\udde6\udde7\udde9-\uddef\uddf1-\uddf4\uddf6-\uddf9\uddfb\uddfc\uddfe\uddff]|\ud83c\udde8\ud83c[\udde6\udde8\udde9\uddeb-\uddee\uddf0-\uddf7\uddfa-\uddff]|\ud83c\udde9\ud83c[\uddea\uddec\uddef\uddf0\uddf2\uddf4\uddff]|\ud83c\uddea\ud83c[\udde6\udde8\uddea\uddec\udded\uddf7-\uddfa]|\ud83c\uddeb\ud83c[\uddee-\uddf0\uddf2\uddf4\uddf7]|\ud83c\uddec\ud83c[\udde6\udde7\udde9-\uddee\uddf1-\uddf3\uddf5-\uddfa\uddfc\uddfe]|\ud83c\udded\ud83c[\uddf0\uddf2\uddf3\uddf7\uddf9\uddfa]|\ud83c\uddee\ud83c[\udde8-\uddea\uddf1-\uddf4\uddf6-\uddf9]|\ud83c\uddef\ud83c[\uddea\uddf2\uddf4\uddf5]|\ud83c\uddf0\ud83c[\uddea\uddec-\uddee\uddf2\uddf3\uddf5\uddf7\uddfc\uddfe\uddff]|\ud83c\uddf1\ud83c[\udde6-\udde8\uddee\uddf0\uddf7-\uddfb\uddfe]|\ud83c\uddf2\ud83c[\udde6\udde8-\udded\uddf0-\uddff]|\ud83c\uddf3\ud83c[\udde6\udde8\uddea-\uddec\uddee\uddf1\uddf4\uddf5\uddf7\uddfa\uddff]|\ud83c\uddf4\ud83c\uddf2|\ud83c\uddf5\ud83c[\udde6\uddea-\udded\uddf0-\uddf3\uddf7-\uddf9\uddfc\uddfe]|\ud83c\uddf6\ud83c\udde6|\ud83c\uddf7\ud83c[\uddea\uddf4\uddf8\uddfa\uddfc]|\ud83c\uddf8\ud83c[\udde6-\uddea\uddec-\uddf4\uddf7-\uddf9\uddfb\uddfd-\uddff]|\ud83c\uddf9\ud83c[\udde6\udde8\udde9\uddeb-\udded\uddef-\uddf4\uddf7\uddf9\uddfb\uddfc\uddff]|\ud83c\uddfa\ud83c[\udde6\uddec\uddf2\uddf3\uddf8\uddfe\uddff]|\ud83c\uddfb\ud83c[\udde6\udde8\uddea\uddec\uddee\uddf3\uddfa]|\ud83c\uddfc\ud83c[\uddeb\uddf8]|\ud83c\uddfd\ud83c\uddf0|\ud83c\uddfe\ud83c[\uddea\uddf9]|\ud83c\uddff\ud83c[\udde6\uddf2\uddfc]|\ud83c[\udccf\udd8e\udd91-\udd9a\udde6-\uddff\ude01\ude32-\ude36\ude38-\ude3a\ude50\ude51\udf00-\udf20\udf2d-\udf35\udf37-\udf7c\udf7e-\udf84\udf86-\udf93\udfa0-\udfc1\udfc5\udfc6\udfc8\udfc9\udfcf-\udfd3\udfe0-\udff0\udff4\udff8-\udfff]|\ud83d[\udc00-\udc3e\udc40\udc44\udc45\udc51-\udc65\udc6a\udc79-\udc7b\udc7d-\udc80\udc84\udc88-\udc8e\udc90\udc92-\udca9\udcab-\udcfc\udcff-\udd3d\udd4b-\udd4e\udd50-\udd67\udda4\uddfb-\ude44\ude48-\ude4a\ude80-\udea2\udea4-\udeb3\udeb7-\udebf\udec1-\udec5\uded0-\uded2\uded5-\uded8\udedc-\udedf\udeeb\udeec\udef4-\udefc\udfe0-\udfeb\udff0]|\ud83e[\udd0d\udd0e\udd10-\udd17\udd20-\udd25\udd27-\udd2f\udd3a\udd3f-\udd45\udd47-\udd76\udd78-\uddb4\uddb7\uddba\uddbc-\uddcc\uddd0\uddde-\uddff\ude70-\ude7c\ude80-\ude8a\ude8e-\udec2\udec6\udec8\udecd-\udedc\udedf-\udeea\udeef]|[\u23e9-\u23ec\u23f0\u23f3\u26ce\u2705\u2728\u274c\u274e\u2753-\u2755\u2795-\u2797\u27b0\u27bf\ue50a])|\ufe0f/g;
})), re = (/* @__PURE__ */ e(((e) => {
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
	var n = (t = ne()) && t.__esModule ? t : { default: t }, r = e.TypeName = "emoji", i = /\uFE0F/g, a = "‍", o = function(e) {
		return e.indexOf(a) < 0 ? e.replace(i, "") : e;
	};
	function s(e) {
		for (var t = [], n = 0, r = 0, i = 0; i < e.length;) n = e.charCodeAt(i++), r ? (t.push((65536 + (r - 55296 << 10) + (n - 56320)).toString(16)), r = 0) : n > 55296 && n <= 56319 ? r = n : t.push(n.toString(16));
		return t;
	}
})))();
function z(e) {
	return (0, re.parse)(e, { buildUrl: (e) => e });
}
function B(e) {
	let t = z(e);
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
var ie;
function V() {
	return ie ??= JSON.parse(O("noto.json").toString("utf8"));
}
var H = /* @__PURE__ */ new Map();
function U(e) {
	return H.has(e) || H.set(e, k(e)), H.get(e);
}
function W(e, t) {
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
function ae(e, t) {
	let n = t?.primary(), r = [];
	n && r.push(n.bytes), r.push(U("NotoSansSC.ttf.gz"));
	for (let t of V().extras) n?.name !== t.name && W(t, e) && r.push(U(t.file));
	return t?.fallbacks(e, r, n?.name), {
		fontBuffers: r,
		defaultFontFamily: n?.name ?? "Noto Sans SC"
	};
}
function oe(e) {
	let { fs: t, path: n, crypto: r } = D, { revision: i, fonts: a } = V(), o = n.join(e.dataPath, "fonts"), s = (e) => n.join(o, e.id + ".ttf"), c = (e, t) => e.length === t.size && r.createHash("sha256").update(e).digest("hex") === t.sha256, l = new Set(a.filter((e) => t.existsSync(s(e))).map((e) => e.id)), u = e.get("noto-primary") ?? "", d = (e) => {
		let t = a.find((t) => t.id === e);
		if (!t) throw Error("未知的 Noto Sans 字族");
		return t;
	}, f = (e) => {
		if (l.has(e.id)) {
			try {
				let n = t.readFileSync(s(e));
				if (c(n, e)) return new Uint8Array(n);
			} catch {}
			l.delete(e.id);
		}
	}, p = !1;
	return e.ui({
		id: "fonts",
		slot: "settings",
		title: "卡片字体"
	}), e.action("fonts", () => ({
		primary: l.has(u) ? u : "",
		fonts: a.map(({ id: e, name: t, size: n }) => ({
			id: e,
			name: t,
			size: n,
			installed: l.has(e)
		}))
	})), e.action("font-primary", (t) => {
		let n = t === "" ? void 0 : d(t);
		if (n && !f(n)) throw Error("请先下载该字体");
		return e.set("noto-primary", n?.id ?? ""), u = n?.id ?? "", !0;
	}), e.action("font-download", async (n, r) => {
		let a = d(n);
		if (p) throw Error("另一个字体正在下载");
		if (f(a)) return !0;
		p = !0;
		let u = AbortSignal.any([
			e.signal,
			r,
			AbortSignal.timeout(9e4)
		]);
		try {
			let n = "https://raw.githubusercontent.com/google/fonts/" + i + "/" + a.path, r = await e.fetch(n, {
				signal: u,
				redirect: "error",
				credentials: "omit"
			});
			if (!r.ok) throw Error("字体下载失败 HTTP " + r.status);
			let d = await S(r, a.size);
			if (!c(d, a)) throw Error("字体校验失败");
			u.throwIfAborted(), t.mkdirSync(o, { recursive: !0 });
			let f = s(a), p = f + ".part";
			try {
				t.writeFileSync(p, d), t.renameSync(p, f);
			} finally {
				t.rmSync(p, { force: !0 });
			}
			return l.add(a.id), !0;
		} finally {
			p = !1;
		}
	}), {
		primary() {
			if (!l.has(u)) return;
			let e = d(u), t = f(e);
			return t && {
				name: e.name,
				bytes: t
			};
		},
		fallbacks(e, t, n) {
			let r = 25165824;
			for (let i of a) {
				if (!l.has(i.id) || i.name === n || i.size > r || !W(i, e)) continue;
				let a = f(i);
				a && (t.push(a), r -= a.length);
			}
		}
	};
}
// src/mask.ts
var G = class {
	next = /* @__PURE__ */ new Map();
	terminal = !1;
};
function se(e) {
	return e.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}
function ce() {
	let e = new G();
	for (let t of O("politics.txt").toString("utf8").split(/\r?\n/)) {
		let n = se(t);
		if (!n) continue;
		let r = e;
		for (let e of n) {
			let t = r.next.get(e);
			t || (t = new G(), r.next.set(e, t)), r = t;
		}
		r.terminal = !0;
	}
	if (!e.next.size) throw Error("政治词库为空");
	return e;
}
var le;
function K(e) {
	if (!e) return e;
	let t = le ??= ce(), n = Array.from(e), r = [], i = [];
	for (let e = 0; e < n.length; e++) for (let t of se(n[e])) r.push(t), i.push(e);
	for (let e = 0; e < r.length; e++) {
		let a = t, o = -1;
		for (let t = e; t < r.length && (a = a.next.get(r[t])); t++) a.terminal && (o = i[t]);
		for (let t = i[e]; t <= o; t++) n[t] !== "\n" && n[t] !== "\r" && (n[t] = "*");
	}
	return n.join("");
}
function ue(e) {
	return {
		...e,
		id: K(e.id),
		name: K(e.name),
		handle: K(e.handle),
		date: Number.isFinite(Date.parse(e.date)) ? e.date : K(e.date),
		replyingTo: e.replyingTo && K(e.replyingTo),
		blocks: e.blocks.map((e) => "text" in e ? {
			...e,
			text: K(e.text)
		} : e),
		quote: e.quote && ue(e.quote)
	};
}
// src/edges.ts
var de = 10, q = 128, J = 768, Y = 80;
function X(e, t, n, r) {
	return (Math.abs(e[t] - n[r]) + Math.abs(e[t + 1] - n[r + 1]) + Math.abs(e[t + 2] - n[r + 2])) / 3;
}
function Z(e, t) {
	return (e[t] + 2 * e[t + 1] + e[t + 2]) / 4;
}
function et(e, t) {
	let n = J / q, r = 0, i = 0, a = 0, o = 0, s = 0, c = 0;
	for (let l = 0; l < J; l += n) {
		let u = 0, d = 0, f = 0, p = 0, m = 0, h = 0;
		for (let r = l; r < l + n; r++) {
			let n = r * Y + 36, i = n + 4;
			if (e[n + 3] < 240 || t[i + 3] < 240) continue;
			u++, d += X(e, n, t, i);
			for (let r = 0; r < 9; r++) {
				let a = n - 4 * r, o = i + 4 * r;
				f += (X(e, a, e, a - 4) + X(t, o, t, o + 4)) / 18;
			}
			let a = r ? -80 : Y, o = Z(e, n) - Z(e, n + a), s = Z(t, i) - Z(t, i + a);
			p += Math.abs(o - s), h += (Math.abs(o) + Math.abs(s)) / 2;
			let c = (r >= 53 ? -53 : 53) * Y, l = (r + 155 < J ? 155 : -155) * Y;
			m += (X(e, n, t, i + c) + X(e, n + l, t, i)) / 2;
		}
		if (u < n / 2) continue;
		r++, d /= u, f /= u, p /= u, m /= u, h /= u;
		let g = d <= 7 + 2.2 * f && p <= 8 + 1.6 * f + h;
		g && i++, m < 9 && h < 3 || (a++, s += d, c += m, g && d + 3 < m * .8 && o++);
	}
	return {
		match: r >= q / 2 && a >= q / 8 && i >= .78 * r && o >= .55 * a && s < .62 * c,
		valid: r,
		smooth: i,
		informative: a,
		aligned: o,
		meanGap: s / (a || 1),
		meanShifted: c / (a || 1)
	};
}
function tt(e, t, n) {
	if (e.length < 2 || e.some((e) => e.width < de || e.height < 16)) return !1;
	let r;
	for (let [i, a] of e.entries()) {
		if (n?.throwIfAborted(), a.data === e[i - 1]?.data) return !1;
		let o = t(a, J, de);
		if (r && !et(r, o).match) return !1;
		r = o;
	}
	return !0;
}
// src/size.ts
function nt(e, n, r, i) {
	let a = e / 720, o = Math.floor(Math.min(n, 32e3 / a, Math.sqrt(16e6 / a)));
	for (; o > 0;) {
		r.throwIfAborted();
		let e = i(o);
		r.throwIfAborted();
		let n = (e.length - e.indexOf(",") - 1) * 3 / 4 - (e.endsWith("==") ? 2 : +!!e.endsWith("="));
		if (n <= 8388608) return e;
		o = Math.floor(o * .9 * Math.sqrt(t / n));
	}
	throw new b("内容过长，无法生成符合附件大小限制的长图。");
}
// src/render.ts
var Q = [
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
], rt = /[（《「『【“‘(\[]/u, it = /[，。、；：！？”’）》」』】…,.!?;:%)\]]/u, at = /[a-zA-Z0-9_]/;
function $(e, t, n) {
	let r = [];
	for (let i of e.replaceAll("	", "    ").split(/\r?\n/)) {
		let e = B(i);
		e.length || r.push("");
		let a = 0;
		for (; a < e.length;) {
			let i = a, o = 0, s = a;
			for (; i < e.length;) {
				let r = e[i], c = e[i - 1];
				if (!c || rt.test(c) || it.test(r) || /\s/.test(r) || at.test(c) && at.test(r) || (s = i), (o += r.length > 1 ? 100 : Q[r.codePointAt(0) - 32] ?? 100) * n > t * 97 && i > a) break;
				i++;
			}
			for (i < e.length && s > a && (i = s), r.push(e.slice(a, i).join("").trimEnd()), a = i; e[a] === " ";) a++;
		}
	}
	return r;
}
function ot(e, t, n, r) {
	let i = /* @__PURE__ */ new Map();
	for (let a of E(e)) r?.throwIfAborted(), i.set(a, n.photo(t.get(a)));
	let a = {
		posts: e.posts.map(ue),
		missing: e.missing && K(e.missing)
	}, { text: o, muted: s } = A, c = /* @__PURE__ */ new Set(), l = [];
	function u(e, t, n, r) {
		l.push({
			kind: "sprite",
			key: "icon-" + e,
			x: t,
			y: n,
			size: r
		});
	}
	function d(e, t, n, r, i, a = "start", o = !1) {
		let s = z(n), u = a === "middle" && s.length ? e - r / 2 : e, d = 0;
		function f(e) {
			if (e) {
				l.push({
					kind: "text",
					text: e,
					x: u,
					y: t,
					size: r,
					color: i,
					bold: o,
					center: a === "middle" && !s.length
				});
				for (let t of e) {
					let e = t.codePointAt(0);
					e > 127 && c.add(e), u += (Q[e - 32] ?? 100) * r / 100;
				}
			}
		}
		for (let e of s) f(n.slice(d, e.indices[0])), P(e.url) ? (l.push({
			kind: "sprite",
			key: e.url,
			x: u,
			y: t - r * .85,
			size: r
		}), u += r) : f(e.text), d = e.indices[1];
		f(n.slice(d));
	}
	function f(e, t, n, r, i, a, o = "photo") {
		l.push({
			kind: "photo",
			background: a,
			images: e,
			x: t,
			y: n,
			w: r,
			h: i,
			mode: o,
			radius: Math.min(o === "avatar" ? 12 : 26, r / 2, i / 2)
		});
	}
	function p(e, t, a, c = !1) {
		let m = c ? 18 : 23, h = a + m, g = 720 - 2 * h, _ = c ? 56 : 82, v = c ? 35 : 54, y = e.name || e.handle || "X", b = e.avatar && i.get(e.avatar), x = {
			kind: "rect",
			x: a,
			y: t,
			w: 720 - a * 2,
			h: 0,
			radius: c ? 22 : 30,
			fill: c ? A.inset : A.panel,
			stroke: 2
		};
		l.push(x);
		let S = t + m + (c ? 0 : 6);
		function C(e, t, n = o, r = 12) {
			let i = Math.round(t * 1.42);
			for (let r of $(e, g, t)) r && d(h, S + t, r, t, n), S += r ? i : Math.ceil(t * .7);
			S += r;
		}
		let w = e.blocks.flatMap((e) => "pictures" in e ? e.pictures : []), T = tt(w.map((e) => i.get(e.url)), n.sample, r);
		function E(e) {
			let t = e.map((e) => i.get(e.url)), n = t.reduce((e, t) => Math.max(e, t.height), 0), r = t.map((e) => ({
				image: e,
				width: e.width * n / e.height
			})), a = r.reduce((e, t) => e + t.width, 0), o = t.length > 1 && a * 9 > n * 20, [c, l] = o ? [n, a] : [a, n], u = Math.min(g / c, 3200 / l), d = Math.max(1, c * u), p = Math.max(1, l * u);
			S += 8, f(r.map((e) => ({
				image: e.image,
				width: e.width * u
			})), h + (g - d) / 2, S, d, p, x.fill, o ? "rotate" : "photo"), S += p + 10;
			for (let t of e) t.label && C(K(t.label) + " · 预览", 17, s);
		}
		let ee = S;
		b ? f([{
			image: b,
			width: _
		}], h, S, _, _, x.fill, "avatar") : (l.push({
			kind: "rect",
			x: h,
			y: S,
			w: _,
			h: _,
			radius: 12,
			fill: A.border
		}), d(h + _ / 2, S + _ / 2 + 10, B(y)[0], 30, o, "middle")), u("x", h + g - v - 12, S + (_ - v) / 2, v);
		let D = h + _ + 14, O = c ? 21 : 28, k = g - _ - v - 50, j = $(y + (e.verified ? " ✓" : ""), k, O), M = $("@" + e.handle, k, O - 1), N = Math.round(O * 1.35);
		S += Math.max(0, (_ - (j.length + M.length) * N) / 2);
		for (let e of j) d(D, S + O, e, O, o, "start", !0), S += N;
		for (let e of M) d(D, S + O - 1, e, O - 1, s), S += N;
		S = Math.max(S, ee + _) + (c ? 12 : 18), e.replyingTo && (u("replyTo", h, S + 3, 18), d(h + 24, S + 18, "@" + e.replyingTo, 18, s), S += 38);
		for (let t of e.blocks) if ("pictures" in t) {
			if (T) t.pictures[0] === w[0] && E(w);
			else for (let e of t.pictures) E([e]);
		} else {
			let e = t.style === "heading" || t.style === "title" ? 30 : t.style === "aside" ? 18 : c ? 22 : 26;
			C(t.text, e, t.style === "aside" ? s : o);
		}
		e.quote && (S = p(e.quote, S + 8, h, !0) + 10);
		let { metrics: P, info: F, extra: I } = te(e);
		if (P.length) {
			S += c ? 6 : 14;
			let e = c ? 24 : 32, t = c ? 19 : 25, n = c ? 8 : 11, r = P.map(({ key: r, count: i }) => {
				let a = Array.from(i).reduce((e, n) => e + (Q[n.charCodeAt(0) - 32] ?? 100) * t / 100, 0);
				return {
					key: r,
					count: i,
					width: e + n + a
				};
			}), i = r.reduce((e, t) => e + t.width, 0), a = Math.min(1, g / (i + 18 * (r.length - 1))), s = (g / a - i) / Math.max(1, r.length - 1), l = 0;
			for (let i of r) u(i.key, h + l * a, S, e * a), d(h + (l + e + n) * a, S + (e + t * .72) * a / 2, i.count, t * a, i.key === "喜欢" ? A.like : o), l += i.width + s;
			S += Math.ceil(a * e) + 12;
		}
		let L = c ? 13 : 14;
		if (C(F, L, s, 0), I.length) {
			let e = I.reduce((e, t) => e + 36 + t.count.length * 8, 0) - 14;
			Array.from(F).reduce((e, t) => e + (Q[t.charCodeAt(0) - 32] ?? 100) * L / 100, 0) + e + 12 > g && (S += 21);
			let t = h + g - e;
			for (let e of I) u(e.key, t, S - 19, 17), d(t + 22, S - 6, e.count, 14, s), t += 36 + e.count.length * 8;
		}
		let R = S + m - 4;
		return x.h = R - t, R;
	}
	let m = 20;
	a.missing && (d(24, m + 17, "更早的上文未展开 · x.com/i/status/" + a.missing, 17, s), m += 36);
	for (let e of a.posts) m = p(e, m, 20) + 20;
	return {
		draw: l,
		height: Math.ceil(m),
		points: c
	};
}
async function st(e, t, n, r) {
	n.throwIfAborted();
	let i = R(), { draw: a, height: o, points: s } = ot(e, t, i, n);
	return n.throwIfAborted(), i.fonts(ae(s, r).fontBuffers), nt(o, 1080, n, (e) => i.encode(a, e, o, n));
}
// src/index.ts
function ct(e) {
	let t = e.segments?.map((e) => e.type === "text" ? e.text : " ").join("") ?? e.text, n = /* @__PURE__ */ new Map();
	for (let [e, r] of t.matchAll(C)) r && !n.has(r) && n.set(r, e.replace(/[.:?]+$/, ""));
	return n;
}
function lt(e) {
	return [...ct(e).keys()];
}
function ut(e, t, n, r) {
	let i = String(e ?? "").trim();
	if (!i) return t;
	let a = Number(i);
	if (!/^\d+$/.test(i) || a < 1 || a > n) throw Error(`${r}需填写 1 至 ${n} 的整数`);
	return a;
}
var dt = {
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
		let t = oe(e), { values: n } = e, r = ut(n.depth, 12, 40, "回复链最多显示帖数"), i = ut(n.maxLinks, 3, 10, "每条消息最多处理的链接数"), a = Promise.resolve();
		e.action("test-render", async (n, r) => {
			let i = AbortSignal.any([
				e.signal,
				r,
				AbortSignal.timeout(15e3)
			]), o = a.then(async () => {
				let e = await st({ posts: [{
					id: "1",
					handle: "test",
					name: "渲染自检",
					verified: !1,
					date: "",
					blocks: [{ text: "简繁體 · 日本語 · 한글 · Pi Bot 👩🏽‍💻 🇯🇵" }],
					stats: []
				}] }, /* @__PURE__ */ new Map(), i, t), n = Buffer.from(e.slice(e.indexOf(",") + 1), "base64");
				if (n.readUInt32BE(0) !== 0x89504e47) throw new b("无效的卡片图片");
				return {
					ok: !0,
					pages: 1,
					bytes: n.length
				};
			});
			return a = o.then(() => {}, () => {}), o;
		}), e.on("bot.message", async (o, s) => {
			let l = [...ct(o)].slice(0, i);
			if (!l.length) return;
			let u = AbortSignal.any([e.signal, s.signal]), d = a.then(async () => {
				for (let [i, a] of l) {
					if (u.aborted) return;
					let s = AbortSignal.any([u, AbortSignal.timeout(9e4)]);
					try {
						let l = await _(i, (t) => w(e.fetch, n, t, s, t === i ? a : void 0), r, s), u = await st(l, await ee(e.fetch, l, s), s, t);
						s.throwIfAborted();
						let d = K(i).replaceAll("*", "_");
						await o.reply([c.image(u, `x-${d}.png`)], { quote: !0 });
					} catch (e) {
						if (u.aborted) return;
						let t = e instanceof b ? e.message : s.aborted ? "处理超时。" : "获取或发送图片失败。";
						await o.reply("X 卡片 · " + t, { quote: !0 });
					}
				}
			});
			a = d.catch(() => {}), await d;
		}), e.dispose(() => a);
	}
};
export { dt as default, lt as links };
