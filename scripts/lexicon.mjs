import { createHash } from "node:crypto"
import { execFileSync } from "node:child_process"
import { writeFile } from "node:fs/promises"

// Run manually from the project root in WSL with Node and ICU's uconv.
const revision = "68a595fb24d31bd9f882c081b4252443a69ac57b"
const root = "https://raw.githubusercontent.com/konsheng/Sensitive-lexicon/" + revision + "/"
async function download(file, sha256) {
  const response = await fetch(root + file, {
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw Error(file + " HTTP " + response.status)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (createHash("sha256").update(bytes).digest("hex") !== sha256)
    throw Error("词表校验失败 " + file)
  return bytes.toString("utf8")
}
const [politics, related, license] = await Promise.all([
  download(
    "Vocabulary/政治类型.txt",
    "0aa2ea38cb8164705068cab8f0ef060bc65b2bb8053bc07ff2b5bd96f928743e",
  ),
  download(
    "Vocabulary/反动词库.txt",
    "b1f24a2b856445f0d4f106a487f9fd1c114c17dac64853108539874ffc3c6714",
  ),
  download("LICENSE", "0ba4738a228fe09c4fa60a5c8cfb0ccacb436e72602ea43786d3f5ee4838c458"),
])

// 1-based inclusive ranges in the pinned source. Omit unrelated sites,
// weapons, drugs and generic ethnic/religious labels mixed into this file.
const ranges = [
  [1, 136],
  [138, 268],
  [282, 290],
  [316, 332],
  [337, 397],
  [406, 445],
  [447, 466],
  [468, 468],
  [487, 487],
  [490, 518],
  [527, 527],
  [529, 557],
]
const selected = related
  .split(/\r?\n/)
  .filter((_, i) => ranges.some(([a, b]) => i + 1 >= a && i + 1 <= b))
const aliases = `
习近平 习主席 习总书记 习总 习大大 习包子 习明泽 彭丽媛
毛泽东 毛主席 邓小平 江泽民 胡锦涛 温家宝 朱镕基 李克强 李强
赵乐际 王沪宁 蔡奇 丁薛祥 李希 王岐山 刘少奇 周恩来 华国锋
胡耀邦 赵紫阳 刘晓波 薄熙来 林彪 李鹏 王毅 张又侠
蔡英文 赖清德 马英九 陈水扁 蒋介石 孙中山
中国共产党 中共中央 中共 中共政权 共产党 共产主义 共产党员 中共总书记
中央政治局 政治局常委 中央军委 中宣部 中纪委 国务院 全国人大 全国政协 网信办
中华人民共和国 中华民国 中国政府 中国国民党 民进党 九二共识 一国两制
台湾 臺灣 台独 臺獨 臺灣獨立 港独 藏独 疆独 新疆 西藏 东突 达赖喇嘛
天安门 天安门事件 六四事件 六四学运 六四屠杀 八九学运 八九民运 六四运动
8964 19890604 坦克人 文化大革命 文革 大跃进 四人帮 反右运动
零八宪章 白纸运动 白纸革命 四通桥 占中 雨伞运动 反送中 香港国安法
光复香港 时代革命 法轮功 法轮大法 李洪志 退党运动
`
  .trim()
  .split(/\s+/)
const handles = `
XiJinping JinpingXi PresidentXi XiDada XJP MaoZedong MaoTseTung ChairmanMao DengXiaoping
JiangZemin HuJintao WenJiabao LiKeqiang LiQiang PengLiyuan BoXilai LiuXiaobo
CCP CPC ChineseCommunistParty CommunistPartyOfChina ZhongGong GongChanDang
Tiananmen TianAnMenSquare JuneFourth June4th FalunGong FalunDafa DalaiLama
TaiwanIndependence FreeTibet FreeHongKong HongKongIndependence
`
  .trim()
  .split(/\s+/)
const words = [...politics.split(/\r?\n/), ...selected, ...aliases, ...handles]
const traditional = execFileSync("uconv", ["-x", "Simplified-Traditional"], {
  input: words.join("\n"),
  encoding: "utf8",
})
const entries = [
  ...new Set(
    [...words, ...traditional.split("\n")]
      .map((w) => w.trim().normalize("NFKC").toLowerCase())
      .filter(Boolean),
  ),
].sort()
if (entries.some((w) => w.length < 2 || w.length > 64)) throw Error("异常词条")
await writeFile("assets/politics.txt", entries.join("\n") + "\n")
await writeFile("assets/Sensitive-lexicon-LICENSE.txt", license)
console.log("词条总数", entries.length)
