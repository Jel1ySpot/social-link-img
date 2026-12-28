# 分享链接卡片

Pi Bot 服务端插件 `social-link-img`。识别消息里的 X 帖子和 B 站视频，支持 QQ 小程序分享。默认通过 Takumi 生成 PNG 卡片，引用原消息发回原会话和话题。可独立开启中间件，给下游插件传递结构化消息。

## 启用

1. 请先升级到 Pi Bot 0.9.0 或更高版本，使用支持 WebAssembly SIMD 的 NanoJS。插件通过 Takumi WASM 和随包中文字体生成 PNG，无需安装浏览器或系统字体。
2. 开发安装时在 Pi Bot 里新建 ID 为 `social-link-img` 的开发插件。在本目录 `.env.local` 中设置 `PI_BOT_URL` 和该插件的 `PI_BOT_TOKEN`，运行 `npm ci` 和 `npm run dev` 同步。发布包在 `dist/`，包含 `manifest.json`、`plugin.cjs` 和 `assets/`。运行时无需 Node.js 和 npm 依赖。
3. 只使用 B 站预览时无需登录。要预览 X 帖子，在「插件 → 分享链接卡片 → 设置」填写自己已登录的 X 会话的三个请求头并保存。可以粘贴请求头值或带字段名的一行。只填在插件设置里，勿粘贴到聊天、仓库或日志中。
4. 在已接入支持图片发送的 Bot 会话中分享 B 站视频，或发送 `https://x.com/用户名/status/帖子ID`。X 也支持 `x.com/i/status/ID`、`x.com/i/web/status/ID`、移动版域名、相册子路径和分享参数。每条消息按 ID 去重，默认处理前 3 个不同的链接。

| 明文输入框               | 填写内容                                                          |
| ------------------------ | ----------------------------------------------------------------- |
| Cookie                   | 同一条 TweetDetail 请求的 Cookie，含 `auth_token`，通常也含 `ct0` |
| Authorization            | 同一请求的 Authorization，可保留 `Bearer ` 前缀                   |
| X-CSRF-Token             | 同一请求的 `x-csrf-token`，手填值优先，留空取 Cookie 的 `ct0`     |
| TweetDetail 查询 ID      | 默认使用随包提供的查询 ID                                         |
| 回复链最多显示帖数       | 1 至 40 的整数，留空按 12 处理                                    |
| 每条消息最多处理的链接数 | 1 至 10 的整数，留空按 3 处理                                     |

**以上六项均为单行明文输入框。** 保存后，设置页和有权读取插件状态或配置的客户端（包括 MCP）都能看到完整会话凭据。请保护工作台访问密钥和数据目录，避免共享设置截图。所有能触发插件的会话都会使用这组凭据。插件跳过标记为受保护账号的帖子，但无法判断每个接收者在 X 上的权限。会话过期时一起更新三个字段。

**敏感图片斜纹毛玻璃** 默认关闭。开启后，仅当 X 返回 `legacy.possibly_sensitive: true` 时，才会对该帖的图片、视频封面和文章插图叠加斜纹毛玻璃。只有条纹内部模糊，间隔处仍可看清原图。拼图在拼接和旋转后统一处理。主帖、上文与嵌套引用分别判断，头像和文字保持清晰。

从 0.1.1 升级时，宿主会清空由密钥改为普通文本的字段，原数字字段恢复为默认值。请在升级后重新检查设置。

## X 贴文翻译

在「分享链接卡片 → 设置 → X 贴文翻译」中启用，默认关闭。主要语言默认 `zh-CN`，可改为 `zh-TW`、`en`、`ja` 等语言代码。选择平台已接入的翻译模型，或填写完整的 `provider/modelname`。留空使用平台设置的默认模型。两处均未指定模型时只显示原文。

主帖、上文和引用各自优先读取 `source_language`，缺失或为空时回退到 `legacy.lang`。同一语言的不同地区或文字变体（如 `zh-Hans` 和 `zh-TW`）跳过翻译。两者均缺失、无法识别语言、只有链接或表情时保留原文。B 站视频不参与翻译。

