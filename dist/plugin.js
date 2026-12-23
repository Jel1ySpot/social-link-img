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
}, l = (e) => Array.isArray(e) ? e.filter((e) => e && typeof e == "object") : [], u = (e) => typeof e == "string" ? e : "", d = (e) => u(e).trim().replace(/^配图\s*(?:\d+\s*)?(?:[：:]\s*|$)/u, ""), f = (e) => /^[1-9]\d{0,19}$/.test(u(e)) ? u(e) : void 0, p = (e) => e.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
function m(e) {
	let t = [];
	e.title && t.push({
		style: "title",
		text: u(e.title)
	});
	let n = e.content_state, r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Set();
	function a(e) {
		let t = e?.media_info, n = u(t?.original_img_url || t?.preview_image?.original_img_url);
		if (n) return {
			url: n,
			alt: d(e?.media_metadata?.alt_text?.text)
		};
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
				f(e.tweetId) && (n += " https://x.com/i/status/" + e.tweetId), e.markdown && (n += u(e.markdown));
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
function h(e) {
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
function g(e, t = 0) {
	let n = e?.tweet ?? e, r = n?.legacy, i = n?.core?.user_results?.result, a = f(n?.rest_id ?? r?.id_str);
	if (!n || !r || !a || !i || i.privacy?.protected || i.legacy?.protected || i.__typename === "UserUnavailable") return;
	let o = n.note_tweet?.note_tweet_results?.result, s = n.article?.article_results?.result, c = o?.entity_set ?? r.entities, _ = u(o?.text || r.full_text), v = l(r.extended_entities?.media), y = v.length ? v : l(r.entities?.media), b = [];
	for (let e of y) {
		let t = u(e.media_url_https);
		t && (b.push({
			url: t,
			alt: d(e.ext_alt_text),
			label: e.type === "video" ? "视频" : e.type === "animated_gif" ? "GIF" : void 0
		}), e.url && (_ = _.replaceAll(u(e.url), "")));
	}
	for (let e of l(c?.urls)) e.url && e.expanded_url && (_ = _.replaceAll(u(e.url), () => u(e.expanded_url)));
	let x = [], S = [
		u(n.community_results?.result?.name),
		u(r.place?.full_name),
		n.edit_control?.edit_tweet_ids?.length > 1 ? "已编辑" : "",
		r.possibly_sensitive ? "可能包含敏感内容" : ""
	].filter(Boolean);
	S.length && x.push({
		text: S.join(" · "),
		style: "aside"
	}), _.trim() && x.push({ text: p(_.trimEnd()) }), b.length && x.push({ pictures: b }), s && x.push(...m(s)), x.push(...h(n.card));
	let C = t < 3 ? g(n.quoted_status_result?.result, t + 1) : void 0;
	if (r.is_quote_status && !C) {
		let e = f(r.quoted_status_id_str), t = u(r.quoted_status_permalink?.expanded) || (e ? "https://x.com/i/status/" + e : "");
		t && !_.includes(t) && x.push({
			text: t,
			style: "aside"
		});
	}
	let w = u(n.birdwatch_pivot?.subtitle?.text);
	w && x.push({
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
		parent: f(r.in_reply_to_status_id_str),
		replyingTo: u(r.in_reply_to_screen_name),
		name: u(i.core?.name || i.legacy?.name),
		handle: u(i.core?.screen_name || i.legacy?.screen_name),
		avatar: u(i.avatar?.image_url || i.legacy?.profile_image_url_https),
		verified: !!(i.is_blue_verified || i.verification?.verified || i.legacy?.verified),
		date: u(r.created_at),
		blocks: x,
		quote: C,
		stats: E
	};
}
function _(e) {
	let t = /* @__PURE__ */ new Map(), n = e.data, r = n?.threaded_conversation_with_injections_v2 ?? n?.threaded_conversation_with_injections;
	function i(e, n) {
		if (e?.promotedMetadata) return;
		let r = g(e?.tweet_results?.result);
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
async function v(e, t, n, r) {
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
var y = "aUKBHJiWfuwX9tKsR-UKhg";
function b(e, t = y) {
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
var x = class extends Error {};
function S(e) {
	let t = String(e.cookie ?? "").trim().replace(/^cookie:\s*/i, ""), n = String(e.auth ?? "").trim().replace(/^authorization:\s*/i, "").replace(/^bearer\s+/i, ""), r = String(e.xcsrf ?? "").trim().replace(/^x-csrf-token:\s*/i, "") || t.match(/(?:^|;\s*)ct0=([^;\s]+)/)?.[1];
	if (!/(?:^|;\s*)auth_token=[^;\s]+/.test(t) || /[^\x20-\x7e]/.test(t)) throw new x("请检查 X 会话 Cookie，需包含 auth_token。");
	if (!/^[\x21-\x7e]+$/.test(n)) throw new x("请检查 Authorization。");
	if (!r || !/^[\x21-\x7e]+$/.test(r)) throw new x("请填写 X-CSRF-Token 或在 Cookie 中提供 ct0。");
	return {
		cookie: t,
		authorization: "Bearer " + n,
		"x-csrf-token": r,
		"x-twitter-active-user": "yes",
		"x-twitter-auth-type": "OAuth2Session",
		"x-twitter-client-language": "zh-cn"
	};
}
async function C(e, t) {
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
var w = /(?<![\w./@%?=&-])(?:https?:\/\/)?(?:(?:www|mobile)\.)?x\.com\/(?:[a-z0-9_]{1,15}\/status(?:es)?|i\/web\/status)\/([1-9]\d{0,19})(?![\w-])(?:\/(?:photo|video)\/\d+)?\/?(?:[?#][a-z0-9_~%&=+.:/?#-]*)?/gi;
async function T(e, t, n, r, i) {
	let a = S(t), o = await e(b(n, String(t.queryId || "").trim() || void 0), {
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
				let n = t?.matchAll(w).next().value;
				return !n || n[0] !== t || n[1] !== e ? "https://x.com/i/status/" + e : /^https?:\/\//i.test(t) ? t : "https://" + t;
			}(n, i)
		}
	});
	if (!o.ok) throw await o.body?.cancel(), o.status === 401 || o.status === 403 ? new x("X 会话不可用，请检查 Cookie、Authorization、X-CSRF-Token 或访问权限。") : o.status === 429 ? new x("X 请求过于频繁，请稍后再试。") : o.status === 404 ? new x("X TweetDetail 返回 HTTP 404。请核对帖子链接、查询 ID 和会话。") : new x("X 请求失败，HTTP " + o.status);
	let s = _(JSON.parse((await C(o, 0xc00000)).toString("utf8")));
	if (!s.has(n)) throw new x("X 未返回可分享的帖子，请检查链接、会话或可见范围。");
	return s;
}
function E(e) {
	if (e.pathname.startsWith("/profile_images/")) {
		let t = e.href;
		return e.pathname = e.pathname.replace(/_(normal|mini|bigger|48x48|73x73|96x96|200x200)(?=\.[a-z0-9]+$|$)/i, "_400x400"), e.href === t ? [t] : [e.href, t];
	}
	return (e.pathname.startsWith("/media/") || e.pathname.startsWith("/article_images/")) && (e.pathname = e.pathname.replace(/:(?:orig|large|medium|small|thumb)$/i, ""), e.searchParams.set("name", "large")), [e.href];
}
async function D(e, t, n) {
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
			if (!URL.canParse(t)) continue;
			let r = new URL(t);
			if (!(r.origin !== "https://pbs.twimg.com" || r.username || r.password)) for (let i of E(r)) try {
				let r = await e(i, {
					redirect: "error",
					signal: AbortSignal.any([n, AbortSignal.timeout(12e3)])
				}), o = r.headers.get("content-type")?.split(";")[0]?.toLowerCase();
				if (!r.ok || !o || !/^image\/(jpeg|png|gif)$/.test(o)) {
					await r.body?.cancel();
					continue;
				}
				let l = await C(r, Math.min(8 * s, c));
				if (!l.length || l.length > c) continue;
				c -= l.length, a.set(t, `data:${o};base64,${l.toString("base64")}`);
				break;
			} catch {
				n.throwIfAborted();
			}
		}
	})), a;
}
// src/assets.ts
var O = typeof window > "u" ? {
	fs: await import("node:fs"),
	path: await import("node:path"),
	url: await import("node:url"),
	crypto: await import("node:crypto"),
	zlib: await import("node:zlib")
} : void 0;
function k(e) {
	let { fs: t, path: n, url: r } = O, i = n.dirname(r.fileURLToPath(import.meta.url)), a = t.existsSync(n.join(i, "assets")) ? i : n.join(i, "..");
	return t.readFileSync(n.join(a, "assets", e));
}
function A(e) {
	return new Uint8Array(O.zlib.gunzipSync(k(e)));
}
// node_modules/@twemoji/parser/dist/lib/regex.js
var j = /* @__PURE__ */ e(((e) => {
	Object.defineProperty(e, "__esModule", { value: !0 }), e.default = /(?:\ud83d\udc68\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffc-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffb\udffd-\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffb-\udffd\udfff]|\ud83e\uddd1\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffb-\udffe]|\ud83d\udc68\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffb\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffc-\udfff]|\ud83d\udc68\ud83c\udffb\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffc-\udfff]|\ud83d\udc68\ud83c\udffb\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffc-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffb\udffd-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb\udffd-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffb\udffd-\udfff]|\ud83d\udc68\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffd\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc68\ud83c\udffd\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc68\ud83c\udffd\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc68\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffe\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffb-\udffd\udfff]|\ud83d\udc68\ud83c\udffe\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb-\udffd\udfff]|\ud83d\udc68\ud83c\udffe\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffb-\udffd\udfff]|\ud83d\udc68\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udfff\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffb-\udffe]|\ud83d\udc68\ud83c\udfff\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb-\udffe]|\ud83d\udc68\ud83c\udfff\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffb-\udffe]|\ud83d\udc69\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffc-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffc-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffc-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffc-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffb\udffd-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb\udffd-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffb\udffd-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffb\udffd-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc69\ud83c\udffd\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc69\ud83c\udffd\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc69\ud83c\udffd\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc69\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffe\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffb-\udffd\udfff]|\ud83d\udc69\ud83c\udffe\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb-\udffd\udfff]|\ud83d\udc69\ud83c\udffe\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffb-\udffd\udfff]|\ud83d\udc69\ud83c\udffe\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffb-\udffd\udfff]|\ud83d\udc69\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udfff\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffb-\udffe]|\ud83d\udc69\ud83c\udfff\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb-\udffe]|\ud83d\udc69\ud83c\udfff\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffb-\udffe]|\ud83d\udc69\ud83c\udfff\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffb-\udffe]|\ud83e\uddd1\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffc-\udfff]|\ud83e\uddd1\ud83c\udffb\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffc-\udfff]|\ud83e\uddd1\ud83c\udffb\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffb\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffc-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffb\udffd-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffb\udffd-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffb\udffd-\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffb-\udffd\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffb-\udffd\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffb-\udffd\udfff]|\ud83e\uddd1\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffb-\udffe]|\ud83e\uddd1\ud83c\udfff\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffb-\udffe]|\ud83e\uddd1\ud83c\udfff\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udfff\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffb-\udffe]|\ud83d\udc68\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68|\ud83d\udc69\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d[\udc68\udc69]|\ud83e\udef1\ud83c\udffb\u200d\ud83e\udef2\ud83c[\udffc-\udfff]|\ud83e\udef1\ud83c\udffc\u200d\ud83e\udef2\ud83c[\udffb\udffd-\udfff]|\ud83e\udef1\ud83c\udffd\u200d\ud83e\udef2\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\udef1\ud83c\udffe\u200d\ud83e\udef2\ud83c[\udffb-\udffd\udfff]|\ud83e\udef1\ud83c\udfff\u200d\ud83e\udef2\ud83c[\udffb-\udffe]|\ud83d\udc68\u200d\u2764\ufe0f\u200d\ud83d\udc68|\ud83d\udc69\u200d\u2764\ufe0f\u200d\ud83d[\udc68\udc69]|\ud83e\uddd1\u200d\ud83e\udd1d\u200d\ud83e\uddd1|\ud83d\udc6f\ud83c\udffb\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udffb\u200d\u2642\ufe0f|\ud83d\udc6f\ud83c\udffc\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udffc\u200d\u2642\ufe0f|\ud83d\udc6f\ud83c\udffd\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udffd\u200d\u2642\ufe0f|\ud83d\udc6f\ud83c\udffe\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udffe\u200d\u2642\ufe0f|\ud83d\udc6f\ud83c\udfff\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udfff\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udffb\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udffb\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udffc\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udffc\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udffd\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udffd\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udffe\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udffe\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udfff\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udfff\u200d\u2642\ufe0f|\ud83d\udc6f\u200d\u2640\ufe0f|\ud83d\udc6f\u200d\u2642\ufe0f|\ud83e\udd3c\u200d\u2640\ufe0f|\ud83e\udd3c\u200d\u2642\ufe0f|\ud83d\udc6b\ud83c[\udffb-\udfff]|\ud83d\udc6c\ud83c[\udffb-\udfff]|\ud83d\udc6d\ud83c[\udffb-\udfff]|\ud83d\udc6f\ud83c[\udffb-\udfff]|\ud83d\udc8f\ud83c[\udffb-\udfff]|\ud83d\udc91\ud83c[\udffb-\udfff]|\ud83e\udd1d\ud83c[\udffb-\udfff]|\ud83e\udd3c\ud83c[\udffb-\udfff]|\ud83d[\udc6b-\udc6d\udc6f\udc8f\udc91]|\ud83e[\udd1d\udd3c])|(?:\ud83d[\udc68\udc69]|\ud83e\uddd1)(?:\ud83c[\udffb-\udfff])?\u200d(?:\u2695\ufe0f|\u2696\ufe0f|\u2708\ufe0f|\ud83c[\udf3e\udf73\udf7c\udf84\udf93\udfa4\udfa8\udfeb\udfed]|\ud83d[\udcbb\udcbc\udd27\udd2c\ude80\ude92]|\ud83e[\uddaf-\uddb3\uddbc\uddbd\ude70])(?:\u200d\u27a1\ufe0f)?|(?:\ud83c[\udfcb\udfcc]|\ud83d[\udd74\udd75]|\u26f9)((?:\ud83c[\udffb-\udfff]|\ufe0f)\u200d[\u2640\u2642]\ufe0f(?:\u200d\u27a1\ufe0f)?)|(?:\ud83c[\udfc3\udfc4\udfca]|\ud83d[\udc6e\udc70\udc71\udc73\udc77\udc81\udc82\udc86\udc87\ude45-\ude47\ude4b\ude4d\ude4e\udea3\udeb4-\udeb6]|\ud83e[\udd26\udd35\udd37-\udd39\udd3d\udd3e\uddb8\uddb9\uddcd-\uddcf\uddd4\uddd6-\udddd])(?:\ud83c[\udffb-\udfff])?\u200d[\u2640\u2642]\ufe0f(?:\u200d\u27a1\ufe0f)?|(?:\ud83d\udc68\u200d\ud83d\udc68\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc68\u200d\ud83d\udc68\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83d\udc69\u200d\ud83d\udc69\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc69\u200d\ud83d\udc69\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83e\uddd1\u200d\ud83e\uddd1\u200d\ud83e\uddd2\u200d\ud83e\uddd2|\ud83d\udc68\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc68\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83d\udc68\u200d\ud83d\udc68\u200d\ud83d[\udc66\udc67]|\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d[\udc66\udc67]|\ud83d\udc69\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc69\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83d\udc69\u200d\ud83d\udc69\u200d\ud83d[\udc66\udc67]|\ud83e\uddd1\u200d\ud83e\uddd1\u200d\ud83e\uddd2|\ud83e\uddd1\u200d\ud83e\uddd2\u200d\ud83e\uddd2|\ud83d\udc41\ufe0f\u200d\ud83d\udde8\ufe0f|\ud83c\udff3\ufe0f\u200d\u26a7\ufe0f|\ud83c\udff3\ufe0f\u200d\ud83c\udf08|\ud83d\ude36\u200d\ud83c\udf2b\ufe0f|\u26d3\ufe0f\u200d\ud83d\udca5|\u2764\ufe0f\u200d\ud83d\udd25|\u2764\ufe0f\u200d\ud83e\ude79|\ud83c\udf44\u200d\ud83d\udfeb|\ud83c\udf4b\u200d\ud83d\udfe9|\ud83c\udff4\u200d\u2620\ufe0f|\ud83d\udc15\u200d\ud83e\uddba|\ud83d\udc26\u200d\ud83d\udd25|\ud83d\udc3b\u200d\u2744\ufe0f|\ud83d\udc68\u200d\ud83d[\udc66\udc67]|\ud83d\udc69\u200d\ud83d[\udc66\udc67]|\ud83d\ude2e\u200d\ud83d\udca8|\ud83d\ude35\u200d\ud83d\udcab|\ud83d\ude42\u200d\u2194\ufe0f|\ud83d\ude42\u200d\u2195\ufe0f|\ud83e\uddd1\u200d\ud83e\uddd2|\ud83e\uddde\u200d\u2640\ufe0f|\ud83e\uddde\u200d\u2642\ufe0f|\ud83e\udddf\u200d\u2640\ufe0f|\ud83e\udddf\u200d\u2642\ufe0f|\ud83d\udc08\u200d\u2b1b|\ud83d\udc26\u200d\u2b1b)|[#*0-9]\ufe0f?\u20e3|(?:(?:\ud83c[\udd70\udd71\udd7e\udd7f\ude02\ude37\udf21\udf24-\udf2c\udf36\udf7d\udf96\udf97\udf99-\udf9b\udf9e\udf9f\udfcd\udfce\udfd4-\udfdf\udff3\udff5\udff7]|\ud83d[\udc3f\udc41\udcfd\udd49\udd4a\udd6f\udd70\udd73\udd76-\udd79\udd87\udd8a-\udd8d\udda5\udda8\uddb1\uddb2\uddbc\uddc2-\uddc4\uddd1-\uddd3\udddc-\uddde\udde1\udde3\udde8\uddef\uddf3\uddfa\udecb\udecd-\udecf\udee0-\udee5\udee9\udef0\udef3]|[©®\u203c\u2049\u2122\u2139\u2194-\u2199\u21a9\u21aa\u2328\u23cf\u23ed-\u23ef\u23f1\u23f2\u23f8-\u23fa\u24c2\u25aa\u25ab\u25b6\u25c0\u25fb\u25fc\u2600-\u2604\u260e\u2611\u2618\u2620\u2622\u2623\u2626\u262a\u262e\u262f\u2638-\u263a\u2640\u2642\u265f\u2660\u2663\u2665\u2666\u2668\u267b\u267e\u2692\u2694-\u2697\u2699\u269b\u269c\u26a0\u26a7\u26b0\u26b1\u26c8\u26cf\u26d1\u26d3\u26e9\u26f0\u26f1\u26f4\u26f8\u2702\u2708\u2709\u270f\u2712\u2714\u2716\u271d\u2721\u2733\u2734\u2744\u2747\u2763\u27a1\u2934\u2935\u2b05-\u2b07\u3030\u303d\u3297\u3299])\ufe0f)|(?:\ud83c[\udc04\ude1a\ude2f]|[\u231a\u231b\u25fd\u25fe\u2614\u2615\u2648-\u2653\u267f\u2693\u26a1\u26aa\u26ab\u26bd\u26be\u26c4\u26c5\u26d4\u26ea\u26f2\u26f3\u26f5\u26fa\u26fd\u2757\u2764\u2b1b\u2b1c\u2b50\u2b55])(?:\ufe0f|(?!\ufe0e))|(?:(?:\ud83e\udef0)(?:\ufe0f|(?!\ufe0e))|(?:\ud83c\udfc3|\ud83d\udeb6|\ud83e\uddce)(?:\ud83c[\udffb-\udfff])?(?:\u200d\u27a1\ufe0f)?|(?:\ud83c[\udf85\udfc2\udfc4\udfc7\udfca]|\ud83d[\udc42\udc43\udc46-\udc50\udc66-\udc69\udc6e\udc70-\udc78\udc7c\udc81-\udc83\udc85-\udc87\udcaa\udd7a\udd95\udd96\ude45-\ude47\ude4b-\ude4f\udea3\udeb4\udeb5\udec0\udecc]|\ud83e[\udd0c\udd0f\udd18-\udd1c\udd1e\udd1f\udd26\udd30-\udd39\udd3d\udd3e\udd77\uddb5\uddb6\uddb8\uddb9\uddbb\uddcd\uddcf\uddd1-\udddd\udec3-\udec5\udef1-\udef8]|[\u270a\u270b]))(?:\ud83c[\udffb-\udfff])?|(?:\ud83c\udff4\udb40\udc67\udb40\udc62\udb40\udc65\udb40\udc6e\udb40\udc67\udb40\udc7f|\ud83c\udff4\udb40\udc67\udb40\udc62\udb40\udc73\udb40\udc63\udb40\udc74\udb40\udc7f|\ud83c\udff4\udb40\udc67\udb40\udc62\udb40\udc77\udb40\udc6c\udb40\udc73\udb40\udc7f|\ud83c\udde6\ud83c[\udde8-\uddec\uddee\uddf1\uddf2\uddf4\uddf6-\uddfa\uddfc\uddfd\uddff]|\ud83c\udde7\ud83c[\udde6\udde7\udde9-\uddef\uddf1-\uddf4\uddf6-\uddf9\uddfb\uddfc\uddfe\uddff]|\ud83c\udde8\ud83c[\udde6\udde8\udde9\uddeb-\uddee\uddf0-\uddf7\uddfa-\uddff]|\ud83c\udde9\ud83c[\uddea\uddec\uddef\uddf0\uddf2\uddf4\uddff]|\ud83c\uddea\ud83c[\udde6\udde8\uddea\uddec\udded\uddf7-\uddfa]|\ud83c\uddeb\ud83c[\uddee-\uddf0\uddf2\uddf4\uddf7]|\ud83c\uddec\ud83c[\udde6\udde7\udde9-\uddee\uddf1-\uddf3\uddf5-\uddfa\uddfc\uddfe]|\ud83c\udded\ud83c[\uddf0\uddf2\uddf3\uddf7\uddf9\uddfa]|\ud83c\uddee\ud83c[\udde8-\uddea\uddf1-\uddf4\uddf6-\uddf9]|\ud83c\uddef\ud83c[\uddea\uddf2\uddf4\uddf5]|\ud83c\uddf0\ud83c[\uddea\uddec-\uddee\uddf2\uddf3\uddf5\uddf7\uddfc\uddfe\uddff]|\ud83c\uddf1\ud83c[\udde6-\udde8\uddee\uddf0\uddf7-\uddfb\uddfe]|\ud83c\uddf2\ud83c[\udde6\udde8-\udded\uddf0-\uddff]|\ud83c\uddf3\ud83c[\udde6\udde8\uddea-\uddec\uddee\uddf1\uddf4\uddf5\uddf7\uddfa\uddff]|\ud83c\uddf4\ud83c\uddf2|\ud83c\uddf5\ud83c[\udde6\uddea-\udded\uddf0-\uddf3\uddf7-\uddf9\uddfc\uddfe]|\ud83c\uddf6\ud83c\udde6|\ud83c\uddf7\ud83c[\uddea\uddf4\uddf8\uddfa\uddfc]|\ud83c\uddf8\ud83c[\udde6-\uddea\uddec-\uddf4\uddf7-\uddf9\uddfb\uddfd-\uddff]|\ud83c\uddf9\ud83c[\udde6\udde8\udde9\uddeb-\udded\uddef-\uddf4\uddf7\uddf9\uddfb\uddfc\uddff]|\ud83c\uddfa\ud83c[\udde6\uddec\uddf2\uddf3\uddf8\uddfe\uddff]|\ud83c\uddfb\ud83c[\udde6\udde8\uddea\uddec\uddee\uddf3\uddfa]|\ud83c\uddfc\ud83c[\uddeb\uddf8]|\ud83c\uddfd\ud83c\uddf0|\ud83c\uddfe\ud83c[\uddea\uddf9]|\ud83c\uddff\ud83c[\udde6\uddf2\uddfc]|\ud83c[\udccf\udd8e\udd91-\udd9a\udde6-\uddff\ude01\ude32-\ude36\ude38-\ude3a\ude50\ude51\udf00-\udf20\udf2d-\udf35\udf37-\udf7c\udf7e-\udf84\udf86-\udf93\udfa0-\udfc1\udfc5\udfc6\udfc8\udfc9\udfcf-\udfd3\udfe0-\udff0\udff4\udff8-\udfff]|\ud83d[\udc00-\udc3e\udc40\udc44\udc45\udc51-\udc65\udc6a\udc79-\udc7b\udc7d-\udc80\udc84\udc88-\udc8e\udc90\udc92-\udca9\udcab-\udcfc\udcff-\udd3d\udd4b-\udd4e\udd50-\udd67\udda4\uddfb-\ude44\ude48-\ude4a\ude80-\udea2\udea4-\udeb3\udeb7-\udebf\udec1-\udec5\uded0-\uded2\uded5-\uded8\udedc-\udedf\udeeb\udeec\udef4-\udefc\udfe0-\udfeb\udff0]|\ud83e[\udd0d\udd0e\udd10-\udd17\udd20-\udd25\udd27-\udd2f\udd3a\udd3f-\udd45\udd47-\udd76\udd78-\uddb4\uddb7\uddba\uddbc-\uddcc\uddd0\uddde-\uddff\ude70-\ude7c\ude80-\ude8a\ude8e-\udec2\udec6\udec8\udecd-\udedc\udedf-\udeea\udeef]|[\u23e9-\u23ec\u23f0\u23f3\u26ce\u2705\u2728\u274c\u274e\u2753-\u2755\u2795-\u2797\u27b0\u27bf\ue50a])|\ufe0f/g;
})), M = (/* @__PURE__ */ e(((e) => {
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
	var n = (t = j()) && t.__esModule ? t : { default: t }, r = e.TypeName = "emoji", i = /\uFE0F/g, a = "‍", o = function(e) {
		return e.indexOf(a) < 0 ? e.replace(i, "") : e;
	};
	function s(e) {
		for (var t = [], n = 0, r = 0, i = 0; i < e.length;) n = e.charCodeAt(i++), r ? (t.push((65536 + (r - 55296 << 10) + (n - 56320)).toString(16)), r = 0) : n > 55296 && n <= 56319 ? r = n : t.push(n.toString(16));
		return t;
	}
})))(), ee;
function te(e) {
	return (0, M.parse)(e, { buildUrl: (e) => e });
}
function ne(e) {
	let t = te(e);
	if (!t.length) return Array.from(e);
	let n = [], r = 0;
	for (let i of t) {
		for (let t of e.slice(r, i.indices[0])) n.push(t);
		n.push(i.text), r = i.indices[1];
	}
	for (let t of e.slice(r)) n.push(t);
	return n;
}
function re(e) {
	return (ee ??= JSON.parse(new TextDecoder().decode(A("twemoji.json.gz"))))[e];
}
// src/fonts.ts
var ie;
function ae() {
	return ie ??= JSON.parse(k("noto.json").toString("utf8"));
}
var oe = /* @__PURE__ */ new Map();
function se(e) {
	return oe.has(e) || oe.set(e, A(e)), oe.get(e);
}
function ce(e, t) {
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
function le(e, t) {
	let n = t?.primary(), r = [];
	n && r.push(n.bytes), r.push(se("NotoSansSC.ttf.gz"));
	for (let t of ae().extras) n?.name !== t.name && ce(t, e) && r.push(se(t.file));
	return t?.fallbacks(e, r, n?.name), {
		fontBuffers: r,
		defaultFontFamily: n?.name ?? "Noto Sans SC"
	};
}
function ue(e) {
	let { fs: t, path: n, crypto: r } = O, { revision: i, fonts: a } = ae(), o = n.join(e.dataPath, "fonts"), s = (e) => n.join(o, e.id + ".ttf"), c = (e, t) => e.length === t.size && r.createHash("sha256").update(e).digest("hex") === t.sha256, l = new Set(a.filter((e) => t.existsSync(s(e))).map((e) => e.id)), u = e.get("noto-primary") ?? "", d = (e) => {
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
			let d = await C(r, a.size);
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
				if (!l.has(i.id) || i.name === n || i.size > r || !ce(i, e)) continue;
				let a = f(i);
				a && (t.push(a), r -= a.length);
			}
		}
	};
}
// src/mask.ts
var de = class {
	next = /* @__PURE__ */ new Map();
	terminal = !1;
};
function et(e) {
	return e.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}
