# 分享链接卡片

Pi Bot 服务端插件 `social-link-img`。从 `bot.message` 文本中查找 X 帖子，引用原消息发送 PNG 卡片。保留原会话、话题和消息，其他插件仍能收到原消息。解析帖子只调用 X 的 TweetDetail 和图片域名，手动下载字体时另行访问 Google Fonts 官方仓库。

## 启用

1. 使用支持 WebAssembly 的完整版 NanoJS。插件通过 Photon WASM 和随包中文字体生成 PNG，无需安装浏览器或系统字体。
2. 开发安装时在 Pi Bot 里新建 ID 为 `social-link-img` 的开发插件。在本目录 `.env.local` 中设置 `PI_BOT_URL` 和该插件的 `PI_BOT_TOKEN`，运行 `npm ci` 和 `npm run dev` 同步。发布包在 `dist/`，包含 `manifest.json`、`plugin.js` 和 `assets/`。运行时无需 Node.js 和 npm 依赖。
3. 在「插件 → 分享链接卡片 → 设置」填写自己已登录的 X 会话的三个请求头并保存。可以粘贴请求头值或带字段名的一行。只填在插件设置里，勿粘贴到聊天、仓库或日志中。
4. 在已接入支持图片发送的 Bot 会话中发送 `https://x.com/用户名/status/帖子ID`。也支持 `x.com/i/status/ID`、`x.com/i/web/status/ID`、移动版域名、相册子路径和分享参数。每条消息按 ID 去重，默认处理前 3 个不同的链接。

| 明文输入框               | 填写内容                                                          |
| ------------------------ | ----------------------------------------------------------------- |
| Cookie                   | 同一条 TweetDetail 请求的 Cookie，含 `auth_token`，通常也含 `ct0` |
| Authorization            | 同一请求的 Authorization，可保留 `Bearer ` 前缀                   |
| X-CSRF-Token             | 同一请求的 `x-csrf-token`，手填值优先，留空取 Cookie 的 `ct0`     |
| TweetDetail 查询 ID      | 默认使用随包提供的查询 ID                                         |
| 回复链最多显示帖数       | 1 至 40 的整数，留空按 12 处理                                    |
| 每条消息最多处理的链接数 | 1 至 10 的整数，留空按 3 处理                                     |

**六项均为单行明文输入框。** 保存后，设置页和有权读取插件状态或配置的客户端（包括 MCP）都能看到完整会话凭据。请保护工作台访问密钥和数据目录，避免共享设置截图。所有能触发插件的会话都会使用这组凭据。插件跳过标记为受保护账号的帖子，但无法判断每个接收者在 X 上的权限。会话过期时一起更新三个字段。

从 0.1.1 升级时，宿主会清空由密钥改为普通文本的字段，原数字字段恢复为默认值。请在升级后重新检查设置。

## 请求与显示

- `src/query.ts` 使用 [X下崽器](https://www.icloud.com/shortcuts/bf94842a6e5b4c6797d4900df968c022) 的 `aUKBHJiWfuwX9tKsR-UKhg/TweetDetail` 模板。分别编码 `variables`、`features` 和 `fieldToggles`，让 X 返回主帖与引用帖的 `note_tweet` 长文及浏览数。仅允许更改操作 ID。404 时检查链接与查询 ID，401 或 403 时检查同一会话的三个字段和访问权限，429 时等待限流结束。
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

在「插件 → 分享链接卡片 → 设置 → 卡片字体」选择字族后点「下载选中字体」。下载完成即可在「主字体」中切换地区字形，选择后立即保存。切回 Noto Sans SC 即恢复默认。已下载字体中能补充内置字符表的字族按需加载，每张图的可选补字文件合计最多 24 MiB。Photon 按字形逐个绘制，阿拉伯文等需要连写或双向排版的文字可能显示不正确。

目录包含 [Google Fonts 固定版本](https://github.com/google/fonts/tree/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl) 的 174 个可选 Noto Sans 字族，每个字族取常规体或可变字体。全部下载约 89.2 MiB。批量下载时保持设置页打开。停止或关闭后，当前文件可能继续下载，再次操作会跳过已安装字体。

宿主通过 `ctx.fetch` 下载固定目录中的字体，不附带 X 凭据。文件经过大小和 SHA-256 校验后写入 `storage/social-link-img/fonts/`。渲染卡片不会联网查找字体。下载失败时仍能使用内置字体。

## 内置渲染器

同一帖有多张图片时，插件按原顺序比较每一对相邻图片的左右边缘。每侧采样 10 列像素，沿高度分成 128 个区块，比较接缝色差、边缘内的颜色变化、亮度梯度和错开位置后的色差。只有全部接缝连续才会将图片等比缩放到相同高度后横拼，无需等宽。整组宽高比严格大于 20:9 时顺时针旋转 90°。纯色、白边、透明区域等情况可能无法可靠判断，证据不足时整帖纵排。头像不参与判断，回复链中各帖与引用帖独立判断。支持 JPEG、PNG 及 GIF 静态预览，单图最多 2000 万像素。每次出图使用独立的 Photon 实例。相同内容的图片仅解码一次，边缘采样、缩放、旋转和附件超限后的重试都复用解码结果。为限制内存占用，去重后解码总量上限为 6400 万像素，超限时只发送错误提示。字库及 Twemoji 未覆盖的字符可能缺字。

- [Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc) 使用 SIL OFL 1.1，随包提供 `assets/OFL.txt`。使用 fontTools 4.61.1 将可变字体固定为 `wght=450`，以 `gzip -9n` 压缩。
- 其余内置 CJK 字形使用同一份 OFL 许可。用 fontTools 4.61.1 执行 `python3 scripts/noto.py`，从固定版本生成补充字形和下载索引。
- [Twemoji 17.0.3](https://github.com/jdecked/twemoji/tree/v17.0.3) 图形由 Twitter, Inc. 和其他贡献者制作，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。内置 4,009 个 48 × 48 透明表情和 8 个 96 × 96 界面图标，按需解压。解析器为 MIT 许可。许可见 `assets/Twemoji-LICENSE.txt` 和 `assets/Twemoji-parser-LICENSE.txt`。重新生成时将[源码归档](https://codeload.github.com/jdecked/twemoji/tar.gz/refs/tags/v17.0.3) 保存到 `.test/twemoji.tgz` 后依次运行 `python3 scripts/twemoji.py` 和 `node --import tsx scripts/sprites.mjs`。
- [Photon 0.3.3](https://github.com/silvia-odwyer/photon) 使用 Apache 2.0，许可见 `assets/Photon-LICENSE.txt`。`scripts/card.rs` 在 Photon 内部扩展字体回退、圆角绘制、边缘采样与拼图。`assets/photon.wasm.gz` 是唯一的运行时绘图模块。resvg 仅用于离线生成素材，image-size 仅用于开发验证，两者均不随插件分发。

仓库已包含编译好的模块。修改 Rust 扩展时，在 WSL 中使用 Rust 1.90.0、安装 `wasm32-unknown-unknown` 目标后执行 `bash scripts/photon.sh`。脚本验证上游源码包摘要，使用其 Cargo.lock 编译并压缩输出。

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

`preview` 使用合成数据和两张纯色图片，在 `.test/` 生成单张长图示例。`test:nano` 需要相邻的 `../pi-bot/dist-nano/pi-bot`，在临时数据目录中启动宿主，加载发布包及模拟适配器，检查明文回显、数量校验、会话头、单图回复、重载和停用。测试不使用真实账号，也不向实际聊天发送内容。