开启后，模型服务会收到需要翻译的原始正文、文章段落及其源语言。正文中出现的链接和账号也会随文字发送。插件跳过代码块、图片、作者资料和会话凭据。回复链合并请求，长文按段分批。原文与译文都经过文字打码。

**保留原文** 默认开启，卡片在每段原文下方用浅灰色显示译文。关闭后，主帖、上文和嵌套引用中成功翻译的段落只显示译文，沿用正文样式。中间件的 `text` 同步使用译文，`translation` 字段仍然可用。跳过翻译、翻译失败或结果格式无效时保留原文。

「高级配置」可添加翻译要求，调整单条分享的翻译时限（默认 20 秒）、输出上限、HTTP 尝试次数、推理强度、JSON 模式及采样参数。未覆盖的选项沿用模型服务设置。模型需要按提示返回 JSON，强制 JSON 模式仅适用于支持该选项的 Chat Completions 模型。中间件的查询总时限仍为 45 秒。

## 自动回复和中间件

两个开关互相独立。保存后，后续消息按新设置处理。

| 自动回复图片卡片 | 中间件模式 | 会话收到的回复 | 下游插件收到的消息 |
| --- | --- | --- | --- |
| 开（默认） | 关（默认） | 图片或错误提示 | 原消息 |
| 关 | 开 | 无 | 结构化消息 |
| 开 | 开 | 图片或错误提示 | 结构化消息 |
| 关 | 关 | 无 | 原消息，不请求分享详情 |

中间件使用 `ctx.use("bot.message", ...)`，在原位置替换 X、B 站视频链接、独立视频号和 QQ 的 B 站分享段，保留前后文字、标点、提及、表情、附件及回复上下文。重复链接会逐处替换。原始平台消息不会被编辑。只开中间件时下载帖内图片，跳过头像和卡片排版。两项都开时共用详情、图片下载、边缘检测和 Takumi 解码缓存。

每个分享的自定义段后紧跟标准 `image` 段，`src` 是内嵌图片数据。按上文、主帖和嵌套引用的展示顺序分别判断拼接。连续切片合为一张 PNG，拼合后宽高比超过 20:9 时顺时针旋转 90°。其余图片按原顺序保留，B 站视频使用封面。重复分享只在首次出现时附图。

**中间件传递的图片不加毛玻璃、边框、头像或文字。** 即使开启敏感图片斜纹毛玻璃，下游插件也能收到清晰帖图。毛玻璃只影响自动回复的卡片。

优先保留消息已有附件。每条消息最多 12 个附件，内嵌数据合计最多 8 MiB。按剩余容量缩小图片，达到宿主限制时跳过放不下的图片。图片处理失败仍保留已解析的结构化信息。

下游可从 `message.text` 读取纯文本摘要，例如「看看 [B 站视频 · 小林 · 相机测试]」。从 `message.segments` 读取完整内容，判断 `type === "custom"` 后检查 `kind`。

| 消息段 | `data` 字段 |
| --- | --- |
| `social-link-img:x` 和 `social-link-img:bili` | `platform`、`id`、`url`、`title`、`author`、`handle`、`verified`、`date`、`text`、`sensitive`、`media`、`stats` |
| X 帖子 | `title` 为摘要（优先使用译文），`text` 为正文，是否保留原文由翻译设置决定。可选字段 `source_language` 为源语言，`translation` 为译文。视内容提供 `replyingTo`、从早到晚的上文 `parents`、嵌套引用 `quote`、未加载的上文 ID `missing` |
| B 站视频 | `id` 为 BV 号，`handle` 为 UP 主 UID，`page` 为分 P 序号，`duration` 为时长。标题、分集信息和简介合并在 `text` 中 |

按 SDK 约定，`data` 的值都是字符串。`media`、`stats`、`parents`、`quote` 是 JSON 字符串，读取时按需解析。结构化信息沿用卡片的文字打码规则，`url` 只保留规范地址，ID 被打码时省略。开启敏感图片斜纹毛玻璃后，相应帖子不传递原图地址。数据来自外部平台，供下游作为内容处理。

每条消息的中间件详情查询共用 45 秒时限，随后图片处理共用 90 秒时限。解析失败、超过链接数上限、超时或不符合宿主消息大小限制时，对应链接或小程序保留原样，其他可转换的分享继续传递。

