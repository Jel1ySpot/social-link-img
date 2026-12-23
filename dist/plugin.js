import { spawn as e } from "node:child_process";
import { mkdtemp as t, rm as n } from "node:fs/promises";
import { tmpdir as r } from "node:os";
import { join as i } from "node:path";
var a = (e) => e.type === "image" || e.type === "audio" || e.type === "video" || e.type === "file";
function o(e) {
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
function s(e, t, n = !1) {
	if (e !== void 0 || n) {
		if (typeof e != "string" || !e || e.length > t || /[\0-\x1f\x7f]/.test(e)) throw Error("消息段属性无效");
		return e;
	}
}
function c(e, t) {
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
function l(e) {
	if (!e || typeof e != "object" || Array.isArray(e) || Object.keys(e).length > 32) throw Error("消息段属性无效");
	let t = {};
	for (let [n, r] of Object.entries(e)) {
		if (!/^[a-z][\w.-]{0,63}$/i.test(n) || Object.hasOwn(Object.prototype, n) || typeof r != "string" || r.includes("\0")) throw Error("消息段属性无效");
		t[n] = r;
	}
	return t;
}
function u(e) {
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
		let o = s(e.name, 255), u = (e) => {
			let t = l(e);
			if ((n += JSON.stringify(t).length) > 65536) throw Error("扩展消息段数据过大");
			return t;
		};
		if (i === "custom") {
			let t = s(e.kind, 100, !0);
			if (!/^[a-z][\w-]*:[\w.-]+$/i.test(t)) throw Error("扩展消息段需要命名空间");
			return {
				type: i,
				kind: t,
				name: o,
				data: u(e.data),
				expandable: e.expandable === !0
			};
		}
		if (i === "at" || i === "face") {
			let t = s(e.id, 128, !0);
			if (!t.trim()) throw Error("无效的消息段 ID");
			return i === "at" ? {
				type: i,
				id: t,
				name: o
			} : {
				type: i,
				id: t,
				name: o,
				emoji: s(e.emoji, 32)
			};
		}
		if (!a(e)) throw Error("未知的消息段类型");
		let d = s(e.ref, 2048), f = e.src === void 0 ? void 0 : c(e.src, e.type);
		if (!f && !d) throw Error("缺少媒体来源");
		let p = e.size;
		if (f?.startsWith("data:") && (p = (f.length - f.indexOf(",") - 1) * 3 / 4 - (f.endsWith("==") ? 2 : +!!f.endsWith("=")), t += p), p !== void 0 && (!Number.isSafeInteger(p) || p < 0)) throw Error("无效的文件大小");
		if (++r > 12 || t > 8388608) throw Error("每条消息最多 12 个附件，内嵌数据合计不超过 8 MiB");
		return {
			type: e.type,
			src: f,
			ref: d,
			name: o,
			size: p,
			options: e.options ? u(e.options) : void 0
		};
	});
}
var d = {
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
		let t = u(e), n = t.map(o).join("");
		if (!n.trim() || n.length > 16e3) throw Error("消息为空或过长");
		return {
			segments: t,
			text: n
		};
	}
}, f = (e) => Array.isArray(e) ? e.filter((e) => e && typeof e == "object") : [], p = (e) => typeof e == "string" ? e : "", m = (e) => /^[1-9]\d{0,19}$/.test(p(e)) ? p(e) : void 0, h = (e) => e.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
function g(e) {
	let t = [];
	e.title && t.push({
		style: "title",
		text: p(e.title)
	});
	let n = e.content_state, r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Set();
	function a(e) {
		let t = e?.media_info, n = p(t?.original_img_url || t?.preview_image?.original_img_url);
		if (n) return {
			url: n,
			alt: p(e?.media_metadata?.alt_text?.text)
		};
	}
	let o = a(e.cover_media);
	o && (t.push({ pictures: [o] }), i.add(o.url));
	for (let t of f(e.media_entities)) {
		let e = a(t);
		e && r.set(String(t.media_id ?? t.id), e);
	}
	let s = new Map(f(n?.entityMap).map((e) => [String(e.key), e.value])), c = 0;
	for (let e of f(n?.blocks)) {
		let n = p(e.text), a = [];
		for (let t of f(e.entityRanges).reverse()) {
			let e = s.get(String(t.key))?.data;
			if (e) {
				for (let t of f(e.mediaItems)) {
					let e = r.get(String(t.mediaId));
					e && (a.push(e), i.add(e.url));
				}
				if (e.url) {
					let r = t.offset + t.length;
					n.slice(t.offset, r) !== e.url && (n = n.slice(0, r) + " (" + p(e.url) + ")" + n.slice(r));
				}
				m(e.tweetId) && (n += " https://x.com/i/status/" + e.tweetId), e.markdown && (n += p(e.markdown));
			}
		}
		let o = p(e.type);
		o === "ordered-list-item" ? n = ++c + ". " + n : c = 0, o === "unordered-list-item" && (n = "• " + n), (n.trim() || !a.length) && t.push({
			text: n,
			style: o.startsWith("header") ? "heading" : o === "blockquote" ? "aside" : o === "code-block" ? "code" : void 0
		}), a.length && t.push({ pictures: a });
	}
	if (!n?.blocks?.length) {
		let n = p(e.plain_text || e.preview_text);
		n && t.push({ text: n }), e.plain_text || t.push({
			text: "文章正文未返回，请打开原帖阅读全文",
			style: "aside"
		});
	}
	for (let e of r.values()) i.has(e.url) || t.push({ pictures: [e] });
	return t;
}
function _(e) {
	let t = new Map(f(e?.legacy?.binding_values).map((e) => [e.key, e.value])), n = (e) => p(t.get(e)?.string_value), r = [], i = p(t.get("thumbnail_image_large")?.image_value?.url || t.get("photo_image_full_size_large")?.image_value?.url);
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
function v(e, t = 0) {
	let n = e?.tweet ?? e, r = n?.legacy, i = n?.core?.user_results?.result, a = m(n?.rest_id ?? r?.id_str);
	if (!n || !r || !a || !i || i.privacy?.protected || i.legacy?.protected || i.__typename === "UserUnavailable") return;
	let o = n.note_tweet?.note_tweet_results?.result, s = n.article?.article_results?.result, c = o?.entity_set ?? r.entities, l = p(o?.text || r.full_text), u = f(r.extended_entities?.media ?? r.entities?.media), d = [];
	for (let e of u) {
		let t = p(e.media_url_https);
		t && (d.push({
			url: t,
			alt: p(e.ext_alt_text),
			label: e.type === "video" ? "视频" : e.type === "animated_gif" ? "GIF" : void 0
		}), e.url && (l = l.replaceAll(p(e.url), "")));
	}
	for (let e of f(c?.urls)) e.url && e.expanded_url && (l = l.replaceAll(p(e.url), () => p(e.expanded_url)));
	let y = [], b = [
		p(n.community_results?.result?.name),
		p(r.place?.full_name),
		n.edit_control?.edit_tweet_ids?.length > 1 ? "已编辑" : "",
		r.possibly_sensitive ? "可能包含敏感内容" : ""
	].filter(Boolean);
	b.length && y.push({
		text: b.join(" · "),
		style: "aside"
	}), l.trim() && y.push({ text: h(l.trimEnd()) }), d.length && y.push({ pictures: d }), s && y.push(...g(s)), y.push(..._(n.card));
	let x = t < 3 ? v(n.quoted_status_result?.result, t + 1) : void 0;
	r.is_quote_status && !x && y.push({
		text: "引用帖未展开 " + p(r.quoted_status_permalink?.expanded),
		style: "aside"
	});
	let S = p(n.birdwatch_pivot?.subtitle?.text);
	S && y.push({
		style: "aside",
		text: "社区附注 · " + S
	});
	let C = {
		回复: r.reply_count,
		转帖: r.retweet_count,
		引用: r.quote_count,
		喜欢: r.favorite_count,
		收藏: r.bookmark_count,
		浏览: n.views?.count
	}, w = [];
	for (let [e, t] of Object.entries(C)) /^\d+$/.test(String(t)) && w.push([e, String(t)]);
	return {
		id: a,
		parent: m(r.in_reply_to_status_id_str),
		replyingTo: p(r.in_reply_to_screen_name),
		name: p(i.core?.name || i.legacy?.name),
		handle: p(i.core?.screen_name || i.legacy?.screen_name),
		avatar: p(i.avatar?.image_url || i.legacy?.profile_image_url_https),
		verified: !!(i.is_blue_verified || i.verification?.verified || i.legacy?.verified),
		date: p(r.created_at),
		blocks: y,
		quote: x,
		stats: w
	};
}
function y(e) {
	let t = /* @__PURE__ */ new Map(), n = e.data, r = n?.threaded_conversation_with_injections_v2 ?? n?.threaded_conversation_with_injections;
	function i(e) {
		if (e?.promotedMetadata) return;
		let n = v(e?.tweet_results?.result);
		n && t.set(n.id, n);
	}
	for (let e of f(r?.instructions)) {
		for (let t of [...f(e.entries), e.entry]) {
			let e = t?.content;
			i(e?.itemContent);
			for (let t of f(e?.items)) i(t.item?.itemContent);
		}
		for (let t of f(e.moduleItems)) i(t.item?.itemContent);
	}
	return t;
}
async function b(e, t, n, r) {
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
var x = "aUKBHJiWfuwX9tKsR-UKhg";
function S(e, t = x) {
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
var C = class extends Error {};
function w(e) {
	let t = String(e.cookie ?? "").trim().replace(/^cookie:\s*/i, ""), n = String(e.auth ?? "").trim().replace(/^authorization:\s*/i, "").replace(/^bearer\s+/i, ""), r = String(e.xcsrf ?? "").trim().replace(/^x-csrf-token:\s*/i, "") || t.match(/(?:^|;\s*)ct0=([^;\s]+)/)?.[1];
	if (!/(?:^|;\s*)auth_token=[^;\s]+/.test(t) || /[^\x20-\x7e]/.test(t)) throw new C("请检查 X 会话 Cookie，需包含 auth_token。");
	if (!/^[\x21-\x7e]+$/.test(n)) throw new C("请检查 Authorization。");
	if (!r || !/^[\x21-\x7e]+$/.test(r)) throw new C("请填写 X-CSRF-Token 或在 Cookie 中提供 ct0。");
	return {
		cookie: t,
		authorization: "Bearer " + n,
		"x-csrf-token": r,
		"x-twitter-active-user": "yes",
		"x-twitter-auth-type": "OAuth2Session",
		"x-twitter-client-language": "zh-cn"
	};
}
async function T(e, t) {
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
async function E(e, t, n, r) {
	let i = w(t), a = await e(S(n, String(t.queryId || "").trim() || void 0), {
		redirect: "error",
		signal: AbortSignal.any([r, AbortSignal.timeout(18e3)]),
		headers: {
			...i,
			accept: "application/json",
			referer: "https://x.com/i/status/" + n
		}
	});
	if (!a.ok) throw await a.body?.cancel(), a.status === 401 || a.status === 403 ? new C("X 会话不可用，请检查 Cookie、Authorization、X-CSRF-Token 或访问权限。") : a.status === 429 ? new C("X 请求过于频繁，请稍后再试。") : a.status === 404 ? new C("X 未找到帖子或 TweetDetail 查询 ID 已变更。") : new C("X 请求失败，HTTP " + a.status);
	let o = y(JSON.parse((await T(a, 0xc00000)).toString("utf8")));
	if (!o.has(n)) throw new C("X 未返回可分享的帖子，请检查链接、会话或可见范围。");
	return o;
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
			try {
				let r = new URL(t);
				if (r.origin !== "https://pbs.twimg.com" || r.username || r.password) continue;
				r.pathname.startsWith("/media/") && r.searchParams.set("name", "large");
				let i = await e(r.href, {
					redirect: "error",
					signal: AbortSignal.any([n, AbortSignal.timeout(12e3)])
				}), o = i.headers.get("content-type")?.split(";")[0]?.toLowerCase();
				if (!i.ok || !o || !/^image\/(jpeg|png|webp|gif|avif)$/.test(o)) {
					await i.body?.cancel();
					continue;
				}
				let l = await T(i, Math.min(8 * s, c));
				if (l.length > c) continue;
				c -= l.length, a.set(t, `data:${o};base64,${l.toString("base64")}`);
			} catch {
				n.throwIfAborted();
			}
		}
	})), a;
}
// src/card.ts
var O = "\n*{box-sizing:border-box}\nbody{margin:0;width:720px;padding:24px;background:#e8eff5;color:#122133;font:21px/1.55 \"Noto Sans CJK SC\",\"Microsoft YaHei\",Arial,sans-serif;overflow-wrap:anywhere}\nmain{background:white;border-radius:22px;overflow:hidden;box-shadow:0 4px 16px #1a40620e}\nheader, .author, .metrics, .who, .gallery, .source{display:flex;align-items:center}\nheader{gap:13px;font-size:17px;font-weight:600;padding:19px 28px 17px;border-bottom:1px solid #e7edf2}\nheader svg{width:24px;height:24px}\n#page{margin-left:auto;font-size:15px;font-weight:500;color:#597087;font-variant-numeric:tabular-nums}\n#window{overflow:hidden}\n#flow{padding:0 28px}\narticle{padding:24px 0}\narticle + article{border-top:1px solid #dbe4ee}\n.author{gap:14px;margin-bottom:17px}\n.avatar{background:#e8f3fc;color:#1478b7;flex:none;width:54px;height:54px;display:grid;place-items:center;border-radius:50%;overflow:hidden;font-size:24px;font-weight:bold}\n.avatar img{width:100%;height:100%;object-fit:cover}\n.who{font-weight:700;gap:6px;line-height:1.35}\n.who svg{width:19px;height:19px;flex:none}\nsmall,.meta,.source,.reply,figcaption{color:#597087;font-size:16px;line-height:1.55}\n.tag{margin-left:auto;flex:none;color:#0775ba;background:#edf7ff;padding:4px 11px;border-radius:20px;font-size:15px;font-weight:600}\n.reply{color:#087dbe;margin:-4px 0 10px}\np{margin:0;white-space:pre-wrap;min-height:1.55em;line-height:1.6}\np+p{margin-top:10px}\n.title,.heading{font-size:29px;font-weight:700;margin:16px 0 10px;line-height:1.45}\n.heading{font-size:24px}\n.aside,.code{color:#344e68;background:#f3f7fb;border-radius:12px;font-size:18px;padding:12px 16px;margin:14px 0}\n.code{font-family:monospace}\n.gallery{gap:9px;margin:12px 0;align-items:stretch}\nfigure{margin:0;flex:1;min-width:0;position:relative;border-radius:14px;border:1px solid #e6ecf2;overflow:hidden;background:#f6f8fa;display:grid;place-items:center}\nfigure img{width:100%;height:auto;max-height:1160px;object-fit:contain;display:block}\nfigure span{position:absolute;bottom:10px;left:10px;color:white;background:#102334ce;border-radius:7px;padding:3px 9px;font-size:15px}\nfigcaption{margin:8px 0}\nblockquote{margin:16px 0 0;padding:0 18px;border:1px solid #dbe4ee;border-radius:16px;font-size:19px}\nblockquote article{padding:16px 0}\nblockquote .avatar{width:40px;height:40px}\n.metrics{flex-wrap:wrap;gap:5px 16px;font-size:15px;color:#52667a;margin-top:16px;padding-top:12px;border-top:1px solid #edf1f5}\n.metrics span{white-space:nowrap}\n.metrics b{color:#142a40;font-size:16px;font-weight:600;margin-right:4px}\n.source{margin-top:9px;color:#137bb9;font-size:15px}\n.missing{padding:16px 0 0;font-size:16px;color:#60758a}\n", k = (e) => e.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"), A = "<svg viewBox=\"0 0 20 20\"><circle cx=\"10\" cy=\"10\" r=\"10\" fill=\"#168cd8\"/><path d=\"m5 10 3.5 3.5L15 6.5\" stroke=\"white\" stroke-width=\"2.2\" fill=\"none\"/></svg>", j = "<svg viewBox=\"0 0 24 24\"><path d=\"M2 2h6l14 20h-6zM2 22l8.3-9.6M13.7 10 21 2\" fill=\"none\" stroke=\"#121c28\" stroke-width=\"2\"/></svg>";
function M(e, t) {
	function n(e) {
		if ("text" in e) return `<p dir="auto" class="${e.style ?? ""}">${k(e.text)}</p>`;
		let n = "";
		for (let r = 0; r < e.pictures.length; r += 2) {
			let i = e.pictures.slice(r, r + 2);
			n += "<div class=\"gallery atomic\">";
			for (let e of i) {
				let r = t.get(e.url);
				r && (n += `<figure><img src="${r}">${e.label ? `<span>${k(e.label)} · 预览</span>` : ""}</figure>`);
			}
			n += "</div>", i.forEach((e, i) => {
				let a = [t.has(e.url) ? "" : "未能加载 " + e.url, e.alt].filter(Boolean).join("\n");
				a && (n += `<figcaption><p dir="auto">${r + i + 1} · ${k(a)}</p></figcaption>`);
			});
		}
		return n;
	}
	function r(e, i) {
		let a = t.get(e.avatar ?? ""), o = e.name || e.handle || "X", s = Date.parse(e.date), c = Number.isFinite(s) ? new Date(s).toISOString().slice(0, 19).replace("T", " ") + " UTC" : k(e.date);
		return `<article>
      <div class="author atomic">
        <div class="avatar">${a ? `<img src="${a}">` : k(Array.from(o)[0])}</div>
        <div><div class="who">${k(o)}${e.verified ? A : ""}</div>
        <div class="meta">@${k(e.handle)} · ${c}</div></div>
        ${i ? `<div class="tag">${i}</div>` : ""}
      </div>
      ${e.replyingTo ? `<div class="reply atomic">回复 @${k(e.replyingTo)}</div>` : ""}
      ${e.blocks.map(n).join("")}
      ${e.quote ? `<blockquote>${r(e.quote, "引用")}</blockquote>` : ""}
      <div class="atomic">
        ${e.stats.length ? `<div class="metrics">${e.stats.map(([e, t]) => `<span><b>${k(t)}</b>${k(e)}</span>`).join("")}</div>` : ""}
        <div class="source">x.com/${k(e.handle || "i")}/status/${e.id}</div>
      </div>
    </article>`;
	}
	let i = e.posts.length;
	return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
  <style>${O}</style></head><body><main>
  <header>${j}${i > 1 ? "回复链 · " + i + " 帖" : "帖子详情"}<div id="page"></div></header>
  <div id="window"><div id="flow">
  ${e.missing ? `<div class="missing atomic">更早的上文未展开 · x.com/i/status/${e.missing}</div>` : ""}
  ${e.posts.map((e, t) => r(e, i === 1 ? "" : t === i - 1 ? "分享帖" : String(t + 1))).join("")}
  </div></div></main></body></html>`;
}
var N = "(async () => {\n  await document.fonts.ready\n  await Promise.all(Array.from(document.images, img => img.decode().catch(() => {\n    img.replaceWith(document.createTextNode(\"图片解码失败\"))\n  })))\n  const flow=document.querySelector(\"#flow\")\n  const base=flow.getBoundingClientRect().top\n  const breaks=[]\n  let bottom=0\n  for(const el of flow.querySelectorAll(\".atomic,p\")) {\n    const range=document.createRange()\n    range.selectNodeContents(el)\n    const lines=el.matches(\"p\") && el.textContent ? range.getClientRects() : [el.getBoundingClientRect()]\n    for (const rect of lines) {\n      const top=rect.top-base\n      if(top>bottom) breaks.push(Math.round((top+bottom)/2))\n      bottom=Math.max(bottom,rect.bottom-base)\n    }\n  }\n  const cuts=[0]\n  let start=0\n  while(flow.offsetHeight-start>1680) {\n    const end=breaks.findLast(y=>y<=start+1680)\n    if(!end || end<=start) throw Error(\"page overflow\")\n    cuts.push(end)\n    start=end\n  }\n  cuts.push(flow.offsetHeight)\n  window.showPage=i=>{\n    const box=document.querySelector(\"#window\")\n    box.style.height=(cuts[i+1]-cuts[i])+\"px\"\n    box.style.marginTop=i?\"18px\":\"0\"\n    box.style.marginBottom=i<cuts.length-2?\"18px\":\"0\"\n    flow.style.transform=\"translateY(-\"+cuts[i]+\"px)\"\n    document.querySelector(\"#page\").textContent=(i+1)+\" / \"+(cuts.length-1)\n    return document.body.offsetHeight\n  }\n  return cuts.length-1\n})()";
// src/browser.ts
async function* P(e, a) {
	a.throwIfAborted();
	let o = await t(i(r(), "social-link-img-"));
	try {
		yield* F(e, o, a);
	} finally {
		await n(o, {
			force: !0,
			recursive: !0,
			maxRetries: 3
		});
	}
}
async function* F(t, n, r) {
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
	let a = e(process.env.SOCIAL_LINK_CHROMIUM || "chromium", [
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
	}), o, s = new Promise((e) => a.once("close", () => e())), c = () => {}, l = () => c(new C("无法渲染卡片，请检查 Chromium 和字体安装。")), u = () => {
		c(r.reason), a.kill();
	};
	a.on("error", l), a.on("exit", l), r.addEventListener("abort", u, { once: !0 });
	try {
		r.throwIfAborted();
		let e = await new Promise((e, t) => {
			c = t;
			let n = "";
			a.stderr.on("data", (t) => {
				n = (n + t.toString()).slice(-4096);
				let r = n.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[\da-f-]{36})/);
				r && e(r[1]);
			});
		}), n = o = new WebSocket(e);
		await new Promise((e, t) => {
			c = t, n.onopen = () => e(), n.onerror = n.onclose = l;
		});
		let i = 0, s;
		function u(e, t = {}) {
			if (r.throwIfAborted(), n.readyState !== WebSocket.OPEN) throw new C("浏览器已关闭。");
			return new Promise((r, a) => {
				c = a, n.onmessage = (e) => {
					let t = JSON.parse(e.data);
					t.id === i && (t.error ? l() : r(t.result));
				}, n.send(JSON.stringify({
					id: ++i,
					sessionId: s,
					method: e,
					params: t
				}));
			});
		}
		let { targetId: d } = await u("Target.createTarget", { url: "about:blank" });
		s = (await u("Target.attachToTarget", {
			targetId: d,
			flatten: !0
		})).sessionId, await u("Emulation.setDeviceMetricsOverride", {
			width: 720,
			height: 1900,
			deviceScaleFactor: 1.5,
			mobile: !1
		});
		let { frameTree: f } = await u("Page.getFrameTree");
		await u("Page.setDocumentContent", {
			frameId: f.frame.id,
			html: t
		});
		async function p(e) {
			let { result: t, exceptionDetails: n } = await u("Runtime.evaluate", {
				expression: e,
				returnByValue: !0,
				awaitPromise: !0
			});
			if (n || !Number.isSafeInteger(t.value)) throw new C("卡片排版失败。");
			return t.value;
		}
		let m = await p(N);
		for (let e = 0; e < m; e++) {
			let { data: t } = await u("Page.captureScreenshot", {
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
		r.removeEventListener("abort", u), o?.close(), a.exitCode === null && a.kill();
		let e = setTimeout(() => a.kill("SIGKILL"), 1500);
		await s, clearTimeout(e);
	}
}
// src/index.ts
function I(e) {
	let t = e.segments?.map((e) => e.type === "text" ? e.text : " ").join("") ?? e.text;
	return [...new Set(Array.from(t.matchAll(/(?<![\w./@%?=&-])(?:https?:\/\/)?(?:(?:www|mobile)\.)?x\.com\/(?:[a-z0-9_]{1,15}\/status(?:es)?|i\/web\/status)\/([1-9]\d{0,19})(?![\w-])/gi), (e) => e[1]))];
}
var L = { setup(e) {
	let { values: t } = e, n = Promise.resolve();
	e.on("bot.message", async (r, i) => {
		let a = I(r).slice(0, Number(t.maxLinks ?? 3));
		if (!a.length) return;
		let o = AbortSignal.any([e.signal, i.signal]), s = n.then(async () => {
			for (let n of a) {
				if (o.aborted) return;
				let i = AbortSignal.any([o, AbortSignal.timeout(9e4)]);
				try {
					let a = await b(n, (n) => E(e.fetch, t, n, i), Number(t.depth ?? 12), i), o = M(a, await D(e.fetch, a, i)), s = 0;
					for await (let e of P(o, i)) i.throwIfAborted(), await r.reply([d.image(e, `x-${n}-${++s}.jpg`)], { quote: !0 });
				} catch (e) {
					if (o.aborted) return;
					let t = e instanceof C ? e.message : i.aborted ? "处理超时。" : "获取或发送图片失败。";
					await r.reply("X 卡片 · " + t, { quote: !0 });
				}
			}
		});
		n = s.catch(() => {}), await s;
	}), e.dispose(() => n);
} };
export { L as default, I as links };