function tt() {
	let e = new de();
	for (let t of k("politics.txt").toString("utf8").split(/\r?\n/)) {
		let n = et(t);
		if (!n) continue;
		let r = e;
		for (let e of n) {
			let t = r.next.get(e);
			t || (t = new de(), r.next.set(e, t)), r = t;
		}
		r.terminal = !0;
	}
	if (!e.next.size) throw Error("政治词库为空");
	return e;
}
var nt;
function N(e) {
	if (!e) return e;
	let t = nt ??= tt(), n = Array.from(e), r = [], i = [];
	for (let e = 0; e < n.length; e++) for (let t of et(n[e])) r.push(t), i.push(e);
	for (let e = 0; e < r.length; e++) {
		let a = t, o = -1;
		for (let t = e; t < r.length && (a = a.next.get(r[t])); t++) a.terminal && (o = i[t]);
		for (let t = i[e]; t <= o; t++) n[t] !== "\n" && n[t] !== "\r" && (n[t] = "*");
	}
	return n.join("");
}
function rt(e) {
	return {
		...e,
		id: N(e.id),
		name: N(e.name),
		handle: N(e.handle),
		date: Number.isFinite(Date.parse(e.date)) ? e.date : N(e.date),
		replyingTo: e.replyingTo && N(e.replyingTo),
		blocks: e.blocks.map((e) => "text" in e ? {
			...e,
			text: N(e.text)
		} : e),
		quote: e.quote && rt(e.quote)
	};
}
function it(e, t) {
	return [
		e.label ? N(e.label) + " · 预览" : "",
		t ? "" : "未能加载 " + N(e.url),
		e.alt && N(e.alt)
	].filter(Boolean).join(" · ");
}
// node_modules/@resvg/resvg-wasm/index.mjs
var P, F = Array(128).fill(void 0);
F.push(void 0, null, !0, !1);
var I = F.length;
function L(e) {
	I === F.length && F.push(F.length + 1);
	let t = I;
	return I = F[t], F[t] = e, t;
}
function R(e) {
	return F[e];
}
function z(e) {
	let t = R(e);
	return function(e) {
		e < 132 || (F[e] = I, I = e);
	}(e), t;
}
var B = 0, V = null;
function H() {
	return (V === null || V.byteLength === 0) && (V = new Uint8Array(P.memory.buffer)), V;
}
var U = typeof TextEncoder < "u" ? new TextEncoder("utf-8") : { encode: () => {
	throw Error("TextEncoder not available");
} }, at = typeof U.encodeInto == "function" ? function(e, t) {
	return U.encodeInto(e, t);
} : function(e, t) {
	let n = U.encode(e);
	return t.set(n), {
		read: e.length,
		written: n.length
	};
};
function ot(e, t, n) {
	if (n === void 0) {
		let n = U.encode(e), r = t(n.length, 1) >>> 0;
		return H().subarray(r, r + n.length).set(n), B = n.length, r;
	}
	let r = e.length, i = t(r, 1) >>> 0, a = H(), o = 0;
	for (; o < r; o++) {
		let t = e.charCodeAt(o);
		if (t > 127) break;
		a[i + o] = t;
	}
	if (o !== r) {
		o !== 0 && (e = e.slice(o)), i = n(i, r, r = o + e.length * 3, 1) >>> 0;
		let t = H().subarray(i + o, i + r), a = at(e, t);
		o += a.written, i = n(i, r, o, 1) >>> 0;
	}
	return B = o, i;
}
function st(e) {
	return e == null;
}
var W = null;
function G() {
	return (W === null || W.byteLength === 0) && (W = new Int32Array(P.memory.buffer)), W;
}
var ct = typeof TextDecoder < "u" ? new TextDecoder("utf-8", {
	ignoreBOM: !0,
	fatal: !0
}) : { decode: () => {
	throw Error("TextDecoder not available");
} };
typeof TextDecoder < "u" && ct.decode();
function K(e, t) {
	return e >>>= 0, ct.decode(H().subarray(e, e + t));
}
function lt(e, t) {
	if (!(e instanceof t)) throw Error(`expected instance of ${t.name}`);
	return e.ptr;
}
var ut = typeof FinalizationRegistry > "u" ? {
	register: () => {},
	unregister: () => {}
} : new FinalizationRegistry((e) => P.__wbg_bbox_free(e >>> 0)), dt = class e {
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
		P.__wbg_bbox_free(e);
	}
	get x() {
		return P.__wbg_get_bbox_x(this.__wbg_ptr);
	}
	set x(e) {
		P.__wbg_set_bbox_x(this.__wbg_ptr, e);
	}
	get y() {
		return P.__wbg_get_bbox_y(this.__wbg_ptr);
	}
	set y(e) {
		P.__wbg_set_bbox_y(this.__wbg_ptr, e);
	}
	get width() {
		return P.__wbg_get_bbox_width(this.__wbg_ptr);
	}
	set width(e) {
		P.__wbg_set_bbox_width(this.__wbg_ptr, e);
	}
	get height() {
		return P.__wbg_get_bbox_height(this.__wbg_ptr);
	}
	set height(e) {
		P.__wbg_set_bbox_height(this.__wbg_ptr, e);
	}
}, en = typeof FinalizationRegistry > "u" ? {
	register: () => {},
	unregister: () => {}
} : new FinalizationRegistry((e) => P.__wbg_renderedimage_free(e >>> 0)), tn = class e {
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
		P.__wbg_renderedimage_free(e);
	}
	get width() {
		return P.renderedimage_width(this.__wbg_ptr) >>> 0;
	}
	get height() {
		return P.renderedimage_height(this.__wbg_ptr) >>> 0;
	}
	asPng() {
		try {
			let n = P.__wbindgen_add_to_stack_pointer(-16);
			P.renderedimage_asPng(n, this.__wbg_ptr);
			var e = G()[n / 4 + 0], t = G()[n / 4 + 1];
			if (G()[n / 4 + 2]) throw z(t);
			return z(e);
		} finally {
			P.__wbindgen_add_to_stack_pointer(16);
		}
	}
	get pixels() {
		return z(P.renderedimage_pixels(this.__wbg_ptr));
	}
}, nn = typeof FinalizationRegistry > "u" ? {
	register: () => {},
	unregister: () => {}
} : new FinalizationRegistry((e) => P.__wbg_resvg_free(e >>> 0)), rn = class {
	__destroy_into_raw() {
		let e = this.__wbg_ptr;
		return this.__wbg_ptr = 0, nn.unregister(this), e;
	}
	free() {
		let e = this.__destroy_into_raw();
		P.__wbg_resvg_free(e);
	}
	constructor(e, t, n) {
		try {
			let s = P.__wbindgen_add_to_stack_pointer(-16);
			var r = st(t) ? 0 : ot(t, P.__wbindgen_malloc, P.__wbindgen_realloc), i = B;
			P.resvg_new(s, L(e), r, i, st(n) ? 0 : L(n));
			var a = G()[s / 4 + 0], o = G()[s / 4 + 1];
			if (G()[s / 4 + 2]) throw z(o);
			return this.__wbg_ptr = a >>> 0, this;
		} finally {
			P.__wbindgen_add_to_stack_pointer(16);
		}
	}
	get width() {
		return P.resvg_width(this.__wbg_ptr);
	}
	get height() {
		return P.resvg_height(this.__wbg_ptr);
	}
	render() {
		try {
			let n = P.__wbindgen_add_to_stack_pointer(-16);
			P.resvg_render(n, this.__wbg_ptr);
			var e = G()[n / 4 + 0], t = G()[n / 4 + 1];
			if (G()[n / 4 + 2]) throw z(t);
			return tn.__wrap(e);
		} finally {
			P.__wbindgen_add_to_stack_pointer(16);
		}
	}
	toString() {
		let e, t;
		try {
			let i = P.__wbindgen_add_to_stack_pointer(-16);
			P.resvg_toString(i, this.__wbg_ptr);
			var n = G()[i / 4 + 0], r = G()[i / 4 + 1];
			return e = n, t = r, K(n, r);
		} finally {
			P.__wbindgen_add_to_stack_pointer(16), P.__wbindgen_free(e, t, 1);
		}
	}
	innerBBox() {
		let e = P.resvg_innerBBox(this.__wbg_ptr);
		return e === 0 ? void 0 : dt.__wrap(e);
	}
	getBBox() {
		let e = P.resvg_getBBox(this.__wbg_ptr);
		return e === 0 ? void 0 : dt.__wrap(e);
	}
	cropByBBox(e) {
		lt(e, dt), P.resvg_cropByBBox(this.__wbg_ptr, e.__wbg_ptr);
	}
	imagesToResolve() {
		try {
			let n = P.__wbindgen_add_to_stack_pointer(-16);
			P.resvg_imagesToResolve(n, this.__wbg_ptr);
			var e = G()[n / 4 + 0], t = G()[n / 4 + 1];
			if (G()[n / 4 + 2]) throw z(t);
			return z(e);
		} finally {
			P.__wbindgen_add_to_stack_pointer(16);
		}
	}
	resolveImage(e, t) {
		try {
			let r = P.__wbindgen_add_to_stack_pointer(-16), i = ot(e, P.__wbindgen_malloc, P.__wbindgen_realloc), a = B;
			P.resvg_resolveImage(r, this.__wbg_ptr, i, a, L(t));
			var n = G()[r / 4 + 0];
			if (G()[r / 4 + 1]) throw z(n);
		} finally {
			P.__wbindgen_add_to_stack_pointer(16);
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
		return L(Error(K(e, t)));
	}, e.wbg.__wbindgen_memory = function() {
		return L(P.memory);
	}, e.wbg.__wbg_buffer_12d079cc21e14bdb = function(e) {
		return L(R(e).buffer);
	}, e.wbg.__wbg_newwithbyteoffsetandlength_aa4a17c33a06e5cb = function(e, t, n) {
		return L(new Uint8Array(R(e), t >>> 0, n >>> 0));
	}, e.wbg.__wbindgen_object_drop_ref = function(e) {
		z(e);
	}, e.wbg.__wbg_new_63b92bc8671ed464 = function(e) {
		return L(new Uint8Array(R(e)));
	}, e.wbg.__wbg_values_839f3396d5aac002 = function(e) {
		return L(R(e).values());
	}, e.wbg.__wbg_next_196c84450b364254 = function() {
		return function(e, t) {
			try {
				return e.apply(this, t);
			} catch (e) {
				P.__wbindgen_exn_store(L(e));
			}
		}(function(e) {
			return L(R(e).next());
		}, arguments);
	}, e.wbg.__wbg_done_298b57d23c0fc80c = function(e) {
		return R(e).done;
	}, e.wbg.__wbg_value_d93c65011f51a456 = function(e) {
		return L(R(e).value);
	}, e.wbg.__wbg_instanceof_Uint8Array_2b3bbecd033d19f6 = function(e) {
		let t;
		try {
			t = R(e) instanceof Uint8Array;
		} catch {
			t = !1;
		}
		return t;
	}, e.wbg.__wbindgen_string_get = function(e, t) {
		let n = R(t), r = typeof n == "string" ? n : void 0;
		var i = st(r) ? 0 : ot(r, P.__wbindgen_malloc, P.__wbindgen_realloc), a = B;
		G()[e / 4 + 1] = a, G()[e / 4 + 0] = i;
	}, e.wbg.__wbg_new_16b304a2cfa7ff4a = function() {
		return L([]);
	}, e.wbg.__wbindgen_string_new = function(e, t) {
		return L(K(e, t));
	}, e.wbg.__wbg_push_a5b05aedc7234f9f = function(e, t) {
		return R(e).push(R(t));
	}, e.wbg.__wbg_length_c20a40f15020d68a = function(e) {
		return R(e).length;
	}, e.wbg.__wbg_set_a47bac70306a19a7 = function(e, t, n) {
		R(e).set(R(t), n >>> 0);
	}, e.wbg.__wbindgen_throw = function(e, t) {
		throw Error(K(e, t));
	}, e;
}
async function sn(e) {
	if (P !== void 0) return P;
	e === void 0 && (e = new URL("index_bg.wasm", void 0));
	let t = on();
	(typeof e == "string" || typeof Request == "function" && e instanceof Request || typeof URL == "function" && e instanceof URL) && (e = fetch(e));
	let { instance: n, module: r } = await an(await e, t);
	return function(e, t) {
		return P = e.exports, sn.__wbindgen_wasm_module = t, V = W = null, P;
	}(n, r);
}
var cn = sn, ln = !1, un = async (e) => {
	if (ln) throw Error("Already initialized. The `initWasm()` function can be used only once.");
	await cn(await e), ln = !0;
}, dn = class extends rn {
	constructor(e, t) {
		if (!ln) throw Error("Wasm has not been initialized. Call `initWasm()` function.");
		let n = t?.font;
		if (n && er(n)) {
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
function er(e) {
	return Object.prototype.hasOwnProperty.call(e, "fontBuffers");
}
// node_modules/image-size/dist/esm/types/bmp.js
var tr = {
	validate: (e) => e.is(0, "BM"),
	calculate: (e) => ({
		height: Math.abs(e.i32le(22)),
		width: e.u32le(18)
	})
}, nr = 1, rr = 6, ir = 16;
function ar(e, t) {
	let n = e.u8(t);
	return n === 0 ? 256 : n;
}
function or(e, t) {
	let n = rr + t * ir;
	return {
		height: ar(e, n + 1),
		width: ar(e, n)
	};
}
var sr = {
	validate(e) {
		let t = e.u16le(0), n = e.u16le(4);
		return t !== 0 || n === 0 ? !1 : e.u16le(2) === nr;
	},
	calculate(e) {
		let t = e.u16le(4);
		if (rr + t * ir > e.byteLength) throw TypeError("Invalid ICO");
		let n = or(e, 0);
		if (t === 1) return n;
		let r = [];
		for (let n = 0; n < t; n += 1) r.push(or(e, n));
		return {
			width: n.width,
			height: n.height,
			images: r
		};
	}
}, cr = 2, lr = {
	validate(e) {
		let t = e.u16le(0), n = e.u16le(4);
		return t !== 0 || n === 0 ? !1 : e.u16le(2) === cr;
	},
	calculate: (e) => sr.calculate(e)
}, ur = {
	validate: (e) => e.u32le(0) === 542327876,
	calculate: (e) => ({
		height: e.u32le(12),
		width: e.u32le(16)
	})
}, dr = {
	validate: (e) => e.is(0, "GIF8") && (e.u8(4) === 55 || e.u8(4) === 57) && e.u8(5) === 97,
	calculate: (e) => ({
		height: e.u16le(8),
		width: e.u16le(6)
	})
}, ei = 8, ti = 16, ni = (e) => e.charCodeAt(0) << 24 | e.charCodeAt(1) << 16 | e.charCodeAt(2) << 8 | e.charCodeAt(3);
function ri(e, t, n) {
	let r = e.byteLength - t;
	if (r < ei) return;
	let i = e.u32be(t), a;
	if (i === 1) {
		if (r < ti) return;
		let n = e.u64be(t + 8);
		if (n < BigInt(ti) || n > BigInt(r)) return;
		a = Number(n);
	} else a = i === 0 ? r : i;
	if (!(r < a)) return {
		offset: t,
		size: a,
		matches: e.u32be(t + 4) === n
	};
}
function q(e, t, n) {
	let r = ni(t), i = n;
	for (; i < e.byteLength && !(e.byteLength - i < ei);) {
		let n = ri(e, i, r);
		if (!n) break;
		if (n.matches) return {
			name: t,
			offset: n.offset,
			size: n.size
		};
		i += Math.max(n.size, ei);
	}
}
// node_modules/image-size/dist/esm/types/heif.js
var ii = new Map(Object.keys({
	avif: "avif",
	avis: "avif",
	mif1: "heif",
	msf1: "heif",
	heic: "heic",
	heix: "heic",
	hevc: "heic",
	hevx: "heic"
}).map((e) => [ni(e), e])), ai = (e, t, n, r) => {
	if (t.size < 40) return;
	let i = e.u32be(t.offset + 8), a = e.u32be(t.offset + 12), o = e.u32be(t.offset + 16), s = e.u32be(t.offset + 20);
	if (a === 0 || s === 0) return;
	let c = Math.round(i / a), l = Math.round(o / s);
	if (!(c <= 0 || l <= 0) && !(c > n || l > r)) return {
		width: c,
		height: l
	};
}, oi = (e, t) => {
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
}, si = (e, t) => {
	if (t) for (let n of e) {
		let e = t.get(n);
		if (e !== void 0) return e;
	}
}, ci = (e, t, n, r) => {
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
}, li = (e) => {
	let t = /* @__PURE__ */ new Map();
	if (e) for (let n of e.values()) for (let e of n) t.has(e) || t.set(e, n);
	return (e) => t.get(e);
}, ui = (e, t) => {
	e.length > 0 && !e[e.length - 1] && (e[e.length - 1] = t);
}, di = {
	validate(e) {
		if (!e.is(4, "ftyp")) return !1;
		let t = q(e, "ftyp", 0);
		return t ? ii.has(e.u32be(t.offset + 8)) : !1;
	},
	calculate(e) {
		let t = q(e, "meta", 0), n = t && q(e, "iprp", t.offset + 12), r = n && q(e, "ipco", n.offset + 8);
		if (!r) throw TypeError("Invalid HEIF, no ipco box found");
		let i = ii.get(e.u32be(8)), a = [], o = [], s = [], c = [], l = /* @__PURE__ */ new Map(), u = 1, d = r.offset + 8, f = r.offset + r.size, p, m, h, g, _ = 1;
		for (; d + 8 <= f;) {
			let t = e.u32be(d);
			if (t < 8 || d + t > f) break;
			if (e.is(d + 4, "ispe")) {
				if (t < 20) throw TypeError("Invalid HEIF");
				let n = e.u32be(d + 12), r = e.u32be(d + 16);
				u = oi(p, m);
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
				l.set(_, e), ui(c, e);
			} else if (e.is(d + 4, "irot")) {
				let t = e.u8(d + 8) & 3;
				p = t, (h ||= /* @__PURE__ */ new Map()).set(_, t);
			} else if (e.is(d + 4, "imir")) {
				let t = e.u8(d + 8) & 1;
				m = t, (g ||= /* @__PURE__ */ new Map()).set(_, t);
			}
			_++, d += t;
		}
		let v = ci(e, t, n, r), y = li(v), b = t && q(e, "pitm", t.offset + 12), x = b ? e.u8(b.offset + 8) === 0 ? e.u16be(b.offset + 12) : e.u32be(b.offset + 12) : void 0, S = x === void 0 ? void 0 : v?.get(x);
		for (let t = 0; t < a.length; t++) {
			let n = y(s[t]), r = n ? si(n, l) : c[t], i = o[t];
			a[t] = r ? ai(e, r, i.width, i.height) ?? i : i;
		}
		if (S) {
			let e = si(S, h), t = si(S, g);
			(e !== void 0 || t !== void 0) && (u = oi(e, t));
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
}, ea = 8, ta = 4, na = 4, ra = new Map(Object.entries({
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
}).map(([e, t]) => [ni(e), {
	size: t,
	type: e
}])), ia = {
	validate: (e) => e.is(0, "icns"),
	calculate(e) {
		let t = e.u32be(ta), n = ea, r = [];
		for (; n < t && n < e.byteLength;) {
			let t = n + na;
			if (t + 4 > e.byteLength) throw TypeError("Invalid ICNS");
			let i = e.u32be(t);
			if (i < 8) throw TypeError("Invalid ICNS");
			let a = ra.get(e.u32be(n));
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
}, aa = {
	validate: (e) => e.u32be(0) === 0xff4fff51,
	calculate: (e) => ({
		height: e.u32be(12),
		width: e.u32be(8)
	})
}, oa = {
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
}, sa = { ORIENTATION: 274 }, ca = {
	BYTE: 1,
	ASCII: 2,
	SHORT: 3,
	LONG: 4,
	RATIONAL: 5
}, la = (e, t = 0, n = Object.values(sa)) => {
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
		(c === ca.SHORT || c === ca.LONG) && e.getUint32(i + 4, r) === 1 && (s[a] = c === ca.SHORT ? e.getUint16(i + 8, r) : e.getUint32(i + 8, r));
	}
	return {
		byteOrder: r ? "little-endian" : "big-endian",
		tags: s
	};
}, ua = (e, t = 0) => la(e, t)?.tags[sa.ORIENTATION], da = new TextDecoder(), eo = class e extends DataView {
	static from(t) {
		return new e(t.buffer, t.byteOffset, t.length);
	}
	bytes() {
		return new Uint8Array(this.buffer, this.byteOffset, this.byteLength);
	}
	utf8(e = 0, t = this.byteLength) {
		let n = Math.max(0, Math.min(e, this.byteLength)), r = Math.max(0, Math.min(t, this.byteLength) - n);
		return da.decode(new DataView(this.buffer, this.byteOffset + n, r));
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
}, to = "Exif", no = 2, ro = 6, io = 19789, ao = 18761;
function oo(e, t, n) {
	let r = new eo(e.buffer, e.byteOffset + t + no, n - no), i = r.u16be(ro);
	if (i === io || i === ao) return ua(r, ro);
}
var so = {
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
				if (e.is(n + 2, to) && (r = oo(e, n, t)), (i = e.u8(n + t + 1)) === 192 || i === 193 || i === 194) {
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
}, co = class {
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
function lo(e, t) {
	if (t) return 8 * (1 + e.getBits(5));
	let n = [
		9,
		13,
		18,
		30
	][e.getBits(2)];
	return 1 + e.getBits(n);
}
function uo(e, t, n, r) {
	return t && n === 0 ? 8 * (1 + e.getBits(5)) : n === 0 ? lo(e, !1) : Math.floor(r * [
		1,
		1.2,
		4 / 3,
		1.5,
		16 / 9,
		5 / 4,
		2
	][n - 1]);
}
var es = {
	validate: (e) => e.u8(0) === 255 && e.u8(1) === 10,
	calculate(e) {
		let t = new co(e.bytes(), "little-endian"), n = t.getBits(1) === 1, r = lo(t, n);
		return {
			width: uo(t, n, t.getBits(3), r),
			height: r
		};
	}
}, ts = 16;
function ns(e) {
	let t, n = 0, r = 0;
	for (; r < e.byteLength;) {
		let i = q(e, "jxlp", r);
		if (!i) break;
		if (i.size < 12) throw TypeError("Invalid JXL");
		t ??= new Uint8Array(ts);
		let a = Math.min(i.size - 12, t.length - n);
		if (t.set(new Uint8Array(e.buffer, e.byteOffset + i.offset + 12, a), n), (n += a) === ts) break;
		r = i.offset + i.size;
	}
	if (t) return t.subarray(0, n);
}
var rs = {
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
			}(e, t.offset + 8, t.offset + t.size) : ns(e);
		}(e);
		if (t) return es.calculate(eo.from(t));
		throw TypeError("Invalid JXL");
	}
}, is = {
	WIDTH: 48256,
	HEIGHT: 48257
}, as = 12, os = {
	validate: (e) => e.u32be(0) === 0x4949bc01,
	calculate(e) {
		let t = e.u32le(4), n = e.u16le(t), r = 0, i = 0;
		for (let a = 0; a < n; a++) {
			let n = t + 2 + a * as, o = e.u16le(n);
			o === is.WIDTH ? r = e.u32le(n + 8) : o === is.HEIGHT && (i = e.u32le(n + 8));
		}
		return {
			width: r,
			height: i
		};
	}
}, ss = {
	validate: (e) => e.is(1, "KTX 11") || e.is(1, "KTX 20"),
	calculate: (e) => {
		let t = e.u8(5) === 49 ? "ktx" : "ktx2", n = t === "ktx" ? 36 : 20;
		return {
			height: e.u32le(n + 4),
			width: e.u32le(n),
			type: t
		};
	}
}, cs = "PNG\r\n\n", ls = "IHDR", us = "eXIf", ds = "CgBI";
function ec(e) {
	let t = 8;
	for (; t + 8 < e.byteLength;) {
		let n = e.u32be(t);
		if (e.is(t + 4, us)) return t + 8;
		if (e.is(t + 4, "IDAT") || e.is(t + 4, "IEND")) return;
		t += 12 + n;
	}
}
var tc = {
	validate(e) {
		if (e.is(1, cs)) {
			if (!(e.is(12, ds) ? e.is(28, ls) : e.is(12, ls))) throw TypeError("Invalid PNG");
			return !0;
		}
		return !1;
	},
	calculate(e) {
		if (e.is(12, ds)) return {
			height: e.u32be(36),
			width: e.u32be(32)
		};
		let t = ec(e), n = t ? ua(e, t) : void 0;
		return {
			height: e.u32be(20),
			...n ? { orientation: n } : {},
			width: e.u32be(16)
		};
	}
}, nc = new Map(Object.entries({
	P1: "pbm/ascii",
	P2: "pgm/ascii",
	P3: "ppm/ascii",
	P4: "pbm",
	P5: "pgm",
	P6: "ppm",
	P7: "pam",
	PF: "pfm"
}).map(([e, t]) => [e.charCodeAt(0) * 256 + e.charCodeAt(1), t])), rc = (e) => e.byteLength < 2 ? -1 : e.u8(0) * 256 + e.u8(1), ic = 16, ac = (e) => e === 32 || e === 9 || e === 10 || e === 13, oc = (e) => e === 10 || e === 13, sc = {
	default: (e) => {
		let t = [], n = "", r = !1;
		for (let i = 2; i < e.byteLength && t.length < 2; i++) {
			let a = e.u8(i);
			r ? r = !oc(a) : a === 35 ? r = !0 : ac(a) ? n &&= (t.push(n), "") : n += String.fromCharCode(a);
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
			if (!oc(a)) n.length < ic ? n += String.fromCharCode(a) : r = !0;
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
}, cc = {
	validate: (e) => nc.has(rc(e)),
	calculate(e) {
		let t = nc.get(rc(e));
		return (t && sc[t] || sc.default)(e);
	}
}, lc = {
	validate: (e) => e.is(0, "8BPS"),
	calculate: (e) => ({
		height: e.u32be(14),
		width: e.u32be(18)
	})
}, uc = /<svg\s([^>"']|"[^"]*"|'[^']*')*>/, J = {
	height: /\sheight=(['"])([^%]+?)\1/,
	root: uc,
	viewbox: /\sviewBox=(['"])(.+?)\1/i,
	width: /\swidth=(['"])([^%]+?)\1/
}, dc = 2.54, el = {
	in: 96,
	cm: 96 / dc,
	em: 16,
	ex: 8,
	m: 96 / dc * 100,
	mm: 96 / dc / 10,
	pc: 96 / 72 / 12,
	pt: 96 / 72,
	px: 1
}, tl = RegExp(`^([0-9.]+(?:e\\d+)?)(${Object.keys(el).join("|")})?$`);
function Y(e) {
	let t = tl.exec(e);
	if (!t) return;
	let n = Number(t[1]) * (el[t[2]] || 1);
	return Number.isFinite(n) ? Math.round(n) : void 0;
}
function nl(e) {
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
var rl = {
	validate: (e) => uc.test(e.utf8(0, 1e3)),
	calculate(e) {
		let t = e.utf8().match(J.root);
		if (t) {
			let e = nl(t[0]);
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
}, il = /* @__PURE__ */ new Set([
	1,
	2,
	3,
	9,
	10,
	11
]), al = /* @__PURE__ */ new Set([1, 9]), ol = /* @__PURE__ */ new Set([
	8,
	15,
	16,
	24,
	32
]), sl = (e) => e <= 1, cl = (e) => il.has(e), ll = (e) => al.has(e), ul = (e, t) => t === (e === 1), dl = (e) => e.u16le(3) !== 0 || e.u16le(5) !== 0 || e.u8(7) !== 0, eu = (e) => ol.has(e), tu = {
	validate(e) {
		let t = e.u8(1);
		if (!sl(t)) return !1;
		let n = e.u8(2);
		if (!cl(n)) return !1;
		let r = ll(n);
		return !ul(t, r) || !r && dl(e) ? !1 : eu(e.u8(16));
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
function nu(e, t, n, r) {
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
function ru(e, t, { isBigEndian: n, isBigTiff: r }) {
	let i = {}, a = r ? X.ENTRY_SIZE.BIG : X.ENTRY_SIZE.STANDARD, o = r ? 12 : 8, s = !n;
	for (let n = t; n + a < e.byteLength; n += a) {
		let t = e.getUint16(n, s), a = e.getUint16(n + 2, s), c = r ? Number(e.getBigUint64(n + 4, s)) : e.getUint32(n + 4, s);
		if (t === 0) break;
		c === 1 && (a === X.TYPE.SHORT || a === X.TYPE.LONG || r && a === X.TYPE.LONG8) && (i[t] = nu(e, a, n + o, s));
	}
	return i;
}
var iu = /* @__PURE__ */ new Set([
	0x49492a00,
	0x4d4d002a,
	0x49492b00,
	0x4d4d002b
]);
function au(e) {
	return {
		height: 1 + ((e.u8(24) & 15) << 10 | e.u8(23) << 2 | (e.u8(22) & 192) >> 6),
		width: 1 + ((e.u8(22) & 63) << 8 | e.u8(21))
	};
}
// node_modules/image-size/dist/esm/types/index.js
var ou = /* @__PURE__ */ new Map([
	["bmp", tr],
	["cur", lr],
	["dds", ur],
	["gif", dr],
	["heif", di],
	["icns", ia],
	["ico", sr],
	["j2c", aa],
	["jp2", oa],
	["jpg", so],
	["jxl", rs],
	["jxl-stream", es],
	["jxr", os],
	["ktx", ss],
	["png", tc],
	["pnm", cc],
	["psd", lc],
	["svg", rl],
	["tga", tu],
	["tiff", {
		validate: (e) => iu.has(e.u32be(0)),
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
			let r = n.isBigTiff ? X.COUNT_SIZE.BIG : X.COUNT_SIZE.STANDARD, i = !n.isBigEndian, a = ru(e, (n.isBigTiff ? Number(e.getBigUint64(8, i)) : e.getUint32(4, i)) + r, n), o = {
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
			if (e.is(12, "VP8L") && t) return au(e);
			throw TypeError("Invalid WebP");
		}
	}]
]), su = Array.from(ou.keys()), cu = /* @__PURE__ */ new Map([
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
function lu(e) {
	let t = e.byteLength > 0 ? e.u8(0) : -1, n = cu.get(t), r = (t) => {
		try {
			return !!ou.get(t)?.validate(e);
		} catch (e) {
			if (e instanceof RangeError) return !1;
			throw e;
		}
	};
	return n?.find(r) || su.find(r);
}
// node_modules/image-size/dist/esm/lookup.js
var uu = { disabledTypes: [] };
function du(e) {
	let t = eo.from(e), n = lu(t);
	if (n !== void 0) {
		if (uu.disabledTypes.indexOf(n) > -1) throw TypeError(`disabled file type: ${n}`);
		let e;
		try {
			e = ou.get(n)?.calculate(t);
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
}, ed = {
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
	return `<path d="${ed[e]}" ${t}/>`;
}
var td = [
	"回复",
	"转帖",
	"喜欢",
	"收藏"
];
function nd(e) {
	let t = new Map(e.stats), n = td.flatMap((e) => {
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
function rd(e, n, r, i) {
	let a = e / 720, o = Math.floor(Math.min(n, 32e3 / a, Math.sqrt(16e6 / a)));
	for (; o > 0;) {
		r.throwIfAborted();
		let e = i(o);
		r.throwIfAborted();
		let n = (e.length - e.indexOf(",") - 1) * 3 / 4 - (e.endsWith("==") ? 2 : +!!e.endsWith("="));
		if (n <= 8388608) return e;
		o = Math.floor(o * .9 * Math.sqrt(t / n));
	}
	throw new x("内容过长，无法生成符合附件大小限制的长图。");
}
// src/render.ts
var id, $ = [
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
], ad = (e) => e.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"), od = /[（《「『【“‘(\[]/u, sd = /[，。、；：！？”’）》」』】…,.!?;:%)\]]/u, cd = /[a-zA-Z0-9_]/;
function ld(e, t, n) {
	let r = [];
	for (let i of e.replaceAll("	", "    ").split(/\r?\n/)) {
		let e = ne(i);
		e.length || r.push("");
		let a = 0;
		for (; a < e.length;) {
			let i = a, o = 0, s = a;
			for (; i < e.length;) {
				let r = e[i], c = e[i - 1];
				if (!c || od.test(c) || sd.test(r) || /\s/.test(r) || cd.test(c) && cd.test(r) || (s = i), (o += r.length > 1 ? 100 : $[r.codePointAt(0) - 32] ?? 100) * n > t * 97 && i > a) break;
				i++;
			}
			for (i < e.length && s > a && (i = s), r.push(e.slice(a, i).join("").trimEnd()), a = i; e[a] === " ";) a++;
		}
	}
	return r;
}
function ud(e, t, n, r, i, a = "start", o = !1) {
	return `<text x="${e}" y="${t}" font-size="${r}" fill="${i}" text-anchor="${a}" ${o ? `stroke="${i}" stroke-width="0.65"` : ""} xml:space="preserve">${ad(n)}</text>`;
}
function dd(e, t) {
	let n = {
		posts: e.posts.map(rt),
		missing: e.missing && N(e.missing)
	}, { text: r, muted: i } = Z, a = 0, o = /* @__PURE__ */ new Set(), s = /* @__PURE__ */ new Map();
	function c(e, t, n, r, i, a = "start", c = !1) {
		let l = te(n);
		for (let e of n) e.codePointAt(0) > 127 && o.add(e.codePointAt(0));
		if (!l.length) return ud(e, t, n, r, i, a, c);
		let u = a === "middle" ? e - r / 2 : e, d = "", f = 0;
		function p(e) {
			if (e) {
				d += ud(u, t, e, r, i, "start", c);
				for (let t of e) u += ($[t.codePointAt(0) - 32] ?? 100) * r / 100;
			}
		}
		for (let e of l) {
			p(n.slice(f, e.indices[0]));
			let i = re(e.url);
			if (i) {
				let n = "emoji-" + e.url;
				s.has(n) || s.set(n, "<g id=\"" + n + "\">" + i + "</g>"), d += "<use xlink:href=\"#" + n + "\" transform=\"translate(" + u + " " + (t - r * .85) + ") scale(" + r / 36 + ")\"/>", u += r;
			} else p(e.text);
			f = e.indices[1];
		}
		return p(n.slice(f)), d;
	}
	function l(e, t, n, r, i, o = !1) {
		let s = "clip" + a++, c = Math.min(o ? 12 : 26, r / 2, i / 2), l = `<rect x="${t}" y="${n}" width="${r}" height="${i}" rx="${c}"/>`, u = o ? "" : `<rect x="${t + .5}" y="${n + .5}" width="${r - 1}" height="${i - 1}" rx="${c - .5}" fill="none" stroke="${Z.border}" stroke-width="1"/>`;
		return `<defs><clipPath id="${s}">${l}</clipPath></defs>
      <g clip-path="url(#${s})"><image x="${t}" y="${n}" width="${r}" height="${i}" preserveAspectRatio="${o ? "xMidYMid slice" : "xMidYMid meet"}" xlink:href="${e}"/></g>${u}`;
	}
	function u(e, n, a, o = !1) {
		let s = o ? 18 : 23, d = a + s, f = 720 - 2 * d, p = o ? 56 : 82, m = o ? 35 : 54, h = e.name || e.handle || "X", g = t.get(e.avatar ?? ""), _ = "", v = n + s + (o ? 0 : 6);
		function y(e, t, n = r, i = 12) {
			let a = Math.round(t * 1.42);
			for (let r of ld(e, f, t)) r && (_ += c(d, v + t, r, t, n)), v += r ? a : Math.ceil(t * .7);
			v += i;
		}
		function b(e) {
			let n = t.get(e.url), r = !1;
			if (n && /^data:image\/(jpeg|png|gif);base64,/.test(n)) try {
				let e = du(Buffer.from(n.slice(n.indexOf(",") + 1), "base64"));
				if (e.height * e.width <= 2e7) {
					let t = Math.min(f / e.width, 3200 / e.height), i = Math.max(1, Math.round(e.width * t)), a = Math.max(1, Math.round(e.height * t));
					v += 8, _ += l(n, d + (f - i) / 2, v, i, a), v += a + 10, r = !0;
				}
			} catch {}
			let a = it(e, r);
			a && y(a, 17, i);
		}
		let x = v;
		_ += g ? l(g, d, v, p, p, !0) : `<rect x="${d}" y="${v}" width="${p}" height="${p}" rx="12" fill="${Z.border}"/>` + c(d + p / 2, v + p / 2 + 10, ne(h)[0], 30, r, "middle"), _ += `<g transform="translate(${d + f - m - 12} ${v + (p - m) / 2}) scale(${m / 24})">${Q("x")}</g>`;
		let S = d + p + 14, C = o ? 21 : 28, w = f - p - m - 50, T = ld(h + (e.verified ? " ✓" : ""), w, C), E = ld("@" + e.handle, w, C - 1), D = Math.round(C * 1.35);
		v += Math.max(0, (p - (T.length + E.length) * D) / 2);
		for (let e of T) _ += c(S, v + C, e, C, r, "start", !0), v += D;
		for (let e of E) _ += c(S, v + C - 1, e, C - 1, i), v += D;
		v = Math.max(v, x + p) + (o ? 12 : 18), e.replyingTo && (_ += `<g transform="translate(${d} ${v + 3}) scale(0.75)">${Q("replyTo")}</g>`, _ += c(d + 24, v + 18, "@" + e.replyingTo, 18, i), v += 38);
		for (let t of e.blocks) if ("pictures" in t) t.pictures.forEach(b);
		else {
			let e = t.style === "heading" || t.style === "title" ? 30 : t.style === "aside" ? 18 : o ? 22 : 26;
			y(t.text, e, t.style === "aside" ? i : r);
		}
		if (e.quote) {
			let t = u(e.quote, v + 8, d, !0);
			_ += t.svg, v = t.bottom + 10;
		}
		let { metrics: O, info: k, extra: A } = nd(e);
		if (O.length) {
			v += o ? 6 : 14;
			let e = o ? 24 : 32, t = o ? 19 : 25, n = o ? 8 : 11, i = O.map(({ key: r, count: i }) => {
				let a = Array.from(i).reduce((e, n) => e + ($[n.charCodeAt(0) - 32] ?? 100) * t / 100, 0);
				return {
					key: r,
					count: i,
					width: e + n + a
				};
			}), a = i.reduce((e, t) => e + t.width, 0), s = Math.min(1, f / (a + 18 * (i.length - 1))), l = (f / s - a) / Math.max(1, i.length - 1), u = 0;
			_ += `<g transform="translate(${d} ${v}) scale(${s})">`;
			for (let a of i) _ += `<g transform="translate(${u} 0) scale(${e / 24})">${Q(a.key)}</g>`, _ += c(u + e + n, (e + t * .72) / 2, a.count, t, a.key === "喜欢" ? Z.like : r), u += a.width + l;
			_ += "</g>", v += Math.ceil(s * e) + 12;
		}
		let j = o ? 13 : 14;
		if (y(k, j, i, 0), A.length) {
			let e = A.reduce((e, t) => e + 36 + t.count.length * 8, 0) - 14;
			Array.from(k).reduce((e, t) => e + ($[t.charCodeAt(0) - 32] ?? 100) * j / 100, 0) + e + 12 > f && (v += 21);
			let t = d + f - e;
			for (let e of A) _ += `<g transform="translate(${t} ${v - 19}) scale(${17 / 24})">${Q(e.key)}</g>`, _ += c(t + 22, v - 6, e.count, 14, i), t += 36 + e.count.length * 8;
		}
		let M = v + s - 4;
		return {
			svg: `<rect x="${a}" y="${n}" width="${720 - a * 2}" height="${M - n}" rx="${o ? 22 : 30}" fill="${o ? Z.inset : Z.panel}" stroke="${Z.border}" stroke-width="2"/>${_}`,
			bottom: M
		};
	}
	let d = 20, f = "";
	n.missing && (f += c(24, d + 17, "更早的上文未展开 · x.com/i/status/" + n.missing, 17, i), d += 36);
	for (let e of n.posts) {
		let t = u(e, d, 20);
		f += t.svg, d = t.bottom + 20;
	}
	let p = Math.ceil(d);
	return {
		svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="720" height="${p}">
    <defs>${Array.from(s.values()).join("")}</defs>
    <rect width="720" height="${p}" fill="${Z.canvas}"/>${f}</svg>`,
		height: p,
		points: o
	};
}
async function ef(e, t, n, r) {
	n.throwIfAborted(), await (id ??= un(A("resvg.wasm.gz"))), n.throwIfAborted();
	let { svg: i, height: a, points: o } = dd(e, t), s = le(o, r);
	return rd(a, 1080, n, (e) => {
		let t = new dn(i, {
			font: s,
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
function tf(e) {
	let t = e.segments?.map((e) => e.type === "text" ? e.text : " ").join("") ?? e.text, n = /* @__PURE__ */ new Map();
	for (let [e, r] of t.matchAll(w)) r && !n.has(r) && n.set(r, e.replace(/[.:?]+$/, ""));
	return n;
}
function nf(e) {
	return [...tf(e).keys()];
}
function rf(e, t, n, r) {
	let i = String(e ?? "").trim();
	if (!i) return t;
	let a = Number(i);
	if (!/^\d+$/.test(i) || a < 1 || a > n) throw Error(`${r}需填写 1 至 ${n} 的整数`);
	return a;
}
var af = {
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
		let t = ue(e), { values: n } = e, r = rf(n.depth, 12, 40, "回复链最多显示帖数"), i = rf(n.maxLinks, 3, 10, "每条消息最多处理的链接数"), a = Promise.resolve();
		e.action("test-render", async (n, r) => {
			let i = AbortSignal.any([
				e.signal,
				r,
				AbortSignal.timeout(15e3)
			]), o = a.then(async () => {
				let e = await ef({ posts: [{
					id: "1",
					handle: "test",
					name: "渲染自检",
					verified: !1,
					date: "",
					blocks: [{ text: "简繁體 · 日本語 · 한글 · Pi Bot 👩🏽‍💻 🇯🇵" }],
					stats: []
				}] }, /* @__PURE__ */ new Map(), i, t), n = Buffer.from(e.slice(e.indexOf(",") + 1), "base64");
				if (n.readUInt32BE(0) !== 0x89504e47) throw new x("无效的卡片图片");
				return {
					ok: !0,
					pages: 1,
					bytes: n.length
				};
			});
			return a = o.then(() => {}, () => {}), o;
		}), e.on("bot.message", async (o, s) => {
			let l = [...tf(o)].slice(0, i);
			if (!l.length) return;
			let u = AbortSignal.any([e.signal, s.signal]), d = a.then(async () => {
				for (let [i, a] of l) {
					if (u.aborted) return;
					let s = AbortSignal.any([u, AbortSignal.timeout(9e4)]);
					try {
						let l = await v(i, (t) => T(e.fetch, n, t, s, t === i ? a : void 0), r, s), u = await ef(l, await D(e.fetch, l, s), s, t);
						s.throwIfAborted();
						let d = N(i).replaceAll("*", "_");
						await o.reply([c.image(u, `x-${d}.png`)], { quote: !0 });
					} catch (e) {
						if (u.aborted) return;
						let t = e instanceof x ? e.message : s.aborted ? "处理超时。" : "获取或发送图片失败。";
						await o.reply("X 卡片 · " + t, { quote: !0 });
					}
				}
			});
			a = d.catch(() => {}), await d;
		}), e.dispose(() => a);
	}
};
export { af as default, nf as links };