## B 站视频与 QQ 小程序

- 支持 `www.bilibili.com/video/BV17x411w7KC`、移动版视频页、独立的 BV 或 AV 号，以及 `b23.tv`、`bili22.cn`、`bili23.cn`、`bili33.cn`、`bili2233.cn` 视频短链。分 P 链接保留 `?p=数字`。同一消息内按视频和分 P 去重，和 X 共用链接数量上限。
- QQ 的 OneBot 适配器可传入 `onebot:json`、`onebot:xml` 和 `onebot:share`。插件读取分享地址、BV 号或小程序视频路径，从 B 站公开接口获取标题、UP 主、封面、时长、分 P、简介和统计。仅预览视频稿件，不下载视频。
- 请求通过宿主 `ctx.fetch` 发送，不附加 X 会话。短链最多展开三跳，只请求允许的短链域名。视频详情请求 `api.bilibili.com/x/web-interface/view`，响应上限 2 MiB。头像和封面只从 `i数字.hdslb.com` 下载。开启自动回复后，视频不可用、分 P 不存在或图片加载失败时回复错误。

右上角的圆角灰底二维码由插件本地生成。B 站指向保留分 P 的 BV 视频页，X 主帖、上文和引用各自指向对应的帖子。分享跟踪参数不会写入二维码。如果帖子或视频 ID 被词表打码，该卡片省略二维码。

## X 请求与显示

- `src/query.ts` 默认使用 `aUKBHJiWfuwX9tKsR-UKhg/TweetDetail` 模板。分别编码 `variables`、`features` 和 `fieldToggles`，让 X 返回主帖与引用帖的 `note_tweet` 长文及浏览数。仅允许更改操作 ID。404 时检查链接与查询 ID，401 或 403 时检查同一会话的三个字段和访问权限，429 时等待限流结束。
- TweetDetail 使用 `Accept: */*`、`Accept-Language: zh-CN,zh;q=0.9,zh-TW;q=0.8`、`Content-Type: application/json`、`Cache-Control: no-cache`、`Pragma: no-cache` 和 `Priority: u=1, i`。`Referer` 保留原分享链接的参数和相册路径，补查上文时使用 `https://x.com/i/status/帖子ID`。另带三个会话请求头以及 `X-Twitter-Active-User`、`X-Twitter-Auth-Type` 和 `X-Twitter-Client-Language`。
- 主帖和上文的 TweetDetail 请求显式使用 Windows Chrome 159 的 `User-Agent`。在同一代理、会话和分享链接下，宿主默认 UA 曾返回空的 HTTP 404，浏览器 UA 返回了帖子数据。图片请求仍不附加这些请求头。
- 优先读取时间线中对应的 `tweet-帖子ID` 条目。扩展媒体列表为空时读取 `legacy.entities.media`。帖子、文章和引用的图片使用 `name=large`。小尺寸头像优先请求 400 × 400 版本，失败时回退到接口返回的头像地址。
- 宿主 `ctx.fetch` 负责访问 X，沿用实例代理与取消信号。只对 `https://x.com/i/api/graphql/…/TweetDetail` 附加请求头。头像与图片只从 `https://pbs.twimg.com` 下载，不带会话，不跟随重定向。
- 按父帖 ID 向上查找并补查缺失的帖子，从最早的上文排到分享帖。默认含分享帖最多 12 帖，可调到 40，设为 1 时只显示当前帖。不会混入兄弟评论或推荐。缺失上文保留链接，嵌套引用最多展开 3 层。
- 每条不同的帖子链接只发送一张长图，按顺序排入上文、正文、配图、引用、互动数据和原帖地址。采用黑底、深灰圆角卡片和方形圆角头像。图片带 1px 细边框，回复链按时间逐条排列，引用原帖以小卡片嵌入正文下方，不额外显示“引用”或“分享帖”标签。保留作者、时间、回复对象、文章内容块、链接、投票、社区附注，不显示图片 Alt 文字。视频和 GIF 以静态预览展示，动态内容请查看原帖。仅能呈现接口实际返回的内容，不复刻所有富文本样式。
- 长图按内容自适应高度。若长边超过 32000 像素、总像素超过 1600 万或成图超过宿主的 8 MiB 限制，会等比缩小整张图。超长内容的文字可能变小。
- 单次接口响应上限 12 MiB，单图 8 MiB，每条链下载图片合计 32 MiB。图片或头像最终加载失败时，该链接只回复错误消息，不发送卡片。单链接处理时限 90 秒，同时受宿主事件时限约束。插件重载或停用会取消请求和渲染。

