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
// node_modules/@takumi-rs/helpers/dist/emoji-set-BziaS9WB.mjs
var te = {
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
function D(e) {
	return URL.canParse(e) && new URL(e).href === e && Object.values(te).some(({ base: t }) => e.startsWith(t));
}
new Intl.Segmenter("en", { granularity: "grapheme" });
// node_modules/@takumi-rs/helpers/dist/images-LpDJoQkV.mjs
var O = class {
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
}, ne = /* @__PURE__ */ new Set([
	301,
	302,
	303,
	307,
	308
]), k = /* @__PURE__ */ new Set([
	408,
	429,
	500,
	502,
	503,
	504
]), A = 33554432;
async function j(e, t = {}) {
	return (await M(e, t)).response;
}
async function M(e, t) {
	return new re(e, t).send();
}
var re = class e {
	url;
	allowUrl;
	fetchImpl;
	init;
	constructor(e, t) {
		if (t.allowUrl && !t.allowUrl(e)) throw Error(`URL blocked by allowUrl policy: ${e}`);
		this.url = e, this.allowUrl = t.allowUrl, this.fetchImpl = t.fetch ?? globalThis.fetch, this.init = {
			...t.init,
			signal: new O(t, t.init?.signal).signal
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
				let a = await this.fetchImpl.call(void 0, e, t);
				if (t.signal?.throwIfAborted(), !r || n === 2 || !k.has(a.status)) return a;
				let o = a.headers.get("retry-after");
				if (o !== null) {
					let e = Number(o), t = Number.isFinite(e) ? e * 1e3 : Date.parse(o) - Date.now();
					Number.isFinite(t) && (i = Math.max(i, t));
				}
				if (i > 1e3) return a;
				a.body?.cancel().catch(() => {});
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
		for (let i = 0; i < 5; i++) {
			let i = await this.attempt(n, r), a = i.headers.get("location");
			if (!ne.has(i.status) || a === null) return {
				response: i,
				url: n
			};
			await i.body?.cancel().catch(() => {});
			let o = new URL(a, n);
			if (!t(o.href)) throw Error(`URL blocked by allowUrl policy: ${o.href}`);
			if (o.protocol !== "https:" && o.protocol !== "http:" || o.username || o.password) throw Error(`Invalid redirect URL: ${o.href}`);
			r = e.redirectInit(r, i.status, n, o), n = o.href;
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
async function N(e, t) {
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
var ie = class {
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
}, ae = /* @__PURE__ */ new WeakMap();
function P(e = globalThis.fetch) {
	let t = ae.get(e);
	return t || (t = new ie(), ae.set(e, t)), t;
}
async function oe(e, t, n, r) {
	if (t.allowUrl && !t.allowUrl(e)) throw Error(`URL blocked by allowUrl policy: ${e}`);
	t.signal?.throwIfAborted();
	let i = n.get(e);
	if (i && (!t.allowUrl || t.allowUrl(i.url))) {
		if (i.bytes.byteLength > r) throw Error(`Response exceeds ${r} bytes`);
		return i.bytes;
	}
	let a = await M(e, t), o = await N(a.response, r);
	return n.set(e, {
		bytes: o,
		url: a.url
	}), o;
}
function se(e, t, n = A) {
	let r = t.maxBytes ?? n;
	return t.store ? oe(e, t, t.store, r) : j(e, t).then((e) => N(e, r));
}
function ce(e, { optional: t, ...n } = {}) {
	return {
		key: e,
		...t ? { optional: t } : {},
		data: () => se(e, {
			...n,
			store: P(n.fetch)
		})
	};
}
var le = /* @__PURE__ */ new WeakMap();
async function ue(e, t, n) {
	if (t.allowUrl && !t.allowUrl(e)) throw Error(`URL blocked by allowUrl policy: ${e}`);
	let r = t.maxBytes ?? 33554432, i = n.get(e);
	if (i) {
		let n = await new O(t).waitFor(i);
		if (t.allowUrl && !t.allowUrl(le.get(i) ?? e)) return se(e, t);
		if (n.byteLength > r) throw Error(`Response exceeds ${r} bytes`);
		return n;
	}
	let a = M(e, t).then((e) => (le.set(a, e.url), N(e.response, r)));
	return n.set(e, a), a.catch((t) => {
		throw n.delete(e), t;
	});
}
function de(e, { store: t, fetch: n }) {
	return t === void 0 ? D(e) ? P(n) : null : t;
}
function et(e, t) {
	return D(e) || (t?.has(e) ?? !1);
}
async function tt({ throwOnError: e = !0, ...t }) {
	if (!e) return (await rt(t)).images;
	let { provided: n, tasks: r } = it(t), i = nt(r.filter(({ src: e }) => et(e, t.graphemeImages))), a = await Promise.all(r.filter(({ src: e }) => !et(e, t.graphemeImages)).map(({ fetched: e }) => e)), o = await i;
	return t.signal?.throwIfAborted(), [
		...n,
		...a,
		...o
	];
}
async function nt(e) {
	return (await Promise.allSettled(e.map(({ fetched: e }) => e))).flatMap((e) => e.status === "fulfilled" ? [e.value] : []);
}
async function rt(e) {
	let { provided: t, tasks: n } = it(e), r = await Promise.all(n.map(({ src: e, fetched: t }) => t.then((e) => ({ image: e }), (t) => ({ failure: {
		src: e,
		error: t
	} }))));
	return e.signal?.throwIfAborted(), {
		images: [...t, ...r.flatMap((e) => "image" in e ? e.image : [])],
		failed: r.flatMap((t) => "failure" in t && !et(t.failure.src, e.graphemeImages) ? t.failure : [])
	};
}
function it({ urls: e = [], sources: t = [], fetchCache: n, store: r, fetch: i, timeout: a, signal: o, maxBytes: s, allowUrl: c }) {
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
			fetched: (n ? ue(e, d, n) : se(e, {
				...d,
				store: de(e, {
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
// node_modules/@takumi-rs/wasm/dist/export.mjs
var at = class {
	__destroy_into_raw() {
		let e = this.__wbg_ptr;
		return this.__wbg_ptr = 0, st.unregister(this), e;
	}
	free() {
		let e = this.__destroy_into_raw();
		G.__wbg_renderer_free(e, 0);
	}
	animationNeeds(e, t) {
		let n = G.renderer_animationNeeds(this.__wbg_ptr, e, V(t) ? 0 : F(t));
		if (n[2]) throw U(n[1]);
		return U(n[0]);
	}
	cacheFontFile(e, t, n) {
		let r = +(V(n) ? 2 ** 53 - 1 : n >>> 0), i, a, o, s;
		try {
			i = H(e, G.__wbindgen_malloc, G.__wbindgen_realloc), a = W, o = dt(t, G.__wbindgen_malloc), s = W;
		} catch (e) {
			throw o && G.__wbindgen_free(o, +s, 1), i && G.__wbindgen_free(i, +a, 1), e;
		}
		let c = G.renderer_cacheFontFile(this.__wbg_ptr, i, a, o, s, r);
		if (c[1]) throw U(c[0]);
	}
	cacheFont(e, t, n) {
		let r = +(V(n) ? 2 ** 53 - 1 : n >>> 0), i = H(t, G.__wbindgen_malloc, G.__wbindgen_realloc), a = W, o = G.renderer_cacheFont(this.__wbg_ptr, e, i, a, r);
		if (o[2]) throw U(o[1]);
		return U(o[0]);
	}
	cacheStats() {
		let e = G.renderer_cacheStats(this.__wbg_ptr);
		if (e[2]) throw U(e[1]);
		return U(e[0]);
	}
	cachedFontFile(e, t) {
		let n = +t, r = H(e, G.__wbindgen_malloc, G.__wbindgen_realloc), i = W;
		return G.renderer_cachedFontFile(this.__wbg_ptr, r, i, n) !== 0;
	}
	cachedFonts(e, t, n) {
		let r = +t, i = +(V(n) ? 2 ** 53 - 1 : n >>> 0), a = H(e, G.__wbindgen_malloc, G.__wbindgen_realloc), o = W, s = G.renderer_cachedFonts(this.__wbg_ptr, a, o, r, i);
		if (s[2]) throw U(s[1]);
		return U(s[0]);
	}
	clearFonts() {
		let e = G.renderer_clearFonts(this.__wbg_ptr);
		if (e[1]) throw U(e[0]);
	}
	dropFonts(e) {
		let t = en(e, G.__wbindgen_malloc), n = W, r = G.renderer_dropFonts(this.__wbg_ptr, t, n);
		var i = ct(r[0], r[1]);
		return G.__wbindgen_free(r[0], r[1] * 4, 4), i;
	}
	leaseFonts() {
		return G.renderer_leaseFonts(this.__wbg_ptr) >>> 0;
	}
	measure(e, t) {
		let n = G.renderer_measure(this.__wbg_ptr, e, V(t) ? 0 : F(t));
		if (n[2]) throw U(n[1]);
		return U(n[0]);
	}
	needs(e, t, n) {
		let r = G.renderer_needs(this.__wbg_ptr, e, V(t) ? 0 : F(t), V(n) ? 0 : F(n));
		if (r[2]) throw U(r[1]);
		return U(r[0]);
	}
	constructor(e) {
		let t = G.renderer_new(V(e) ? 0 : F(e));
		if (t[2]) throw U(t[1]);
		return this.__wbg_ptr = t[0], st.register(this, this.__wbg_ptr, this), this;
	}
	registerFont(e, t) {
		var n = V(t) ? 0 : H(t, G.__wbindgen_malloc, G.__wbindgen_realloc), r = W;
		let i = G.renderer_registerFont(this.__wbg_ptr, e, n, r);
		if (i[2]) throw U(i[1]);
		return U(i[0]);
	}
	releaseFonts(e) {
		G.renderer_releaseFonts(this.__wbg_ptr, e);
	}
	renderAnimation(e) {
		let t = G.renderer_renderAnimation(this.__wbg_ptr, e);
		if (t[3]) throw U(t[2]);
		var n = lt(t[0], t[1]).slice();
		return G.__wbindgen_free(t[0], +t[1], 1), n;
	}
	renderAsDataUrl(e, t) {
		let n, r;
		try {
			let o = G.renderer_renderAsDataUrl(this.__wbg_ptr, e, t);
			var i = o[0], a = o[1];
			if (o[3]) throw a = i = 0, U(o[2]);
			return n = i, r = a, R(i, a);
		} finally {
			G.__wbindgen_free(n, r, 1);
		}
	}
	renderSvg(e, t) {
		let n, r;
		try {
			let o = G.renderer_renderSvg(this.__wbg_ptr, e, V(t) ? 0 : F(t));
			var i = o[0], a = o[1];
			if (o[3]) throw a = i = 0, U(o[2]);
			return n = i, r = a, R(i, a);
		} finally {
			G.__wbindgen_free(n, r, 1);
		}
	}
	render(e, t) {
		let n = G.renderer_render(this.__wbg_ptr, e, V(t) ? 0 : F(t));
		if (n[3]) throw U(n[2]);
		var r = lt(n[0], n[1]).slice();
		return G.__wbindgen_free(n[0], +n[1], 1), r;
	}
	unregisterFont(e) {
		let t = H(e, G.__wbindgen_malloc, G.__wbindgen_realloc), n = W;
		return G.renderer_unregisterFont(this.__wbg_ptr, t, n) !== 0;
	}
};
Symbol.dispose && (at.prototype[Symbol.dispose] = at.prototype.free);
function ot() {
	return {
		__proto__: null,
		"./takumi_wasm_bg.js": {
			__proto__: null,
			__wbg_Error_208446807d0d1e30: function(e, t) {
				return Error(R(e, t));
			},
			__wbg_Number_ff192a72a0dcdf6d: function(e) {
				return Number(e);
			},
			__wbg_String_8564e559799eccda: function(e, t) {
				let n = H(String(t), G.__wbindgen_malloc, G.__wbindgen_realloc), r = W;
				L().setInt32((e >>> 0) + 4, r, !0), L().setInt32(e >>> 0, n, !0);
			},
			__wbg___wbindgen_bigint_get_as_i64_11da4b52cd0aedef: function(e, t) {
				let n = t, r = typeof n == "bigint" ? n : void 0;
				L().setBigInt64((e >>> 0) + 8, V(r) ? BigInt(0) : r, !0), L().setInt32(e >>> 0, !V(r), !0);
			},
			__wbg___wbindgen_boolean_get_4f1baf9a00be3c74: function(e) {
				let t = e, n = typeof t == "boolean" ? t : void 0;
				return V(n) ? 0xffffff : +!!n;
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
				L().setFloat64((e >>> 0) + 8, V(r) ? 0 : r, !0), L().setInt32(e >>> 0, !V(r), !0);
			},
			__wbg___wbindgen_string_get_7ce8eee7fd327545: function(e, t) {
				let n = t, r = typeof n == "string" ? n : void 0;
				var i = V(r) ? 0 : H(r, G.__wbindgen_malloc, G.__wbindgen_realloc), a = W;
				L().setInt32((e >>> 0) + 4, a, !0), L().setInt32(e >>> 0, i, !0);
			},
			__wbg___wbindgen_throw_4c88d8bf264fd984: function(e, t) {
				throw Error(R(e, t));
			},
			__wbg_call_40b008ba32f73991: function() {
				return B(function(e, t) {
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
				return B(function(e) {
					return String.fromCodePoint(e >>> 0);
				}, arguments);
			},
			__wbg_get_2080c49015e35254: function() {
				return B(function(e, t) {
					return Reflect.get(e, t);
				}, arguments);
			},
			__wbg_get_635eea311fa1a291: function() {
				return B(function(e, t) {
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
				return Error(R(e, t));
			},
			__wbg_new_cd4348290afae586: function() {
				return {};
			},
			__wbg_next_178c1651c11432b3: function(e) {
				return e.next;
			},
			__wbg_next_af5ac6a08bb0a717: function() {
				return B(function(e) {
					return e.next();
				}, arguments);
			},
			__wbg_parse_c3f72b5a24f83c01: function() {
				return B(function(e, t) {
					return JSON.parse(R(e, t));
				}, arguments);
			},
			__wbg_prototypesetcall_13162965d1fe7aa3: function(e, t, n) {
				Uint8Array.prototype.set.call(lt(e, t), n);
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
				return B(function(e, t) {
					let n, r;
					try {
						n = e, r = t, console.warn(R(e, t));
					} finally {
						G.__wbindgen_free(n, r, 1);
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
				return R(e, t);
			},
			__wbindgen_generic_0000000000000004: function(e) {
				return BigInt.asUintN(64, e);
			},
			__wbindgen_init_externref_table: function() {
				let e = G.__wbindgen_externrefs;
				e.set(0, void 0), e.set(1024, void 0), e.set(1025, null), e.set(1026, !0), e.set(1027, !1);
			}
		}
	};
}
var st = typeof FinalizationRegistry > "u" ? {
	register: () => {},
	unregister: () => {}
} : new FinalizationRegistry((e) => G.__wbg_renderer_free(e, 1));
function F(e) {
	let t = G.__externref_table_alloc();
	return G.__wbindgen_externrefs.set(t, e), t;
}
function ct(e, t) {
	e >>>= 0;
	let n = L(), r = [];
	for (let i = e; i < e + 4 * t; i += 4) r.push(G.__wbindgen_externrefs.get(n.getUint32(i, !0)));
	return G.__externref_drop_slice(e, t), r;
}
function lt(e, t) {
	return e >>>= 0, z().subarray(+e, +e + t);
}
var I = null;
function L() {
	return (I === null || I.buffer.detached === !0 || I.buffer.detached === void 0 && I.buffer !== G.memory.buffer) && (I = new DataView(G.memory.buffer)), I;
}
function R(e, t) {
	var n;
	return e >>>= 0, n = z().subarray(e, e + t), (rn += n.length) >= nn && ((tn = new TextDecoder("utf-8", { ignoreBOM: !0 })).decode(), rn = n.length), tn.decode(n);
}
var ut = null;
function z() {
	return (ut === null || ut.byteLength === 0) && (ut = new Uint8Array(G.memory.buffer)), ut;
}
function B(e, t) {
	try {
		return e.apply(this, t);
	} catch (e) {
		let t = F(e);
		G.__wbindgen_exn_store(t);
	}
}
function V(e) {
	return e == null;
}
function dt(e, t) {
	let n = t(+e.length, 1) >>> 0;
	return z().set(e, +n), W = e.length, n;
}
function en(e, t) {
	let n = t(e.length * 4, 4) >>> 0;
	for (let t = 0; t < e.length; t++) {
		let r = F(e[t]);
		L().setUint32(n + 4 * t, r, !0);
	}
	return W = e.length, n;
}
function H(e, t, n) {
	if (n === void 0) {
		let n = an.encode(e), r = t(n.length, 1) >>> 0;
		return z().subarray(r, r + n.length).set(n), W = n.length, r;
	}
	let r = e.length, i = t(r, 1) >>> 0, a = z(), o = 0;
	for (; o < r; o++) {
		let t = e.charCodeAt(o);
		if (t > 127) break;
		a[i + o] = t;
	}
	if (o !== r) {
		o !== 0 && (e = e.slice(o)), i = n(i, r, r = o + e.length * 3, 1) >>> 0;
		let t = z().subarray(i + o, i + r), a = an.encodeInto(e, t);
		o += a.written, i = n(i, r, o, 1) >>> 0;
	}
	return W = o, i;
}
function U(e) {
	let t = G.__wbindgen_externrefs.get(e);
	return G.__externref_table_dealloc(e), t;
}
var tn = new TextDecoder("utf-8", { ignoreBOM: !0 });
tn.decode();
var nn = 0x7ff00000, rn = 0, an = new TextEncoder();
"encodeInto" in an || (an.encodeInto = function(e, t) {
	let n = an.encode(e);
	return t.set(n), {
		read: e.length,
		written: n.length
	};
});
var W = 0, G;
function on(e) {
	if (G !== void 0) return G;
	e !== void 0 && (Object.getPrototypeOf(e) === Object.prototype ? {module: e} = e : console.warn("using deprecated parameters for `initSync()`; pass a single object instead"));
	let t = ot();
	return e instanceof WebAssembly.Module || (e = new WebAssembly.Module(e)), function(e, t) {
		return G = e.exports, ut = I = null, G.__wbindgen_start(), G;
	}(new WebAssembly.Instance(e, t), e);
}
var sn = /\p{Cs}/u, cn = 127, ln = 65536;
function un(e) {
	if (typeof e == "string") return e;
	let t = /* @__PURE__ */ new WeakMap();
	try {
		return { json: JSON.stringify(e, function(n, r) {
			if (this[n] !== r || sn.test(n) || !dn(r)) throw e;
			if (typeof r == "object" && r) {
				let n = (t.get(this) ?? 0) + 1;
				if (n > cn) throw e;
				t.set(r, n);
			}
			return r ?? null;
		}) };
	} catch {
		return { ...e };
	}
}
function dn(e) {
	switch (typeof e) {
		case "string": return e.length <= ln && !sn.test(e);
		case "number": return Number.isFinite(e);
		case "boolean":
		case "undefined": return !0;
		case "object": return e === null || Array.isArray(e) || [Object.prototype, null].includes(Object.getPrototypeOf(e));
		default: return !1;
	}
}
var er = 20;
function tr(e) {
	console.warn(`takumi: ${e}`);
}
function nr(e) {
	if (e instanceof Error) return e.message;
	try {
		return String(e);
	} catch {
		return "a value that has no text form";
	}
}
function rr(e, t) {
	tr(`Failed to load the font ${e}: ${nr(t)}`);
}
function ir(e, t, n) {
	if (e.length > 0) {
		let t = e.slice(0, er).join(""), n = e.length - er;
		tr(`No font draws "${t}"${n > 0 ? ` or ${n} more characters` : ""}. Add a font that covers ${e.length > 1 ? "them" : "it"} to \`fonts\`, or return one from \`loadFallbacks\`.`);
	}
	for (let e of t) tr(`No font provides the family "${e}". Add a font named "${e}" to \`fonts\`, or correct the name.`);
	for (let { src: e, error: t } of n) tr(`Failed to load the image ${e}: ${nr(t)}`);
}
function ar(e) {
	return typeof e != "object" || !e ? [] : "unicodeRange" in e && Array.isArray(e.unicodeRange) ? e.unicodeRange : "ranges" in e && Array.isArray(e.ranges) ? e.ranges : [];
}
function or(e, t) {
	return {
		...e ? { listed: e } : {},
		...t.length > 0 ? { failed: t } : {}
	};
}
function K(e) {
	return e instanceof Uint8Array || e instanceof ArrayBuffer || typeof Buffer < "u" && Buffer.isBuffer(e);
}
function sr(e) {
	return e instanceof ArrayBuffer ? new Uint8Array(e) : e;
}
function cr(e) {
	return K(e) ? e : typeof e.data == "function" ? e.data() : e.data;
}
var q = (e, t) => typeof e == "string" ? ce(e, t) : e;
function lr(e) {
	return K(e) ? e : "key" in e && e.key ? e.key : typeof e.data == "function" ? ur(e) : e.data;
}
function ur(e) {
	let t = ar(e).map(([e, t]) => `${e}-${t}`).join(",");
	return [
		e.subsetOf ?? e.name ?? "",
		e.weight ?? "",
		e.style ?? "",
		t,
		e.generic ?? ""
	].join(":");
}
async function dr(e) {
	let { sources: t = [], cache: n } = Array.isArray(e) ? { sources: e } : e, r = new Map(t.map((e) => [e.src, e]));
	return Promise.all([...r.values()].map(async ({ src: e, data: t, cache: r }) => ({
		src: e,
		data: sr(typeof t == "function" ? await t() : t),
		cache: r ?? n
	})));
}
function ei(e) {
	return e === void 0 ? P() : null;
}
function ti(e) {
	let t = 0xdeadbeef, n = 0x41c6ce57;
	for (let r = 0; r < e.length; r++) {
		let i = e[r] ?? 0;
		t = Math.imul(t ^ i, 0x9e3779b1), n = Math.imul(n ^ i, 0x5f356495);
	}
	return t = Math.imul(t ^ t >>> 16, 0x85ebca6b), t ^= Math.imul(n ^ n >>> 13, 0xc2b2ae35), n = Math.imul(n ^ n >>> 16, 0x85ebca6b), n ^= Math.imul(t ^ t >>> 13, 0xc2b2ae35), `${e.length}:${(4294967296 * (2097151 & n) + (t >>> 0)).toString(36)}`;
}
var ni = class {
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
		let n = q(e), r = this.keyOf(n), i = t === void 0, a = i || K(n) || n.cache !== "none", o = this.backend.cachedFonts(r, i, t);
		if (o) return a && this.keep(r), o;
		let s = this.loading.get(r);
		if (s) return s.then(() => this.register(n, t));
		let c = Promise.resolve(cr(n)).then((e) => {
			let i = sr(e), a = K(n) ? i : {
				...n,
				data: i
			};
			return t === void 0 ? this.backend.registerFont(a, r) : this.backend.cacheFont(a, r, t);
		}).then((e) => (a ? this.keep(r) : (this.transient.add(r), t !== void 0 && !this.open.has(t) && (this.unkept.add(r), this.dropSettled())), e)).finally(() => this.loading.delete(r));
		return this.loading.set(r, c), c;
	}
	async cache(e, t) {
		let n = e.map((e) => q(e)).filter((e) => !this.backend.cachedFonts(this.keyOf(e), !1, t.lease));
		return await Promise.all(n.map((e) => this.admit(e, t))), n.length > 0;
	}
	async admit(e, t) {
		try {
			return await this.register(e, t.lease);
		} catch (n) {
			if (K(e) || !e.optional) throw n;
			let r = this.keyOf(e);
			return t.failed.push(r), rr(r, n), [];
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
		return e.map((e) => q(e, t));
	}
	listed(e) {
		let t = e.map((e) => q(e));
		if (t.some((e) => ar(e).length > 0)) return t.map((e) => {
			let t = this.keyOf(e);
			if (K(e) || !("name" in e)) return { key: t };
			let { name: n, weight: r, style: i } = e;
			return {
				key: t,
				name: n,
				weight: r,
				style: i,
				unicodeRange: ar(e)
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
		return this.keyOf(q(e));
	}
	keyOf(e) {
		let t = lr(e);
		if (typeof t == "string") return t;
		let n = this.bufferKeyOf(t);
		return K(e) ? n : `${n}:${ur(e)}`;
	}
	bufferKeyOf(e) {
		let t = this.bufferKeys.get(e);
		if (t) return t;
		let n = `buffer:${ti(sr(e))}`;
		return this.bufferKeys.set(e, n), n;
	}
	leaseFontFiles(e, t) {
		return e.filter((e) => !this.backend.cachedFontFile(e, t));
	}
	async loadFontFiles(e, t, n) {
		let { images: r, failed: i } = await rt({
			...t,
			urls: e,
			store: ei(t.fetch)
		}), a = new Map(r.map(({ src: e, data: t }) => [e, t])), o = new Map(i.map(({ src: e, error: t }) => [e, t])), s = await Promise.all(e.map(async (e) => {
			let t = a.get(e);
			if (t === void 0) return [[e, o.get(e) ?? /* @__PURE__ */ Error(`Fetching ${e} needs your own fetch`)]];
			try {
				return await this.backend.cacheFontFile(e, sr(t), n.lease), [];
			} catch (t) {
				return [[e, t]];
			}
		}));
		for (let [e, t] of s.flat()) n.failed.push(e), rr(e, t);
	}
	async holdFiles({ urls: e, load: t }, n) {
		let r = this.leaseFontFiles(e, n);
		return r.length > 0 ? t(r, n) : [];
	}
	async resolveResources(e, t, n, r, { files: i, implicitFamilies: a = !1 } = {}) {
		let o = t ? await dr(t) : void 0, s = e?.map((e) => q(e)) ?? [];
		return this.leased(async (t) => {
			let c = {
				lease: t,
				failed: []
			}, l = await Promise.all(s.map((e) => this.admit(e, c))), u = [...c.failed, ...i ? await this.holdFiles(i, t) : []], d = e && !a ? [...new Set(l.flat().map((e) => e.name))] : void 0;
			return r({
				images: o,
				fontFamilies: n ?? d,
				fontScope: or(s.map((e) => this.keyOf(e)), u)
			});
		});
	}
};
function ri({ fonts: e, images: t, signal: n, fontFamilies: r, loadFallbacks: i, loadFallbackFonts: a, graphemeImages: o, ...s }) {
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
function ii(e, { images: t, fonts: n, fontFamilies: r, fontScope: i, graphemeImages: a }) {
	return [{
		...e,
		images: t,
		fontFamilies: r,
		fontScope: i,
		graphemeImages: a
	}, n];
}
var ai, oi, J = class e {
	#e;
	constructor(e) {
		this.#e = e;
	}
	static {
		ai = (t) => new e(t), oi = (e) => e.#e;
	}
};
async function si(e, t, n, r, i) {
	let a = await di(e, t, n, r, i, !0), o = await e.dropOnFailure(a.fonts, async () => {
		let t = await e.resolveResources(a.fonts && e.loaders(a.fonts, {
			...a.fontFetch,
			signal: r.signal
		}), void 0, a.fontFamilies, (e) => e.fontScope.failed ?? [], { implicitFamilies: a.implicitFamilies });
		return r.signal?.throwIfAborted(), t;
	});
	return ai({
		...a,
		fonts: a.fonts && e.without(a.fonts, o),
		failedFontFiles: [...a.failedFontFiles, ...o]
	});
}
async function ci(e, t, n, r, i) {
	return ai(await di(e, t, n, r, i, !1));
}
function li(e, t) {
	let n = e.filter((e) => !t.has(e));
	for (let e of n) t.add(e);
	return n;
}
async function ui(e, t, n, { tried: r, fetch: i, uncachedOf: a, signal: o }, s) {
	let c = (e = []) => i ? li(e, r) : [], l = t;
	for (;;) {
		let t = c(l?.fontFiles), r = e.leaseFontFiles([...t, ...c(l?.loadedFontFiles)], s.lease);
		i && r.length > 0 && await e.loadFontFiles(r, i, s), o?.throwIfAborted();
		let u = await e.cache(a?.(l) ?? [], s);
		if (o?.throwIfAborted(), t.length === 0 && r.length === 0 && !u) return l;
		l = await n(s.failed);
	}
}
async function di(e, t, n, r, i, a) {
	let { fonts: o, fontFamilies: s, images: c = [], signal: l, loadFallbacks: u, loadFallbackFonts: d } = r;
	l?.throwIfAborted();
	let f = await o;
	l?.throwIfAborted();
	let p = f && e.listed(f), m = f && e.keys(f), h = {
		fonts: p,
		fontFamilies: s,
		fontScope: or(m, []),
		graphemeImages: r.graphemeImages
	}, g, _ = () => g ??= Promise.resolve(i(h)), { sources: v = [], cache: y, throwOnError: b = !0, fetchCache: x, ...S } = Array.isArray(c) ? { sources: c } : c, C = await dr({
		sources: v,
		cache: y
	}), w = [], T = async (e) => {
		let t = {
			...S,
			urls: e,
			sources: C,
			store: ei(S.fetch),
			fetchCache: x,
			graphemeImages: new Set(Object.values(h.graphemeImages ?? {})),
			signal: l
		};
		if (b) return tt(t);
		let n = await rt(t);
		return w.push(...n.failed), n.images;
	}, E = (a ? await T((await _()).images) : C).map((e) => ({
		cache: y,
		...e
	})), ee = () => E.length > 0 ? i({
		...h,
		images: E
	}) : _(), te = p || a ? await ee() : void 0, D = async (e, t) => {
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
		let c = await t(), d = c.images.filter((e) => s.has(e) && !E.some((t) => t.src === e));
		if (!a || d.length === 0) return {
			coverage: c,
			fonts: i
		};
		let f = (await T(d)).filter((e) => d.includes(e.src));
		return E.push(...f.map((e) => ({
			cache: y,
			...e
		}))), h.graphemeImages = function(e, t, n) {
			return e && Object.fromEntries(Object.entries(e).filter(([, e]) => !t.includes(e) || n.some((t) => t.src === e)));
		}(h.graphemeImages, d, f), {
			coverage: await t(),
			fonts: i
		};
	}, O = /* @__PURE__ */ new Set(), ne = /* @__PURE__ */ new Set(), k = [], A = {
		...S,
		fetchCache: x
	}, j = {
		...A,
		signal: l
	}, M = (e) => i({
		...h,
		fonts: function(e, t) {
			return !e || t.length === 0 ? e : e.map((e) => t.includes(e.key) ? { key: e.key } : e);
		}(p, e),
		images: E,
		fontScope: or(m, e)
	}), re = (t, n, r, i = !1) => e.resolveResources(t && e.loaders(t, j), void 0, n, ({ fontFamilies: e, fontScope: { listed: t, failed: n = [] } }) => (k.push(...n), r(e, t)), { implicitFamilies: i }), N = (e, t, n = !1) => re(e, t, (e, t) => i({
		images: E,
		fontFamilies: e,
		fontScope: or(t, k),
		graphemeImages: h.graphemeImages
	}), n), ie = a ? j : void 0, ae = (e) => ({
		lease: e,
		failed: k
	}), P = await e.dropOnFailure(f, () => e.leased(async (t) => {
		let n = await ui(e, te, M, {
			tried: O,
			fetch: ie,
			uncachedOf: (t) => p && f ? e.loaders(li(t?.fonts ?? [], ne).flatMap((e) => f[e] ?? []), j) : [],
			signal: l
		}, ae(t)), r = p && n?.fonts, i = r ? f?.filter((e, t) => r.includes(t)) : f, o = i && e.without(i, k);
		if (!a && !u && !d) return {
			fonts: o,
			fontFamilies: s,
			coverage: void 0,
			added: [],
			implicitFamilies: !1
		};
		let { coverage: c, fonts: m } = await D(p && o?.length === i?.length ? n : f ? await N(o, s) : n ?? await ee(), () => f ? N(o, s) : M(k)), h = c?.missingCharacters ?? [], g = [...m, ...h.length > 0 ? await d?.([...h]) ?? [] : []];
		if (l?.throwIfAborted(), g.length === 0) return {
			fonts: o,
			fontFamilies: s,
			coverage: c,
			added: g,
			implicitFamilies: !1
		};
		let _ = o && e.without(o, k);
		return e.clearFailures(g, k), e.dropOnFailure(g, async () => {
			let n = !f && !s, r = s && [.../* @__PURE__ */ new Set([...s, ...await re(g, void 0, (e = []) => e)])], i = [..._ ?? [], ...g], a = () => N(i, r, n);
			return {
				fonts: i,
				fontFamilies: r,
				coverage: await ui(e, await a(), a, {
					tried: O,
					fetch: ie,
					signal: l
				}, ae(t)),
				added: g,
				implicitFamilies: n
			};
		});
	}));
	return ir(P.coverage?.missingCharacters ?? [], P.coverage?.unresolvedFamilies ?? [], w), {
		source: t,
		layout: n,
		fonts: P.fonts && e.without(P.fonts, k),
		loadedFonts: [...(p ? f?.filter((e, t) => ne.has(t)) : f) ?? [], ...P.added],
		fontFamilies: P.fontFamilies,
		implicitFamilies: P.implicitFamilies,
		images: E,
		graphemeImages: h.graphemeImages,
		fontFiles: [...O].filter((e) => !k.includes(e)),
		failedFontFiles: k,
		fontFetch: A,
		reread: M
	};
}
function ea(e, t, n, r) {
	let i = oi(t), { signal: a, ...o } = n;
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
			return await ui(e, await i.reread(r.failed), i.reread, {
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
		fontScope: or(n, [...i.failedFontFiles, ...s]),
		graphemeImages: i.graphemeImages
	}, a)), {
		files: c,
		implicitFamilies: i.implicitFamilies
	}).finally(() => e.dropUnkept(i.loadedFonts));
}
var ta = class {
	inner;
	fonts;
	constructor(e) {
		this.inner = new at(e), this.fonts = new ni(this.inner);
	}
	prepare(e, t) {
		let { extras: n, layout: r } = ri(t ?? {}), i = un(e);
		return si(this.fonts, i, r, n, (e) => this.inner.needs(i, ...ii(r, e)));
	}
	async render(e, t = {}) {
		return ea(this.fonts, e instanceof J ? e : await this.read(e, t), e instanceof J ? t : { signal: t.signal }, (e, t) => this.inner.render(e, t));
	}
	async renderAsDataUrl(e, t = {}) {
		return ea(this.fonts, e instanceof J ? e : await this.read(e, t), e instanceof J ? t : { signal: t.signal }, (e, t) => this.inner.renderAsDataUrl(e, t));
	}
	async renderSvg(e, t = {}) {
		return ea(this.fonts, e instanceof J ? e : await this.read(e, t), e instanceof J ? t : { signal: t.signal }, (e, t) => this.inner.renderSvg(e, t));
	}
	async measure(e, t = {}) {
		return ea(this.fonts, e instanceof J ? e : await this.read(e, t), e instanceof J ? t : { signal: t.signal }, (e, t) => this.inner.measure(e, t));
	}
	read(e, t) {
		let { extras: n, layout: r } = ri(t), i = un(e);
		return ci(this.fonts, i, r, n, (e) => this.inner.needs(i, ...ii(r, e)));
	}
	prepareAnimation(e) {
		return this.readAnimation(e, si);
	}
	async renderAnimation(e, t = {}) {
		let n = e instanceof J ? e : await this.readAnimation(e, ci);
		return ea(this.fonts, n, { signal: e instanceof J ? t.signal : e.signal }, (e, t) => this.inner.renderAnimation({
			...t,
			scenes: e
		}));
	}
	readAnimation(e, t) {
		let { extras: n, layout: { scenes: r, ...i } } = ri(e), a = r.map((e) => ({
			...e,
			node: un(e.node)
		}));
		return t(this.fonts, a, i, n, (e) => this.inner.animationNeeds(...ii({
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
}, na = {
	validate: (e) => e.is(0, "BM"),
	calculate: (e) => ({
		height: Math.abs(e.i32le(22)),
		width: e.u32le(18)
	})
}, ra = 1, ia = 6, aa = 16;
function oa(e, t) {
	let n = e.u8(t);
	return n === 0 ? 256 : n;
}
function sa(e, t) {
	let n = ia + t * aa;
	return {
		height: oa(e, n + 1),
		width: oa(e, n)
	};
}
var ca = {
	validate(e) {
		let t = e.u16le(0), n = e.u16le(4);
		return t !== 0 || n === 0 ? !1 : e.u16le(2) === ra;
	},
	calculate(e) {
		let t = e.u16le(4);
		if (ia + t * aa > e.byteLength) throw TypeError("Invalid ICO");
		let n = sa(e, 0);
		if (t === 1) return n;
		let r = [];
		for (let n = 0; n < t; n += 1) r.push(sa(e, n));
		return {
			width: n.width,
			height: n.height,
			images: r
		};
	}
}, la = 2, ua = {
	validate(e) {
		let t = e.u16le(0), n = e.u16le(4);
		return t !== 0 || n === 0 ? !1 : e.u16le(2) === la;
	},
	calculate: (e) => ca.calculate(e)
}, da = {
	validate: (e) => e.u32le(0) === 542327876,
	calculate: (e) => ({
		height: e.u32le(12),
		width: e.u32le(16)
	})
}, eo = {
	validate: (e) => e.is(0, "GIF8") && (e.u8(4) === 55 || e.u8(4) === 57) && e.u8(5) === 97,
	calculate: (e) => ({
		height: e.u16le(8),
		width: e.u16le(6)
	})
}, to = 8, no = 16, ro = (e) => e.charCodeAt(0) << 24 | e.charCodeAt(1) << 16 | e.charCodeAt(2) << 8 | e.charCodeAt(3);
function io(e, t, n) {
	let r = e.byteLength - t;
	if (r < to) return;
	let i = e.u32be(t), a;
	if (i === 1) {
		if (r < no) return;
		let n = e.u64be(t + 8);
		if (n < BigInt(no) || n > BigInt(r)) return;
		a = Number(n);
	} else a = i === 0 ? r : i;
	if (!(r < a)) return {
		offset: t,
		size: a,
		matches: e.u32be(t + 4) === n
	};
}
function Y(e, t, n) {
	let r = ro(t), i = n;
	for (; i < e.byteLength && !(e.byteLength - i < to);) {
		let n = io(e, i, r);
		if (!n) break;
		if (n.matches) return {
			name: t,
			offset: n.offset,
			size: n.size
		};
		i += Math.max(n.size, to);
	}
}
// node_modules/image-size/dist/esm/types/heif.js
var ao = new Map(Object.keys({
	avif: "avif",
	avis: "avif",
	mif1: "heif",
	msf1: "heif",
	heic: "heic",
	heix: "heic",
	hevc: "heic",
	hevx: "heic"
}).map((e) => [ro(e), e])), oo = (e, t, n, r) => {
	if (t.size < 40) return;
	let i = e.u32be(t.offset + 8), a = e.u32be(t.offset + 12), o = e.u32be(t.offset + 16), s = e.u32be(t.offset + 20);
	if (a === 0 || s === 0) return;
	let c = Math.round(i / a), l = Math.round(o / s);
	if (!(c <= 0 || l <= 0) && !(c > n || l > r)) return {
		width: c,
		height: l
	};
}, so = (e, t) => {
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
}, co = (e, t) => {
	if (t) for (let n of e) {
		let e = t.get(n);
		if (e !== void 0) return e;
	}
}, lo = (e, t, n, r) => {
	if (!t || !n) return;
	let i = Y(e, "ipma", r.offset + r.size);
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
}, uo = (e) => {
	let t = /* @__PURE__ */ new Map();
	if (e) for (let n of e.values()) for (let e of n) t.has(e) || t.set(e, n);
	return (e) => t.get(e);
}, es = (e, t) => {
	e.length > 0 && !e[e.length - 1] && (e[e.length - 1] = t);
}, ts = {
	validate(e) {
		if (!e.is(4, "ftyp")) return !1;
		let t = Y(e, "ftyp", 0);
		return t ? ao.has(e.u32be(t.offset + 8)) : !1;
	},
	calculate(e) {
		let t = Y(e, "meta", 0), n = t && Y(e, "iprp", t.offset + 12), r = n && Y(e, "ipco", n.offset + 8);
		if (!r) throw TypeError("Invalid HEIF, no ipco box found");
		let i = ao.get(e.u32be(8)), a = [], o = [], s = [], c = [], l = /* @__PURE__ */ new Map(), u = 1, d = r.offset + 8, f = r.offset + r.size, p, m, h, g, _ = 1;
		for (; d + 8 <= f;) {
			let t = e.u32be(d);
			if (t < 8 || d + t > f) break;
			if (e.is(d + 4, "ispe")) {
				if (t < 20) throw TypeError("Invalid HEIF");
				let n = e.u32be(d + 12), r = e.u32be(d + 16);
				u = so(p, m);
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
				l.set(_, e), es(c, e);
			} else if (e.is(d + 4, "irot")) {
				let t = e.u8(d + 8) & 3;
				p = t, (h ||= /* @__PURE__ */ new Map()).set(_, t);
			} else if (e.is(d + 4, "imir")) {
				let t = e.u8(d + 8) & 1;
				m = t, (g ||= /* @__PURE__ */ new Map()).set(_, t);
			}
			_++, d += t;
		}
		let v = lo(e, t, n, r), y = uo(v), b = t && Y(e, "pitm", t.offset + 12), x = b ? e.u8(b.offset + 8) === 0 ? e.u16be(b.offset + 12) : e.u32be(b.offset + 12) : void 0, S = x === void 0 ? void 0 : v?.get(x);
		for (let t = 0; t < a.length; t++) {
			let n = y(s[t]), r = n ? co(n, l) : c[t], i = o[t];
			a[t] = r ? oo(e, r, i.width, i.height) ?? i : i;
		}
		if (S) {
			let e = co(S, h), t = co(S, g);
			(e !== void 0 || t !== void 0) && (u = so(e, t));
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
}, ns = 8, rs = 4, is = 4, as = new Map(Object.entries({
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
}).map(([e, t]) => [ro(e), {
	size: t,
	type: e
}])), os = {
	validate: (e) => e.is(0, "icns"),
	calculate(e) {
		let t = e.u32be(rs), n = ns, r = [];
		for (; n < t && n < e.byteLength;) {
			let t = n + is;
			if (t + 4 > e.byteLength) throw TypeError("Invalid ICNS");
			let i = e.u32be(t);
			if (i < 8) throw TypeError("Invalid ICNS");
			let a = as.get(e.u32be(n));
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
}, ss = {
	validate: (e) => e.u32be(0) === 0xff4fff51,
	calculate: (e) => ({
		height: e.u32be(12),
		width: e.u32be(8)
	})
}, cs = {
	validate(e) {
		if (!e.is(4, "jP  ")) return !1;
		let t = Y(e, "ftyp", 0);
		return t ? e.is(t.offset + 8, "jp2 ") : !1;
	},
	calculate(e) {
		let t = Y(e, "jp2h", 0), n = t && Y(e, "ihdr", t.offset + 8);
		if (n) return {
			height: e.u32be(n.offset + 8),
			width: e.u32be(n.offset + 12)
		};
		throw TypeError("Unsupported JPEG 2000 format");
	}
}, ls = { ORIENTATION: 274 }, us = {
	BYTE: 1,
	ASCII: 2,
	SHORT: 3,
	LONG: 4,
	RATIONAL: 5
}, ds = (e, t = 0, n = Object.values(ls)) => {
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
		(c === us.SHORT || c === us.LONG) && e.getUint32(i + 4, r) === 1 && (s[a] = c === us.SHORT ? e.getUint16(i + 8, r) : e.getUint32(i + 8, r));
	}
	return {
		byteOrder: r ? "little-endian" : "big-endian",
		tags: s
	};
}, ec = (e, t = 0) => ds(e, t)?.tags[ls.ORIENTATION], tc = new TextDecoder(), nc = class e extends DataView {
	static from(t) {
		return new e(t.buffer, t.byteOffset, t.length);
	}
	bytes() {
		return new Uint8Array(this.buffer, this.byteOffset, this.byteLength);
	}
	utf8(e = 0, t = this.byteLength) {
		let n = Math.max(0, Math.min(e, this.byteLength)), r = Math.max(0, Math.min(t, this.byteLength) - n);
		return tc.decode(new DataView(this.buffer, this.byteOffset + n, r));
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
}, rc = "Exif", ic = 2, ac = 6, oc = 19789, sc = 18761;
function cc(e, t, n) {
	let r = new nc(e.buffer, e.byteOffset + t + ic, n - ic), i = r.u16be(ac);
	if (i === oc || i === sc) return ec(r, ac);
}
var lc = {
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
				if (e.is(n + 2, rc) && (r = cc(e, n, t)), (i = e.u8(n + t + 1)) === 192 || i === 193 || i === 194) {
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
}, uc = class {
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
function dc(e, t) {
	if (t) return 8 * (1 + e.getBits(5));
	let n = [
		9,
		13,
		18,
		30
	][e.getBits(2)];
	return 1 + e.getBits(n);
}
function el(e, t, n, r) {
	return t && n === 0 ? 8 * (1 + e.getBits(5)) : n === 0 ? dc(e, !1) : Math.floor(r * [
		1,
		1.2,
		4 / 3,
		1.5,
		16 / 9,
		5 / 4,
		2
	][n - 1]);
}
var tl = {
	validate: (e) => e.u8(0) === 255 && e.u8(1) === 10,
	calculate(e) {
		let t = new uc(e.bytes(), "little-endian"), n = t.getBits(1) === 1, r = dc(t, n);
		return {
			width: el(t, n, t.getBits(3), r),
			height: r
		};
	}
}, nl = 16;
function rl(e) {
	let t, n = 0, r = 0;
	for (; r < e.byteLength;) {
		let i = Y(e, "jxlp", r);
		if (!i) break;
		if (i.size < 12) throw TypeError("Invalid JXL");
		t ??= new Uint8Array(nl);
		let a = Math.min(i.size - 12, t.length - n);
		if (t.set(new Uint8Array(e.buffer, e.byteOffset + i.offset + 12, a), n), (n += a) === nl) break;
		r = i.offset + i.size;
	}
	if (t) return t.subarray(0, n);
}
var il = {
	validate(e) {
		if (!e.is(4, "JXL ")) return !1;
		let t = Y(e, "ftyp", 0);
		return t ? e.is(t.offset + 8, "jxl ") : !1;
	},
	calculate(e) {
		let t = function(e) {
			let t = Y(e, "jxlc", 0);
			return t ? function(e, t, n) {
				return new Uint8Array(e.buffer.slice(e.byteOffset + t, e.byteOffset + n));
			}(e, t.offset + 8, t.offset + t.size) : rl(e);
		}(e);
		if (t) return tl.calculate(nc.from(t));
		throw TypeError("Invalid JXL");
	}
}, al = {
	WIDTH: 48256,
	HEIGHT: 48257
}, ol = 12, sl = {
	validate: (e) => e.u32be(0) === 0x4949bc01,
	calculate(e) {
		let t = e.u32le(4), n = e.u16le(t), r = 0, i = 0;
		for (let a = 0; a < n; a++) {
			let n = t + 2 + a * ol, o = e.u16le(n);
			o === al.WIDTH ? r = e.u32le(n + 8) : o === al.HEIGHT && (i = e.u32le(n + 8));
		}
		return {
			width: r,
			height: i
		};
	}
}, cl = {
	validate: (e) => e.is(1, "KTX 11") || e.is(1, "KTX 20"),
	calculate: (e) => {
		let t = e.u8(5) === 49 ? "ktx" : "ktx2", n = t === "ktx" ? 36 : 20;
		return {
			height: e.u32le(n + 4),
			width: e.u32le(n),
			type: t
		};
	}
}, ll = "PNG\r\n\n", ul = "IHDR", dl = "eXIf", eu = "CgBI";
function tu(e) {
	let t = 8;
	for (; t + 8 < e.byteLength;) {
		let n = e.u32be(t);
		if (e.is(t + 4, dl)) return t + 8;
		if (e.is(t + 4, "IDAT") || e.is(t + 4, "IEND")) return;
		t += 12 + n;
	}
}
var nu = {
	validate(e) {
		if (e.is(1, ll)) {
			if (!(e.is(12, eu) ? e.is(28, ul) : e.is(12, ul))) throw TypeError("Invalid PNG");
			return !0;
		}
		return !1;
	},
	calculate(e) {
		if (e.is(12, eu)) return {
			height: e.u32be(36),
			width: e.u32be(32)
		};
		let t = tu(e), n = t ? ec(e, t) : void 0;
		return {
			height: e.u32be(20),
			...n ? { orientation: n } : {},
			width: e.u32be(16)
		};
	}
}, ru = new Map(Object.entries({
	P1: "pbm/ascii",
	P2: "pgm/ascii",
	P3: "ppm/ascii",
	P4: "pbm",
	P5: "pgm",
	P6: "ppm",
	P7: "pam",
	PF: "pfm"
}).map(([e, t]) => [e.charCodeAt(0) * 256 + e.charCodeAt(1), t])), iu = (e) => e.byteLength < 2 ? -1 : e.u8(0) * 256 + e.u8(1), au = 16, ou = (e) => e === 32 || e === 9 || e === 10 || e === 13, su = (e) => e === 10 || e === 13, cu = {
	default: (e) => {
		let t = [], n = "", r = !1;
		for (let i = 2; i < e.byteLength && t.length < 2; i++) {
			let a = e.u8(i);
			r ? r = !su(a) : a === 35 ? r = !0 : ou(a) ? n &&= (t.push(n), "") : n += String.fromCharCode(a);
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
			if (!su(a)) n.length < au ? n += String.fromCharCode(a) : r = !0;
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
}, lu = {
	validate: (e) => ru.has(iu(e)),
	calculate(e) {
		let t = ru.get(iu(e));
		return (t && cu[t] || cu.default)(e);
	}
}, uu = {
	validate: (e) => e.is(0, "8BPS"),
	calculate: (e) => ({
		height: e.u32be(14),
		width: e.u32be(18)
	})
}, du = /<svg\s([^>"']|"[^"]*"|'[^']*')*>/, ed = {
	height: /\sheight=(['"])([^%]+?)\1/,
	root: du,
	viewbox: /\sviewBox=(['"])(.+?)\1/i,
	width: /\swidth=(['"])([^%]+?)\1/
}, td = 2.54, nd = {
	in: 96,
	cm: 96 / td,
	em: 16,
	ex: 8,
	m: 96 / td * 100,
	mm: 96 / td / 10,
	pc: 96 / 72 / 12,
	pt: 96 / 72,
	px: 1
}, rd = RegExp(`^([0-9.]+(?:e\\d+)?)(${Object.keys(nd).join("|")})?$`);
function id(e) {
	let t = rd.exec(e);
	if (!t) return;
	let n = Number(t[1]) * (nd[t[2]] || 1);
	return Number.isFinite(n) ? Math.round(n) : void 0;
}
function ad(e) {
	let t = e.match(ed.width), n = e.match(ed.height), r = e.match(ed.viewbox);
	return {
		height: n && id(n[2]),
		viewbox: r && function(e) {
			let t = e.trim().split(/[\s,]+/);
			return {
				height: id(t[3]),
				width: id(t[2])
			};
		}(r[2]),
		width: t && id(t[2])
	};
}
var od = {
	validate: (e) => du.test(e.utf8(0, 1e3)),
	calculate(e) {
		let t = e.utf8().match(ed.root);
		if (t) {
			let e = ad(t[0]);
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
}, sd = /* @__PURE__ */ new Set([
	1,
	2,
	3,
	9,
	10,
	11
]), cd = /* @__PURE__ */ new Set([1, 9]), ld = /* @__PURE__ */ new Set([
	8,
	15,
	16,
	24,
	32
]), ud = (e) => e <= 1, dd = (e) => sd.has(e), ef = (e) => cd.has(e), tf = (e, t) => t === (e === 1), nf = (e) => e.u16le(3) !== 0 || e.u16le(5) !== 0 || e.u8(7) !== 0, rf = (e) => ld.has(e), af = {
	validate(e) {
		let t = e.u8(1);
		if (!ud(t)) return !1;
		let n = e.u8(2);
		if (!dd(n)) return !1;
		let r = ef(n);
		return !tf(t, r) || !r && nf(e) ? !1 : rf(e.u8(16));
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
function of(e, t, n, r) {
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
function sf(e, t, { isBigEndian: n, isBigTiff: r }) {
	let i = {}, a = r ? X.ENTRY_SIZE.BIG : X.ENTRY_SIZE.STANDARD, o = r ? 12 : 8, s = !n;
	for (let n = t; n + a < e.byteLength; n += a) {
		let t = e.getUint16(n, s), a = e.getUint16(n + 2, s), c = r ? Number(e.getBigUint64(n + 4, s)) : e.getUint32(n + 4, s);
		if (t === 0) break;
		c === 1 && (a === X.TYPE.SHORT || a === X.TYPE.LONG || r && a === X.TYPE.LONG8) && (i[t] = of(e, a, n + o, s));
	}
	return i;
}
var cf = /* @__PURE__ */ new Set([
	0x49492a00,
	0x4d4d002a,
	0x49492b00,
	0x4d4d002b
]);
function lf(e) {
	return {
		height: 1 + ((e.u8(24) & 15) << 10 | e.u8(23) << 2 | (e.u8(22) & 192) >> 6),
		width: 1 + ((e.u8(22) & 63) << 8 | e.u8(21))
	};
}
// node_modules/image-size/dist/esm/types/index.js
var uf = /* @__PURE__ */ new Map([
	["bmp", na],
	["cur", ua],
	["dds", da],
	["gif", eo],
	["heif", ts],
	["icns", os],
	["ico", ca],
	["j2c", ss],
	["jp2", cs],
	["jpg", lc],
	["jxl", il],
	["jxl-stream", tl],
	["jxr", sl],
	["ktx", cl],
	["png", nu],
	["pnm", lu],
	["psd", uu],
	["svg", od],
	["tga", af],
	["tiff", {
		validate: (e) => cf.has(e.u32be(0)),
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
			let r = n.isBigTiff ? X.COUNT_SIZE.BIG : X.COUNT_SIZE.STANDARD, i = !n.isBigEndian, a = sf(e, (n.isBigTiff ? Number(e.getBigUint64(8, i)) : e.getUint32(4, i)) + r, n), o = {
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
			if (e.is(12, "VP8L") && t) return lf(e);
			throw TypeError("Invalid WebP");
		}
	}]
]), df = Array.from(uf.keys()), ep = /* @__PURE__ */ new Map([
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
function tp(e) {
	let t = e.byteLength > 0 ? e.u8(0) : -1, n = ep.get(t), r = (t) => {
		try {
			return !!uf.get(t)?.validate(e);
		} catch (e) {
			if (e instanceof RangeError) return !1;
			throw e;
		}
	};
	return n?.find(r) || df.find(r);
}
// node_modules/image-size/dist/esm/lookup.js
var np = { disabledTypes: [] };
function rp(e) {
	let t = nc.from(e), n = tp(t);
	if (n !== void 0) {
		if (np.disabledTypes.indexOf(n) > -1) throw TypeError(`disabled file type: ${n}`);
		let e;
		try {
			e = uf.get(n)?.calculate(t);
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
// src/assets.ts
var ip = typeof window > "u" ? {
	fs: await import("node:fs"),
	path: await import("node:path"),
	url: await import("node:url"),
	crypto: await import("node:crypto"),
	zlib: await import("node:zlib")
} : void 0;
function ap(e) {
	let { fs: t, path: n, url: r } = ip, i = n.dirname(r.fileURLToPath(import.meta.url)), a = t.existsSync(n.join(i, "assets")) ? i : n.join(i, "..");
	return t.readFileSync(n.join(a, "assets", e));
}
function op(e) {
	return new Uint8Array(ip.zlib.gunzipSync(ap(e)));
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
}, sp = {
	x: "M1 1h6.6l5.62 7.54L19.8 1h2.3l-7.8 8.96L23.99 23h-6.6l-6.1-8.2L4.14 23H1.82l8.4-9.64ZM4.45 2.72l13.78 18.56h2.33L6.76 2.72Z",
	回复: "M21.9 11.55c0 4.81-4.38 8.73-9.86 8.73-1.77 0-3.44-.41-4.87-1.14L2 20.66l1.59-4.59a8.02 8.02 0 0 1-1.45-4.52c0-4.82 4.42-8.74 9.9-8.74s9.86 3.92 9.86 8.74Z",
	转帖: "M13.4 3.3 22 11.6l-8.6 8v-4.9c-5.3 0-8.9 2.2-11.4 5.7C3.1 12 6.6 8 13.4 8Z",
	喜欢: "M12 21.6C9.6 19.4 1.5 14.3 1.5 8.3A5.85 5.85 0 0 1 12 4.72 5.85 5.85 0 0 1 22.5 8.3c0 6-8.1 11.1-10.5 13.3Z",
	收藏: "m12 2 3.05 6.55 7.1.94-5.21 4.93 1.29 7.08L12 18.03 5.77 21.5l1.29-7.08-5.21-4.93 7.1-.94Z",
	引用: "M10 6H3v8h4l-2 5 5-5ZM21 6h-7v8h4l-2 5 5-5Z",
	浏览: "M4 19V9m5 10V4m6 15v-6m5 6V7",
	replyTo: "M4 3v8a4 4 0 0 0 4 4h12m-5-5 5 5-5 5"
};
function cp(e) {
	let t = e === "x" || e === "喜欢" ? `fill="${e === "喜欢" ? Z.like : Z.text}" fill-rule="evenodd"` : `fill="none" stroke="${e === "引用" || e === "浏览" || e === "replyTo" ? Z.muted : Z.text}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"`;
	return `<path d="${sp[e]}" ${t}/>`;
}
var lp = [
	"回复",
	"转帖",
	"喜欢",
	"收藏"
];
function up(e) {
	let t = new Map(e.stats), n = lp.flatMap((e) => {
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
// src/takumi.ts
var dp = !1;
function em() {
	if (!dp) try {
		let e = op("takumi.wasm.gz");
		on({ module: new WebAssembly.Module(e) }), dp = !0;
	} catch (e) {
		throw /SIMD/i.test(String(e)) ? new b("当前宿主未启用 WebAssembly SIMD，无法加载 Takumi。") : new b("无法初始化 Takumi，请检查插件资源和宿主的 WebAssembly 支持。");
	}
}
var tm;
function nm() {
	return tm ??= JSON.parse(new TextDecoder().decode(op("twemoji.json.gz")));
}
function rm(e) {
	return Object.hasOwn(nm(), e);
}
var im = () => new b("图片无效、格式不支持或尺寸过大，未生成卡片。");
function am(e) {
	let t = Buffer.from(e.slice(e.indexOf(",") + 1), "base64");
	try {
		let { width: e, height: n, type: r } = rp(t);
		if (!(r === "jpg" && t.lastIndexOf(Buffer.from([255, 217])) > 0 || r === "png" && t.subarray(-8).equals(Buffer.from("49454e44ae426082", "hex")) || r === "gif" && t.at(-1) === 59) || e < 1 || n < 1 || e * n > 2e7) throw im();
		return {
			width: e,
			height: n
		};
	} catch {
		throw im();
	}
}
function Q(e, t, n, r) {
	return {
		position: "absolute",
		left: e,
		top: t,
		width: n,
		height: r,
		flexShrink: 0
	};
}
function om(e, t, n, r, i) {
	return {
		type: "image",
		src: e.data,
		style: {
			...Q(t, n, e.width, e.height),
			transformOrigin: "top left",
			transform: `scale(${r / e.width},${i / e.height})`
		}
	};
}
function sm(e, t) {
	let n = (e) => Math.round(e * t), r = n(e.x), i = n(e.y), a = Math.max(1, n(e.x + e.w) - r), o = Math.max(1, n(e.y + e.h) - i), s = Math.min(n(e.radius), a / 2, o / 2), c = Q(r, i, a, o), l = [];
	if (e.mode === "avatar") {
		let t = e.images[0].image, n = Math.max(a / t.width, o / t.height), r = t.width * n, i = t.height * n;
		l.push(om(t, (a - r) / 2, (o - i) / 2, r, i));
	} else {
		let t = e.mode === "rotate", [r, i] = t ? [o, a] : [a, o], c = 0, u = [];
		for (let [t, a] of e.images.entries()) {
			let o = n(c);
			c += a.width;
			let s = t === e.images.length - 1 ? r : n(c);
			s > o && u.push(om(a.image, o, 0, s - o, i));
		}
		l.push({
			type: "container",
			style: {
				...Q(0, 0, r, i),
				...t ? {
					transformOrigin: "top left",
					transform: `translateX(${a}px) rotate(90deg)`
				} : {}
			},
			children: u
		}), l.push({
			type: "container",
			style: {
				...Q(0, 0, a, o),
				borderRadius: s,
				border: "1px solid " + Z.border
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
function cm(e, t, n, r) {
	let i = t / 720, a = /* @__PURE__ */ new Map(), o = e.map((e) => {
		let n = e.x * i, r = e.y * i;
		if (e.kind === "photo") return sm(e, i);
		if (e.kind === "rect") return {
			type: "container",
			style: {
				...Q(n, r, e.w * i, e.h * i),
				backgroundColor: e.fill,
				borderRadius: e.radius * i,
				...e.stroke ? { border: `${Math.max(1, Math.round(e.stroke * i))}px solid ${Z.border}` } : {}
			}
		};
		let o = e.size * i;
		if (e.kind === "sprite") return a.has(e.key) || a.set(e.key, function(e) {
			let t = e.startsWith("icon-"), n = t ? 24 : 36, r = `<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}" viewBox="0 0 ${n} ${n}">${t ? cp(e.slice(5)) : nm()[e]}</svg>`;
			return "data:image/svg+xml;base64," + Buffer.from(r).toString("base64");
		}(e.key)), {
			type: "image",
			src: a.get(e.key),
			style: Q(n, r, o, o)
		};
		let s = e.center ? o * 2 : Math.max(1, t - n);
		return {
			type: "text",
			text: e.text,
			style: {
				...Q(e.center ? n - o : n, r - o * .94, s, o * 1.4),
				fontSize: o,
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
			backgroundColor: Z.canvas
		},
		children: o
	};
}
var lm = {
	sources: [],
	fetch: async () => {
		throw im();
	}
};
function um() {
	em();
	let e = new ta(), t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map(), r = 0, i = "Noto Sans SC";
	return {
		photo: function(e) {
			if (!e || !/^data:image\/(jpeg|png|gif);base64,/.test(e)) throw im();
			let n = t.get(e);
			if (n) return n;
			let { width: i, height: a } = am(e);
			if ((r += i * a) > 64e6) throw new b("图片解码总量超过 6400 万像素，未生成卡片。");
			let o = {
				data: e,
				id: t.size,
				width: i,
				height: a
			};
			return t.set(e, o), o;
		},
		sample: async function(t, r, i, a) {
			let o = n.get(t.id);
			if (o) return o;
			let s = i * 2, c = t.height, l = (e) => ({
				type: "image",
				src: t.data,
				style: Q(e, 0, t.width, c)
			}), u = {
				type: "container",
				style: {
					width: s,
					height: c,
					overflow: "hidden",
					position: "relative"
				},
				children: [l(i - t.width), l(i)]
			}, d;
			try {
				d = await e.render(u, {
					width: s,
					height: c,
					format: "raw",
					signal: a,
					images: lm
				});
			} catch {
				throw a?.throwIfAborted(), im();
			}
			let f = s * 4, p = new Uint8Array(r * f);
			for (let e = 0; e < r; e++) {
				let t = Math.floor((e + .5) * c / r) * f;
				p.set(d.subarray(t, t + f), e * f);
			}
			return n.set(t.id, p), p;
		},
		fonts: async function(t, n = "Noto Sans SC") {
			for (let n of t) await e.registerFont(n);
			i = n === "Noto Sans SC" ? n : n + ", Noto Sans SC";
		},
		encode: async function(t, n, r, a) {
			a.throwIfAborted();
			let o = Math.max(1, Math.round(r * n / 720)), s = cm(t, n, o, i);
			try {
				let t = await e.render(s, {
					width: n,
					height: o,
					format: "png",
					signal: a,
					images: lm
				});
				return "data:image/png;base64," + Buffer.from(t).toString("base64");
			} catch (e) {
				throw a.throwIfAborted(), /image resolution|decode|malformed/i.test(String(e)) ? im() : new b("Takumi 渲染失败，未生成卡片。");
			}
		},
		stats: () => e.cacheStats().images,
		free: () => e.free()
	};
}
// node_modules/@twemoji/parser/dist/lib/regex.js
var dm = /* @__PURE__ */ e(((e) => {
	Object.defineProperty(e, "__esModule", { value: !0 }), e.default = /(?:\ud83d\udc68\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffc-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffb\udffd-\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffb-\udffd\udfff]|\ud83e\uddd1\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83e\uddd1\ud83c[\udffb-\udffe]|\ud83d\udc68\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffb\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffc-\udfff]|\ud83d\udc68\ud83c\udffb\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffc-\udfff]|\ud83d\udc68\ud83c\udffb\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffc-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffb\udffd-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb\udffd-\udfff]|\ud83d\udc68\ud83c\udffc\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffb\udffd-\udfff]|\ud83d\udc68\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffd\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc68\ud83c\udffd\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc68\ud83c\udffd\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc68\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udffe\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffb-\udffd\udfff]|\ud83d\udc68\ud83c\udffe\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb-\udffd\udfff]|\ud83d\udc68\ud83c\udffe\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffb-\udffd\udfff]|\ud83d\udc68\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc68\ud83c\udfff\u200d\ud83d\udc30\u200d\ud83d\udc68\ud83c[\udffb-\udffe]|\ud83d\udc68\ud83c\udfff\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb-\udffe]|\ud83d\udc68\ud83c\udfff\u200d\ud83e\udeef\u200d\ud83d\udc68\ud83c[\udffb-\udffe]|\ud83d\udc69\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffc-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffc-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffc-\udfff]|\ud83d\udc69\ud83c\udffb\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffc-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffb\udffd-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb\udffd-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffb\udffd-\udfff]|\ud83d\udc69\ud83c\udffc\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffb\udffd-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffd\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc69\ud83c\udffd\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc69\ud83c\udffd\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc69\ud83c\udffd\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffb\udffc\udffe\udfff]|\ud83d\udc69\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udffe\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffb-\udffd\udfff]|\ud83d\udc69\ud83c\udffe\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb-\udffd\udfff]|\ud83d\udc69\ud83c\udffe\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffb-\udffd\udfff]|\ud83d\udc69\ud83c\udffe\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffb-\udffd\udfff]|\ud83d\udc69\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc68\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83d\udc69\ud83c[\udffb-\udfff]|\ud83d\udc69\ud83c\udfff\u200d\ud83d\udc30\u200d\ud83d\udc69\ud83c[\udffb-\udffe]|\ud83d\udc69\ud83c\udfff\u200d\ud83e\udd1d\u200d\ud83d\udc68\ud83c[\udffb-\udffe]|\ud83d\udc69\ud83c\udfff\u200d\ud83e\udd1d\u200d\ud83d\udc69\ud83c[\udffb-\udffe]|\ud83d\udc69\ud83c\udfff\u200d\ud83e\udeef\u200d\ud83d\udc69\ud83c[\udffb-\udffe]|\ud83e\uddd1\ud83c\udffb\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffc-\udfff]|\ud83e\uddd1\ud83c\udffb\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffc-\udfff]|\ud83e\uddd1\ud83c\udffb\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffb\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffc-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffb\udffd-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffb\udffd-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffc\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffb\udffd-\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffd\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffb-\udffd\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffb-\udffd\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udffe\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffb-\udffd\udfff]|\ud83e\uddd1\ud83c\udfff\u200d\u2764\ufe0f\u200d\ud83e\uddd1\ud83c[\udffb-\udffe]|\ud83e\uddd1\ud83c\udfff\u200d\ud83d\udc30\u200d\ud83e\uddd1\ud83c[\udffb-\udffe]|\ud83e\uddd1\ud83c\udfff\u200d\ud83e\udd1d\u200d\ud83e\uddd1\ud83c[\udffb-\udfff]|\ud83e\uddd1\ud83c\udfff\u200d\ud83e\udeef\u200d\ud83e\uddd1\ud83c[\udffb-\udffe]|\ud83d\udc68\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d\udc68|\ud83d\udc69\u200d\u2764\ufe0f\u200d\ud83d\udc8b\u200d\ud83d[\udc68\udc69]|\ud83e\udef1\ud83c\udffb\u200d\ud83e\udef2\ud83c[\udffc-\udfff]|\ud83e\udef1\ud83c\udffc\u200d\ud83e\udef2\ud83c[\udffb\udffd-\udfff]|\ud83e\udef1\ud83c\udffd\u200d\ud83e\udef2\ud83c[\udffb\udffc\udffe\udfff]|\ud83e\udef1\ud83c\udffe\u200d\ud83e\udef2\ud83c[\udffb-\udffd\udfff]|\ud83e\udef1\ud83c\udfff\u200d\ud83e\udef2\ud83c[\udffb-\udffe]|\ud83d\udc68\u200d\u2764\ufe0f\u200d\ud83d\udc68|\ud83d\udc69\u200d\u2764\ufe0f\u200d\ud83d[\udc68\udc69]|\ud83e\uddd1\u200d\ud83e\udd1d\u200d\ud83e\uddd1|\ud83d\udc6f\ud83c\udffb\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udffb\u200d\u2642\ufe0f|\ud83d\udc6f\ud83c\udffc\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udffc\u200d\u2642\ufe0f|\ud83d\udc6f\ud83c\udffd\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udffd\u200d\u2642\ufe0f|\ud83d\udc6f\ud83c\udffe\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udffe\u200d\u2642\ufe0f|\ud83d\udc6f\ud83c\udfff\u200d\u2640\ufe0f|\ud83d\udc6f\ud83c\udfff\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udffb\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udffb\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udffc\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udffc\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udffd\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udffd\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udffe\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udffe\u200d\u2642\ufe0f|\ud83e\udd3c\ud83c\udfff\u200d\u2640\ufe0f|\ud83e\udd3c\ud83c\udfff\u200d\u2642\ufe0f|\ud83d\udc6f\u200d\u2640\ufe0f|\ud83d\udc6f\u200d\u2642\ufe0f|\ud83e\udd3c\u200d\u2640\ufe0f|\ud83e\udd3c\u200d\u2642\ufe0f|\ud83d\udc6b\ud83c[\udffb-\udfff]|\ud83d\udc6c\ud83c[\udffb-\udfff]|\ud83d\udc6d\ud83c[\udffb-\udfff]|\ud83d\udc6f\ud83c[\udffb-\udfff]|\ud83d\udc8f\ud83c[\udffb-\udfff]|\ud83d\udc91\ud83c[\udffb-\udfff]|\ud83e\udd1d\ud83c[\udffb-\udfff]|\ud83e\udd3c\ud83c[\udffb-\udfff]|\ud83d[\udc6b-\udc6d\udc6f\udc8f\udc91]|\ud83e[\udd1d\udd3c])|(?:\ud83d[\udc68\udc69]|\ud83e\uddd1)(?:\ud83c[\udffb-\udfff])?\u200d(?:\u2695\ufe0f|\u2696\ufe0f|\u2708\ufe0f|\ud83c[\udf3e\udf73\udf7c\udf84\udf93\udfa4\udfa8\udfeb\udfed]|\ud83d[\udcbb\udcbc\udd27\udd2c\ude80\ude92]|\ud83e[\uddaf-\uddb3\uddbc\uddbd\ude70])(?:\u200d\u27a1\ufe0f)?|(?:\ud83c[\udfcb\udfcc]|\ud83d[\udd74\udd75]|\u26f9)((?:\ud83c[\udffb-\udfff]|\ufe0f)\u200d[\u2640\u2642]\ufe0f(?:\u200d\u27a1\ufe0f)?)|(?:\ud83c[\udfc3\udfc4\udfca]|\ud83d[\udc6e\udc70\udc71\udc73\udc77\udc81\udc82\udc86\udc87\ude45-\ude47\ude4b\ude4d\ude4e\udea3\udeb4-\udeb6]|\ud83e[\udd26\udd35\udd37-\udd39\udd3d\udd3e\uddb8\uddb9\uddcd-\uddcf\uddd4\uddd6-\udddd])(?:\ud83c[\udffb-\udfff])?\u200d[\u2640\u2642]\ufe0f(?:\u200d\u27a1\ufe0f)?|(?:\ud83d\udc68\u200d\ud83d\udc68\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc68\u200d\ud83d\udc68\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83d\udc69\u200d\ud83d\udc69\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc69\u200d\ud83d\udc69\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83e\uddd1\u200d\ud83e\uddd1\u200d\ud83e\uddd2\u200d\ud83e\uddd2|\ud83d\udc68\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc68\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83d\udc68\u200d\ud83d\udc68\u200d\ud83d[\udc66\udc67]|\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d[\udc66\udc67]|\ud83d\udc69\u200d\ud83d\udc66\u200d\ud83d\udc66|\ud83d\udc69\u200d\ud83d\udc67\u200d\ud83d[\udc66\udc67]|\ud83d\udc69\u200d\ud83d\udc69\u200d\ud83d[\udc66\udc67]|\ud83e\uddd1\u200d\ud83e\uddd1\u200d\ud83e\uddd2|\ud83e\uddd1\u200d\ud83e\uddd2\u200d\ud83e\uddd2|\ud83d\udc41\ufe0f\u200d\ud83d\udde8\ufe0f|\ud83c\udff3\ufe0f\u200d\u26a7\ufe0f|\ud83c\udff3\ufe0f\u200d\ud83c\udf08|\ud83d\ude36\u200d\ud83c\udf2b\ufe0f|\u26d3\ufe0f\u200d\ud83d\udca5|\u2764\ufe0f\u200d\ud83d\udd25|\u2764\ufe0f\u200d\ud83e\ude79|\ud83c\udf44\u200d\ud83d\udfeb|\ud83c\udf4b\u200d\ud83d\udfe9|\ud83c\udff4\u200d\u2620\ufe0f|\ud83d\udc15\u200d\ud83e\uddba|\ud83d\udc26\u200d\ud83d\udd25|\ud83d\udc3b\u200d\u2744\ufe0f|\ud83d\udc68\u200d\ud83d[\udc66\udc67]|\ud83d\udc69\u200d\ud83d[\udc66\udc67]|\ud83d\ude2e\u200d\ud83d\udca8|\ud83d\ude35\u200d\ud83d\udcab|\ud83d\ude42\u200d\u2194\ufe0f|\ud83d\ude42\u200d\u2195\ufe0f|\ud83e\uddd1\u200d\ud83e\uddd2|\ud83e\uddde\u200d\u2640\ufe0f|\ud83e\uddde\u200d\u2642\ufe0f|\ud83e\udddf\u200d\u2640\ufe0f|\ud83e\udddf\u200d\u2642\ufe0f|\ud83d\udc08\u200d\u2b1b|\ud83d\udc26\u200d\u2b1b)|[#*0-9]\ufe0f?\u20e3|(?:(?:\ud83c[\udd70\udd71\udd7e\udd7f\ude02\ude37\udf21\udf24-\udf2c\udf36\udf7d\udf96\udf97\udf99-\udf9b\udf9e\udf9f\udfcd\udfce\udfd4-\udfdf\udff3\udff5\udff7]|\ud83d[\udc3f\udc41\udcfd\udd49\udd4a\udd6f\udd70\udd73\udd76-\udd79\udd87\udd8a-\udd8d\udda5\udda8\uddb1\uddb2\uddbc\uddc2-\uddc4\uddd1-\uddd3\udddc-\uddde\udde1\udde3\udde8\uddef\uddf3\uddfa\udecb\udecd-\udecf\udee0-\udee5\udee9\udef0\udef3]|[©®\u203c\u2049\u2122\u2139\u2194-\u2199\u21a9\u21aa\u2328\u23cf\u23ed-\u23ef\u23f1\u23f2\u23f8-\u23fa\u24c2\u25aa\u25ab\u25b6\u25c0\u25fb\u25fc\u2600-\u2604\u260e\u2611\u2618\u2620\u2622\u2623\u2626\u262a\u262e\u262f\u2638-\u263a\u2640\u2642\u265f\u2660\u2663\u2665\u2666\u2668\u267b\u267e\u2692\u2694-\u2697\u2699\u269b\u269c\u26a0\u26a7\u26b0\u26b1\u26c8\u26cf\u26d1\u26d3\u26e9\u26f0\u26f1\u26f4\u26f8\u2702\u2708\u2709\u270f\u2712\u2714\u2716\u271d\u2721\u2733\u2734\u2744\u2747\u2763\u27a1\u2934\u2935\u2b05-\u2b07\u3030\u303d\u3297\u3299])\ufe0f)|(?:\ud83c[\udc04\ude1a\ude2f]|[\u231a\u231b\u25fd\u25fe\u2614\u2615\u2648-\u2653\u267f\u2693\u26a1\u26aa\u26ab\u26bd\u26be\u26c4\u26c5\u26d4\u26ea\u26f2\u26f3\u26f5\u26fa\u26fd\u2757\u2764\u2b1b\u2b1c\u2b50\u2b55])(?:\ufe0f|(?!\ufe0e))|(?:(?:\ud83e\udef0)(?:\ufe0f|(?!\ufe0e))|(?:\ud83c\udfc3|\ud83d\udeb6|\ud83e\uddce)(?:\ud83c[\udffb-\udfff])?(?:\u200d\u27a1\ufe0f)?|(?:\ud83c[\udf85\udfc2\udfc4\udfc7\udfca]|\ud83d[\udc42\udc43\udc46-\udc50\udc66-\udc69\udc6e\udc70-\udc78\udc7c\udc81-\udc83\udc85-\udc87\udcaa\udd7a\udd95\udd96\ude45-\ude47\ude4b-\ude4f\udea3\udeb4\udeb5\udec0\udecc]|\ud83e[\udd0c\udd0f\udd18-\udd1c\udd1e\udd1f\udd26\udd30-\udd39\udd3d\udd3e\udd77\uddb5\uddb6\uddb8\uddb9\uddbb\uddcd\uddcf\uddd1-\udddd\udec3-\udec5\udef1-\udef8]|[\u270a\u270b]))(?:\ud83c[\udffb-\udfff])?|(?:\ud83c\udff4\udb40\udc67\udb40\udc62\udb40\udc65\udb40\udc6e\udb40\udc67\udb40\udc7f|\ud83c\udff4\udb40\udc67\udb40\udc62\udb40\udc73\udb40\udc63\udb40\udc74\udb40\udc7f|\ud83c\udff4\udb40\udc67\udb40\udc62\udb40\udc77\udb40\udc6c\udb40\udc73\udb40\udc7f|\ud83c\udde6\ud83c[\udde8-\uddec\uddee\uddf1\uddf2\uddf4\uddf6-\uddfa\uddfc\uddfd\uddff]|\ud83c\udde7\ud83c[\udde6\udde7\udde9-\uddef\uddf1-\uddf4\uddf6-\uddf9\uddfb\uddfc\uddfe\uddff]|\ud83c\udde8\ud83c[\udde6\udde8\udde9\uddeb-\uddee\uddf0-\uddf7\uddfa-\uddff]|\ud83c\udde9\ud83c[\uddea\uddec\uddef\uddf0\uddf2\uddf4\uddff]|\ud83c\uddea\ud83c[\udde6\udde8\uddea\uddec\udded\uddf7-\uddfa]|\ud83c\uddeb\ud83c[\uddee-\uddf0\uddf2\uddf4\uddf7]|\ud83c\uddec\ud83c[\udde6\udde7\udde9-\uddee\uddf1-\uddf3\uddf5-\uddfa\uddfc\uddfe]|\ud83c\udded\ud83c[\uddf0\uddf2\uddf3\uddf7\uddf9\uddfa]|\ud83c\uddee\ud83c[\udde8-\uddea\uddf1-\uddf4\uddf6-\uddf9]|\ud83c\uddef\ud83c[\uddea\uddf2\uddf4\uddf5]|\ud83c\uddf0\ud83c[\uddea\uddec-\uddee\uddf2\uddf3\uddf5\uddf7\uddfc\uddfe\uddff]|\ud83c\uddf1\ud83c[\udde6-\udde8\uddee\uddf0\uddf7-\uddfb\uddfe]|\ud83c\uddf2\ud83c[\udde6\udde8-\udded\uddf0-\uddff]|\ud83c\uddf3\ud83c[\udde6\udde8\uddea-\uddec\uddee\uddf1\uddf4\uddf5\uddf7\uddfa\uddff]|\ud83c\uddf4\ud83c\uddf2|\ud83c\uddf5\ud83c[\udde6\uddea-\udded\uddf0-\uddf3\uddf7-\uddf9\uddfc\uddfe]|\ud83c\uddf6\ud83c\udde6|\ud83c\uddf7\ud83c[\uddea\uddf4\uddf8\uddfa\uddfc]|\ud83c\uddf8\ud83c[\udde6-\uddea\uddec-\uddf4\uddf7-\uddf9\uddfb\uddfd-\uddff]|\ud83c\uddf9\ud83c[\udde6\udde8\udde9\uddeb-\udded\uddef-\uddf4\uddf7\uddf9\uddfb\uddfc\uddff]|\ud83c\uddfa\ud83c[\udde6\uddec\uddf2\uddf3\uddf8\uddfe\uddff]|\ud83c\uddfb\ud83c[\udde6\udde8\uddea\uddec\uddee\uddf3\uddfa]|\ud83c\uddfc\ud83c[\uddeb\uddf8]|\ud83c\uddfd\ud83c\uddf0|\ud83c\uddfe\ud83c[\uddea\uddf9]|\ud83c\uddff\ud83c[\udde6\uddf2\uddfc]|\ud83c[\udccf\udd8e\udd91-\udd9a\udde6-\uddff\ude01\ude32-\ude36\ude38-\ude3a\ude50\ude51\udf00-\udf20\udf2d-\udf35\udf37-\udf7c\udf7e-\udf84\udf86-\udf93\udfa0-\udfc1\udfc5\udfc6\udfc8\udfc9\udfcf-\udfd3\udfe0-\udff0\udff4\udff8-\udfff]|\ud83d[\udc00-\udc3e\udc40\udc44\udc45\udc51-\udc65\udc6a\udc79-\udc7b\udc7d-\udc80\udc84\udc88-\udc8e\udc90\udc92-\udca9\udcab-\udcfc\udcff-\udd3d\udd4b-\udd4e\udd50-\udd67\udda4\uddfb-\ude44\ude48-\ude4a\ude80-\udea2\udea4-\udeb3\udeb7-\udebf\udec1-\udec5\uded0-\uded2\uded5-\uded8\udedc-\udedf\udeeb\udeec\udef4-\udefc\udfe0-\udfeb\udff0]|\ud83e[\udd0d\udd0e\udd10-\udd17\udd20-\udd25\udd27-\udd2f\udd3a\udd3f-\udd45\udd47-\udd76\udd78-\uddb4\uddb7\uddba\uddbc-\uddcc\uddd0\uddde-\uddff\ude70-\ude7c\ude80-\ude8a\ude8e-\udec2\udec6\udec8\udecd-\udedc\udedf-\udeea\udeef]|[\u23e9-\u23ec\u23f0\u23f3\u26ce\u2705\u2728\u274c\u274e\u2753-\u2755\u2795-\u2797\u27b0\u27bf\ue50a])|\ufe0f/g;
})), eh = (/* @__PURE__ */ e(((e) => {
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
	var n = (t = dm()) && t.__esModule ? t : { default: t }, r = e.TypeName = "emoji", i = /\uFE0F/g, a = "‍", o = function(e) {
		return e.indexOf(a) < 0 ? e.replace(i, "") : e;
	};
	function s(e) {
		for (var t = [], n = 0, r = 0, i = 0; i < e.length;) n = e.charCodeAt(i++), r ? (t.push((65536 + (r - 55296 << 10) + (n - 56320)).toString(16)), r = 0) : n > 55296 && n <= 56319 ? r = n : t.push(n.toString(16));
		return t;
	}
})))();
function th(e) {
	return (0, eh.parse)(e, { buildUrl: (e) => e });
}
function nh(e) {
	let t = th(e);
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
var rh;
function ih() {
	return rh ??= JSON.parse(ap("noto.json").toString("utf8"));
}
var ah = /* @__PURE__ */ new Map();
function oh(e) {
	return ah.has(e) || ah.set(e, op(e)), ah.get(e);
}
function sh(e, t) {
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
function ch(e, t) {
	let n = t?.primary(), r = [];
	n && r.push(n.bytes), r.push(oh("NotoSansSC.ttf.gz"));
	for (let t of ih().extras) n?.name !== t.name && sh(t, e) && r.push(oh(t.file));
	return t?.fallbacks(e, r, n?.name), {
		fontBuffers: r,
		defaultFontFamily: n?.name ?? "Noto Sans SC"
	};
}
function lh(e) {
	let { fs: t, path: n, crypto: r } = ip, { revision: i, fonts: a } = ih(), o = n.join(e.dataPath, "fonts"), s = (e) => n.join(o, e.id + ".ttf"), c = (e, t) => e.length === t.size && r.createHash("sha256").update(e).digest("hex") === t.sha256, l = new Set(a.filter((e) => t.existsSync(s(e))).map((e) => e.id)), u = e.get("noto-primary") ?? "", d = (e) => {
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
				if (!l.has(i.id) || i.name === n || i.size > r || !sh(i, e)) continue;
				let a = f(i);
				a && (t.push(a), r -= a.length);
			}
		}
	};
}
// src/mask.ts
var uh = class {
	next = /* @__PURE__ */ new Map();
	terminal = !1;
};
function dh(e) {
	return e.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}
function eg() {
	let e = new uh();
	for (let t of ap("politics.txt").toString("utf8").split(/\r?\n/)) {
		let n = dh(t);
		if (!n) continue;
		let r = e;
		for (let e of n) {
			let t = r.next.get(e);
			t || (t = new uh(), r.next.set(e, t)), r = t;
		}
		r.terminal = !0;
	}
	if (!e.next.size) throw Error("政治词库为空");
	return e;
}
var tg;
function $(e) {
	if (!e) return e;
	let t = tg ??= eg(), n = Array.from(e), r = [], i = [];
	for (let e = 0; e < n.length; e++) for (let t of dh(n[e])) r.push(t), i.push(e);
	for (let e = 0; e < r.length; e++) {
		let a = t, o = -1;
		for (let t = e; t < r.length && (a = a.next.get(r[t])); t++) a.terminal && (o = i[t]);
		for (let t = i[e]; t <= o; t++) n[t] !== "\n" && n[t] !== "\r" && (n[t] = "*");
	}
	return n.join("");
}
function ng(e) {
	return {
		...e,
		id: $(e.id),
		name: $(e.name),
		handle: $(e.handle),
		date: Number.isFinite(Date.parse(e.date)) ? e.date : $(e.date),
		replyingTo: e.replyingTo && $(e.replyingTo),
		blocks: e.blocks.map((e) => "text" in e ? {
			...e,
			text: $(e.text)
		} : e),
		quote: e.quote && ng(e.quote)
	};
}
// src/edges.ts
var rg = 10, ig = 128, ag = 768, og = 80;
function sg(e, t, n, r) {
	return (Math.abs(e[t] - n[r]) + Math.abs(e[t + 1] - n[r + 1]) + Math.abs(e[t + 2] - n[r + 2])) / 3;
}
function cg(e, t) {
	return (e[t] + 2 * e[t + 1] + e[t + 2]) / 4;
}
function lg(e, t) {
	let n = ag / ig, r = 0, i = 0, a = 0, o = 0, s = 0, c = 0;
	for (let l = 0; l < ag; l += n) {
		let u = 0, d = 0, f = 0, p = 0, m = 0, h = 0;
		for (let r = l; r < l + n; r++) {
			let n = r * og + 36, i = n + 4;
			if (e[n + 3] < 240 || t[i + 3] < 240) continue;
			u++, d += sg(e, n, t, i);
			for (let r = 0; r < 9; r++) {
				let a = n - 4 * r, o = i + 4 * r;
				f += (sg(e, a, e, a - 4) + sg(t, o, t, o + 4)) / 18;
			}
			let a = r ? -80 : og, o = cg(e, n) - cg(e, n + a), s = cg(t, i) - cg(t, i + a);
			p += Math.abs(o - s), h += (Math.abs(o) + Math.abs(s)) / 2;
			let c = (r >= 53 ? -53 : 53) * og, l = (r + 155 < ag ? 155 : -155) * og;
			m += (sg(e, n, t, i + c) + sg(e, n + l, t, i)) / 2;
		}
		if (u < n / 2) continue;
		r++, d /= u, f /= u, p /= u, m /= u, h /= u;
		let g = d <= 7 + 2.2 * f && p <= 8 + 1.6 * f + h;
		g && i++, m < 9 && h < 3 || (a++, s += d, c += m, g && d + 3 < m * .8 && o++);
	}
	return {
		match: r >= ig / 2 && a >= ig / 8 && i >= .78 * r && o >= .55 * a && s < .62 * c,
		valid: r,
		smooth: i,
		informative: a,
		aligned: o,
		meanGap: s / (a || 1),
		meanShifted: c / (a || 1)
	};
}
async function ug(e, t, n) {
	if (e.length < 2 || e.some((e) => e.width < rg || e.height < 16)) return !1;
	let r;
	for (let [i, a] of e.entries()) {
		if (n?.throwIfAborted(), a.data === e[i - 1]?.data) return !1;
		let o = await t(a, ag, rg, n);
		if (r && !lg(r, o).match) return !1;
		r = o;
	}
	return !0;
}
// src/size.ts
async function dg(e, n, r, i) {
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
var e_ = [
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
], t_ = /[（《「『【“‘(\[]/u, n_ = /[，。、；：！？”’）》」』】…,.!?;:%)\]]/u, r_ = /[a-zA-Z0-9_]/;
function i_(e, t, n) {
	let r = [];
	for (let i of e.replaceAll("	", "    ").split(/\r?\n/)) {
		let e = nh(i);
		e.length || r.push("");
		let a = 0;
		for (; a < e.length;) {
			let i = a, o = 0, s = a;
			for (; i < e.length;) {
				let r = e[i], c = e[i - 1];
				if (!c || t_.test(c) || n_.test(r) || /\s/.test(r) || r_.test(c) && r_.test(r) || (s = i), (o += r.length > 1 ? 100 : e_[r.codePointAt(0) - 32] ?? 100) * n > t * 97 && i > a) break;
				i++;
			}
			for (i < e.length && s > a && (i = s), r.push(e.slice(a, i).join("").trimEnd()), a = i; e[a] === " ";) a++;
		}
	}
	return r;
}
async function a_(e, t, n, r) {
	let i = /* @__PURE__ */ new Map();
	for (let a of E(e)) r?.throwIfAborted(), i.set(a, n.photo(t.get(a)));
	let a = {
		posts: e.posts.map(ng),
		missing: e.missing && $(e.missing)
	}, { text: o, muted: s } = Z, c = /* @__PURE__ */ new Set(), l = [];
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
		let s = th(n), u = a === "middle" && s.length ? e - r / 2 : e, d = 0;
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
					e > 127 && c.add(e), u += (e_[e - 32] ?? 100) * r / 100;
				}
			}
		}
		for (let e of s) f(n.slice(d, e.indices[0])), rm(e.url) ? (l.push({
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
	async function p(e, t, a, c = !1) {
		let m = c ? 18 : 23, h = a + m, g = 720 - 2 * h, _ = c ? 56 : 82, v = c ? 35 : 54, y = e.name || e.handle || "X", b = e.avatar && i.get(e.avatar), x = {
			kind: "rect",
			x: a,
			y: t,
			w: 720 - a * 2,
			h: 0,
			radius: c ? 22 : 30,
			fill: c ? Z.inset : Z.panel,
			stroke: 2
		};
		l.push(x);
		let S = t + m + (c ? 0 : 6);
		function C(e, t, n = o, r = 12) {
			let i = Math.round(t * 1.42);
			for (let r of i_(e, g, t)) r && d(h, S + t, r, t, n), S += r ? i : Math.ceil(t * .7);
			S += r;
		}
		let w = e.blocks.flatMap((e) => "pictures" in e ? e.pictures : []), T = await ug(w.map((e) => i.get(e.url)), n.sample, r);
		function E(e) {
			let t = e.map((e) => i.get(e.url)), n = t.reduce((e, t) => Math.max(e, t.height), 0), r = t.map((e) => ({
				image: e,
				width: e.width * n / e.height
			})), a = r.reduce((e, t) => e + t.width, 0), o = t.length > 1 && a * 9 > n * 20, [c, l] = o ? [n, a] : [a, n], u = Math.min(g / c, 3200 / l), d = Math.max(1, c * u), p = Math.max(1, l * u);
			S += 8, f(r.map((e) => ({
				image: e.image,
				width: e.width * u
			})), h + (g - d) / 2, S, d, p, x.fill, o ? "rotate" : "photo"), S += p + 10;
			for (let t of e) t.label && C($(t.label) + " · 预览", 17, s);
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
			fill: Z.border
		}), d(h + _ / 2, S + _ / 2 + 10, nh(y)[0], 30, o, "middle")), u("x", h + g - v - 12, S + (_ - v) / 2, v);
		let te = h + _ + 14, D = c ? 21 : 28, O = g - _ - v - 50, ne = i_(y + (e.verified ? " ✓" : ""), O, D), k = i_("@" + e.handle, O, D - 1), A = Math.round(D * 1.35);
		S += Math.max(0, (_ - (ne.length + k.length) * A) / 2);
		for (let e of ne) d(te, S + D, e, D, o, "start", !0), S += A;
		for (let e of k) d(te, S + D - 1, e, D - 1, s), S += A;
		S = Math.max(S, ee + _) + (c ? 12 : 18), e.replyingTo && (u("replyTo", h, S + 3, 18), d(h + 24, S + 18, "@" + e.replyingTo, 18, s), S += 38);
		for (let t of e.blocks) if ("pictures" in t) {
			if (T) t.pictures[0] === w[0] && E(w);
			else for (let e of t.pictures) E([e]);
		} else {
			let e = t.style === "heading" || t.style === "title" ? 30 : t.style === "aside" ? 18 : c ? 22 : 26;
			C(t.text, e, t.style === "aside" ? s : o);
		}
		e.quote && (S = await p(e.quote, S + 8, h, !0) + 10);
		let { metrics: j, info: M, extra: re } = up(e);
		if (j.length) {
			S += c ? 6 : 14;
			let e = c ? 24 : 32, t = c ? 19 : 25, n = c ? 8 : 11, r = j.map(({ key: r, count: i }) => {
				let a = Array.from(i).reduce((e, n) => e + (e_[n.charCodeAt(0) - 32] ?? 100) * t / 100, 0);
				return {
					key: r,
					count: i,
					width: e + n + a
				};
			}), i = r.reduce((e, t) => e + t.width, 0), a = Math.min(1, g / (i + 18 * (r.length - 1))), s = (g / a - i) / Math.max(1, r.length - 1), l = 0;
			for (let i of r) u(i.key, h + l * a, S, e * a), d(h + (l + e + n) * a, S + (e + t * .72) * a / 2, i.count, t * a, i.key === "喜欢" ? Z.like : o), l += i.width + s;
			S += Math.ceil(a * e) + 12;
		}
		let N = c ? 13 : 14;
		if (C(M, N, s, 0), re.length) {
			let e = re.reduce((e, t) => e + 36 + t.count.length * 8, 0) - 14;
			Array.from(M).reduce((e, t) => e + (e_[t.charCodeAt(0) - 32] ?? 100) * N / 100, 0) + e + 12 > g && (S += 21);
			let t = h + g - e;
			for (let e of re) u(e.key, t, S - 19, 17), d(t + 22, S - 6, e.count, 14, s), t += 36 + e.count.length * 8;
		}
		let ie = S + m - 4;
		return x.h = ie - t, ie;
	}
	let m = 20;
	a.missing && (d(24, m + 17, "更早的上文未展开 · x.com/i/status/" + a.missing, 17, s), m += 36);
	for (let e of a.posts) m = await p(e, m, 20) + 20;
	return {
		draw: l,
		height: Math.ceil(m),
		points: c
	};
}
async function o_(e, t, n, r) {
	n.throwIfAborted();
	let i = um();
	try {
		let { draw: a, height: o, points: s } = await a_(e, t, i, n);
		n.throwIfAborted();
		let c = ch(s, r);
		return await i.fonts(c.fontBuffers, c.defaultFontFamily), await dg(o, 1080, n, (e) => i.encode(a, e, o, n));
	} finally {
		i.free();
	}
}
// src/index.ts
function s_(e) {
	let t = e.segments?.map((e) => e.type === "text" ? e.text : " ").join("") ?? e.text, n = /* @__PURE__ */ new Map();
	for (let [e, r] of t.matchAll(C)) r && !n.has(r) && n.set(r, e.replace(/[.:?]+$/, ""));
	return n;
}
function c_(e) {
	return [...s_(e).keys()];
}
function l_(e, t, n, r) {
	let i = String(e ?? "").trim();
	if (!i) return t;
	let a = Number(i);
	if (!/^\d+$/.test(i) || a < 1 || a > n) throw Error(`${r}需填写 1 至 ${n} 的整数`);
	return a;
}
var u_ = {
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
		em();
		let t = lh(e), { values: n } = e, r = l_(n.depth, 12, 40, "回复链最多显示帖数"), i = l_(n.maxLinks, 3, 10, "每条消息最多处理的链接数"), a = Promise.resolve();
		e.action("test-render", async (n, r) => {
			let i = AbortSignal.any([
				e.signal,
				r,
				AbortSignal.timeout(15e3)
			]), o = a.then(async () => {
				let e = await o_({ posts: [{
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
			let l = [...s_(o)].slice(0, i);
			if (!l.length) return;
			let u = AbortSignal.any([e.signal, s.signal]), d = a.then(async () => {
				for (let [i, a] of l) {
					if (u.aborted) return;
					let s = AbortSignal.any([u, AbortSignal.timeout(9e4)]);
					try {
						let l = await _(i, (t) => w(e.fetch, n, t, s, t === i ? a : void 0), r, s), u = await o_(l, await ee(e.fetch, l, s), s, t);
						s.throwIfAborted();
						let d = $(i).replaceAll("*", "_");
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
export { u_ as default, c_ as links };