底部的回复、转帖、喜欢、收藏、引用和浏览数据用图标和数字展示。红心是固定样式，不表示当前账号已经点赞。计数只在数值能精确表示时缩写，例如 7600 显示为 7.6k。

## 政治词打码

生成卡片前，插件在本地按 `assets/politics.txt` 匹配，用星号遮盖命中部分。范围包括昵称、头像缺失时的首字、账号 ID、回复对象、正文、文章、投票和显示的链接。上文与嵌套原帖同样处理。请求地址、媒体索引和原始聊天消息保持不变。打码后的卡片链接可能无法直接访问。

匹配忽略大小写、全半角差异、空白和分隔符，支持词表中的简繁写法及常见拼音。词表可能误判同名人物或普通词，也可能漏掉新词和其他写法。插件不会识别头像、照片、截图或视频画面里的文字。

词表取自 [Sensitive-lexicon 固定版本](https://github.com/konsheng/Sensitive-lexicon/tree/68a595fb24d31bd9f882c081b4252443a69ac57b/Vocabulary) 的「政治类型」及「反动词库」中与政治相关的部分，补充常见人名、事件、账号写法和繁体变体。保留原项目 MIT 许可于 `assets/Sensitive-lexicon-LICENSE.txt`。运行时无需联网更新词表。

维护词表时，在 WSL 安装 ICU 的 `uconv` 工具后运行 `node scripts/lexicon.mjs`。脚本核对上游文件的 SHA-256 后生成词表和许可文件。升级上游版本时同步检查分类行号和校验值，再运行测试与构建。

## 卡片字体

默认离线使用 Noto Sans SC，并按需加载内置的日文、繁体和韩文补充字形。内置字符覆盖 SC、JP、TC、HK、KR 五套字体的合并字符表。同一汉字默认采用简体字形。昵称、头像首字、正文和嵌套引用均支持彩色 Twemoji，换行保留完整的旗帜、肤色和家庭组合。

在「插件 → 分享链接卡片 → 设置 → 卡片字体」选择字族后点「下载选中字体」。下载完成即可在「主字体」中切换地区字形，选择后立即保存。切回 Noto Sans SC 即恢复默认。已下载字体中能补充内置字符表的字族按需加载，每张图的可选补字文件合计最多 24 MiB。

目录包含 [Google Fonts 固定版本](https://github.com/google/fonts/tree/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl) 的 174 个可选 Noto Sans 字族，每个字族取常规体或可变字体。全部下载约 89.2 MiB。批量下载时保持设置页打开。停止或关闭后，当前文件可能继续下载，再次操作会跳过已安装字体。

宿主通过 `ctx.fetch` 下载固定目录中的字体，不附带 X 凭据。文件经过大小和 SHA-256 校验后写入 `storage/social-link-img/fonts/`。渲染卡片不会联网查找字体。下载失败时仍能使用内置字体。

## 内置渲染器

每个插件实例独立持有 Takumi 的 WASM 实例、解压字体、Twemoji 路径和词库。Vite 将 Takumi 的绑定代码打包到工厂函数内，避免旧模块缓存长期持有 WASM 内存。每张卡片完成后释放对应的 Renderer。插件停用或重载时，先等待已取消的队列结束，再清空字体缓存并解除对渲染资源的引用。

`npm run test:nano` 在临时宿主中连续重载并渲染四次，比较垃圾回收后的堆占用，并检查停用后是否接近加载前的基线。测试同时打印 RSS，内存分配器保留的可复用页面可能使 RSS 延迟下降。只有测试宿主开启显式垃圾回收。

同一帖有多张图片时，插件按原顺序比较每一对相邻图片的左右边缘。每侧采样 10 列像素，沿高度分成 128 个区块，比较接缝色差、边缘内的颜色变化、亮度梯度和错开位置后的色差。只有全部接缝连续才会将图片等比缩放到相同高度后横拼，无需等宽。整组宽高比严格大于 20:9 时顺时针旋转 90°。纯色、白边、透明区域等情况可能无法可靠判断，证据不足时整帖纵排。头像不参与判断，回复链中各帖与引用帖独立判断。支持 JPEG、PNG 及 GIF 静态预览，单图最多 2000 万像素。每张卡片使用独立的 Takumi 实例。采样时只输出原图两侧的像素，绘制时保留原图尺寸，通过 CSS transform 缩放和旋转。采样、绘制及缩小重试共享解码缓存，缓存逐出后可能需要重新解码。为限制内存占用，去重后解码总量上限为 6400 万像素，超限时只发送错误提示。字库及 Twemoji 未覆盖的字符可能缺字。

- [Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc) 使用 SIL OFL 1.1，随包提供 `assets/OFL.txt`。使用 fontTools 4.61.1 将可变字体固定为 `wght=450`，以 `gzip -9n` 压缩。
- 其余内置 CJK 字形使用同一份 OFL 许可。用 fontTools 4.61.1 执行 `python3 scripts/noto.py`，从固定版本生成补充字形和下载索引。
- [Twemoji 17.0.3](https://github.com/jdecked/twemoji/tree/v17.0.3) 图形由 Twitter, Inc. 和其他贡献者制作，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。内置 4,009 个 SVG 表情。解析器为 MIT 许可。许可见 `assets/Twemoji-LICENSE.txt` 和 `assets/Twemoji-parser-LICENSE.txt`。重新生成时将[源码归档](https://codeload.github.com/jdecked/twemoji/tar.gz/refs/tags/v17.0.3) 保存到 `.test/twemoji.tgz` 后运行 `python3 scripts/twemoji.py`。
- [Takumi 2.23.2](https://github.com/kane50613/takumi) 使用 MIT 许可，见 `assets/Takumi-LICENSE.txt`。运行时加载 `assets/takumi.wasm.gz`，由 `gzip -9nc node_modules/@takumi-rs/wasm/pkg/takumi_wasm_bg.wasm > assets/takumi.wasm.gz` 生成。
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 用于离线生成二维码，许可见 `assets/qrcode-generator-LICENSE.txt`。
- [image-size](https://github.com/image-size/image-size) 用于读取图片尺寸，许可见 `assets/image-size-LICENSE.txt`。

## 运行日志

在 Pi Bot「运行日志」中按插件 `social-link-img` 筛选。默认记录卡片发送结果、平台、资源数量和耗时。失败时记录处理阶段和可用的 HTTP 状态码。将宿主最低记录等级调至 `debug` 可查看排队、去重、下载、渲染和自检信息。

未识别到分享链接的消息不产生日志。插件不记录原始链接、帖子或用户 ID、聊天正文、请求头、响应体和原始异常。旧版宿主没有日志接口时，卡片功能照常运行。

## WSL 开发验证

部署后可通过 Client 调用 `client.call("social-link-img", "test-render", {})`。使用固定样例测试本机渲染，仅返回成功标志、页数和字节数，不访问 X 或发消息。

```bash
npm ci
npm test
npm run build
npm run preview
npm run test:nano
# 可选的联网验证，在临时宿主中下载 Noto Sans Thai 并检查重载
TEST_NOTO_DOWNLOAD=1 npm run test:nano
```

`preview` 使用合成数据和两张纯色图片，在 `.test/` 生成单张长图示例。`test:nano` 使用 `PI_BOT_BINARY` 指定的宿主，默认使用相邻的 `../pi-bot/dist-nano/pi-bot`，在临时数据目录中启动宿主，加载发布包及模拟适配器，检查两个开关的四种组合、下游摘要和自定义消息段、QQ 小程序、视频短链、跨格式去重、明文回显、数量校验、会话头、单图回复、重载和停用。测试不使用真实账号，也不向实际聊天发送内容。
