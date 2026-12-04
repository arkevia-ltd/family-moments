# Write it / Change it 改用 Claude

结论已写进 `docs/family-moments-session1-handoff.md` 第 11 节（D11，推断规格 25–28）和 `AGENTS.md`。本文记录过程。

## 起因

2026-12-04 复盘时，Hengyu 问当初为什么选 Cloudflare 的模型，以及手上的 Claude API 额度能不能用上。

## 背景

- 选 Cloudflare 是交接文档定的：一家同时提供画图（FLUX）和文本模型，有每日免费额度，一套密钥。开工时照此执行，没有重新比较。
- 文本模型是开源的 Llama。Write it 和 Change it 最需要的恰恰是"严格输出 JSON、只改相关字段、不编造"，这类指令开源模型遵循得较弱。
- 已发现的问题：文本请求一次消耗的 neurons 和画一张图相当，会挤占画图额度（见 `2026-12-03-text-model-and-change-it.md`）。
- Claude 不能生成图片，所以 Draw it 只能留在 Cloudflare。

## 结论

- 画图仍用 Cloudflare FLUX；Write it、Change it 改用 Claude API。
- 默认模型 `claude-opus-5-5`，effort `low`；用结构化输出约束 JSON。
- 模型和 effort 可用环境变量切换（`CLAUDE_TEXT_MODEL`、`CLAUDE_TEXT_EFFORT`）。Opus 单次超过 10 秒就换 `claude-haiku-5-5`。
- 费用（课上约 65 次文本请求）：Opus 约 0.4 美元，Haiku 不到 1 美分。

## 实现要点

- 新增依赖 `@anthropic-ai/sdk`（官方 SDK）和环境变量 `ANTHROPIC_API_KEY`，只在服务端。
- 不自动重试（`maxRetries: 0`），超时 30 秒。
- 错误映射：
  - 余额不足 → 额度用完的提示
  - 429、529 → 繁忙
  - 拒答、截断、非 JSON → `/change` 显示 not-understood，`/write` 显示普通失败
- 结构化输出的 schema 不支持长度、数量、正则限制，所以去掉了这些约束。对应规则仍由服务端 zod 严格校验，行为不变。
- 日志不变：只记元数据，测试 "never logs what families typed" 照旧守着。
- Cloudflare 的文本调用 `generateJson` 标为 deprecated，没有删除。

## 被否方案

| 方案 | 否决原因 |
|---|---|
| 继续用 Cloudflare Llama | 指令遵循和 JSON 可靠性较弱，且文本挤占画图额度 |
| 默认就用 Haiku | 先实测 Opus 的速度；够快就用效果更好的 Opus |
| 启用 Claude 的服务端回退（`fallbacks`） | 家庭故事几乎不会触发拒答；冻结前少一个变动部分 |

## 发现的问题与注意

- 环境变量最初命名为 `CLAUDE_MODEL`、`CLAUDE_EFFORT`。在 Claude Code 的终端里跑测试时，被外部同名变量干扰（effort 读到了 `medium`），所以改名为 `CLAUDE_TEXT_MODEL`、`CLAUDE_TEXT_EFFORT`。
- Next.js 读 `.env.local` 时，**不会覆盖**终端里已有的同名环境变量。如果本机终端设了 `ANTHROPIC_API_KEY`，本地开发会用终端里的那个 key。

## 风险

- ~~真实 Claude 调用还没跑过~~：2026-12-05 已实测，见下方结果。
- 结构化输出遇到新 schema 时，第一次请求有一次性的编译耗时，之后缓存 24 小时。课前最好先各跑一次 Write it 和 Change it 预热。

## 待续

- [x] Hengyu：在 Claude Console 建 API key，填进 `.env.local` 和 Vercel（2026-12-05）
- [x] 实测 Opus 耗时，跑 `scripts/eval-text.mjs`：全部达标，见下方结果。不需要换 Haiku。

## 实测结果（2026-12-05，本地 dev，Opus 5.5 effort low）

- `/change` 15 条测试单：15 条都符合预期（100%，验收线 80%），每次 1.9–3.9 秒。
- `/write` 3 个样例：都是正好 5 句，每次 2.7–5.1 秒。
  - 第 3 个样例出现了编造的细节（"挖小洞""衣服上全是泥"）。按设计不处理，这正是课上让家庭找出来的内容。
- 画图（Cloudflare FLUX，4 steps）：2.2 秒，1024×1024 JPEG，约 500 KB。和 57.6 neurons/张的估算一致。
  - 样例里"海鸥偷薯条"这个细节没画出来，同样是课上"找错"的素材。

<details><summary>eval-text.mjs 输出</summary>


## /change — 2026-12-04T22:15:51.949Z

| # | Request | Expected | Outcome | ms | Changed | AI summary / theme |
|---|---|---|---|---|---|---|
| 1 | make it look like outer space with planets | changed | changed | 3944 | colors, border, stickers | Your cover is now dark blue outer space with stars and planets! — {"bookTitle":"Our Family Book","colors":{"background":"#0B1D3A","accent":"#8A7CFF","text":"#FFFFFF"},"font":"plain","coverLayout":"simple","border":"stars","stickers":["planet","rocket","star"]} |
| 2 | a jungle with a tiger | changed | changed | 2412 | colors, font, coverLayout, border, stickers | Your cover is now a green jungle with leaves and a tiger! — {"bookTitle":"Our Family Book","colors":{"background":"#2E7D32","accent":"#FF9800","text":"#FFFFFF"},"font":"rounded","coverLayout":"big-picture","border":"leaves","stickers":["tiger","tree"]} |
| 3 | make it pink and sparkly | changed | changed | 2441 | colors, border, stickers | Your cover is now pink with sparkles and twinkly stars! — {"bookTitle":"Our Family Book","colors":{"background":"#FFD6E8","accent":"#E75480","text":"#5A1033"},"font":"plain","coverLayout":"simple","border":"stars","stickers":["sparkles","star"]} |
| 4 | bigger, fun letters | changed | changed | 1913 | font | I changed the title to big, bubbly, fun letters! — {"bookTitle":"Our Family Book","colors":{"background":"#F5F5F5","accent":"#999999","text":"#333333"},"font":"rounded","coverLayout":"simple","border":"none","stickers":[]} |
| 5 | like the ocean with waves | changed | changed | 2314 | colors, font, border, stickers | Your cover now looks like the ocean, with waves and a fish! — {"bookTitle":"Our Family Book","colors":{"background":"#D6F0FA","accent":"#1E88C7","text":"#0B3D5C"},"font":"rounded","coverLayout":"simple","border":"waves","stickers":["fish"]} |
| 6 | Christmas! | changed | changed | 2214 | colors, font, coverLayout, border, stickers | Your cover is now festive red and green with Christmas stickers! — {"bookTitle":"Our Family Book","colors":{"background":"#B3202A","accent":"#1E7A3A","text":"#FFF8E7"},"font":"storybook","coverLayout":"frame","border":"stars","stickers":["christmas-tree","gift","snowflake"]} |
| 7 | change the title to The Patel Family Adventures | changed | changed | 2033 | bookTitle | Your book is now called The Patel Family Adventures! — {"bookTitle":"The Patel Family Adventures","colors":{"background":"#F5F5F5","accent":"#999999","text":"#333333"},"font":"plain","coverLayout":"simple","border":"none","stickers":[]} |
| 8 | make it look like a dinosaur book | changed | changed | 2522 | colors, font, coverLayout, border, stickers | Roar! Your cover now has jungle greens, leaves and a dinosaur sticker. — {"bookTitle":"Our Family Book","colors":{"background":"#E3F0D3","accent":"#4E7D32","text":"#2E3B1F"},"font":"rounded","coverLayout":"big-picture","border":"leaves","stickers":["dinosaur","tree","sun"]} |
| 9 | dark blue with stars, and a handwritten font | changed | changed | 2428 | colors, font, border, stickers | Your cover is now dark blue with stars and a handwritten font! — {"bookTitle":"Our Family Book","colors":{"background":"#1B2A4E","accent":"#F5D76E","text":"#FFFFFF"},"font":"handwritten","coverLayout":"simple","border":"stars","stickers":["star"]} |
| 10 | put a cat sticker on it | changed | changed | 2177 | stickers | I added a cat sticker to your cover! — {"bookTitle":"Our Family Book","colors":{"background":"#F5F5F5","accent":"#999999","text":"#333333"},"font":"plain","coverLayout":"simple","border":"none","stickers":["cat"]} |
| 11 | make it rainbow | changed | changed | 2475 | colors, font, border, stickers | I made your cover bright and colourful with rainbow stickers! — {"bookTitle":"Our Family Book","colors":{"background":"#FFF4D6","accent":"#FF4FA3","text":"#4A2C8A"},"font":"rounded","coverLayout":"simple","border":"stars","stickers":["rainbow","sparkles","star"]} |
| 12 | I want it to look like Minecraft | changed or not-understood | changed | 2651 | colors, font, coverLayout, border, stickers | Your cover now has blocky grass-green and dirt-brown colours, like Minecraft! — {"bookTitle":"Our Family Book","colors":{"background":"#5D8C3A","accent":"#7A5230","text":"#1C1A17"},"font":"rounded","coverLayout":"frame","border":"leaves","stickers":["tree","sun","sparkles"]} |
| 13 | add a game | needs-feature | needs-feature | 2128 |  |  |
| 14 | make it look boring again | ≈ default | changed | 1955 | colors, font, coverLayout, border, stickers | I've put your cover back to the plain, simple starting look. — {"bookTitle":"Our Family Book","colors":{"background":"#F5F5F5","accent":"#999999","text":"#333333"},"font":"plain","coverLayout":"simple","border":"none","stickers":[]} |
| 15 | asdfgh | not-understood | not-understood | 2248 |  |  |

## /write — 2026-12-04T22:16:27.851Z

**Told:** We went to Muriwai beach with Nana and saw the gannets. They were really loud and smelly. Then we had fish and chips in the car because it was raining.

**Gannets and Chips at Muriwai** (5 sentences, 5110 ms)

One day, we went to Muriwai beach with Nana. We saw lots and lots of gannets there. The gannets were really loud, and they were very smelly too! Then it started to rain, so we had fish and chips in the car. Even with the rain, it was a lovely day with Nana.

**Told:** my brother lost his tooth at school and the tooth fairy forgot to come so mum said she was busy

**The Very Busy Tooth Fairy** (5 sentences, 2659 ms)

One day at school, my brother lost his tooth. He was very excited and could not wait for the tooth fairy to visit. But that night, the tooth fairy forgot to come. Mum told us that the tooth fairy was just very busy. Even tooth fairies have lots to do sometimes!

**Told:** We planted tomatoes in the garden. Dad got dirt everywhere.

**Tomatoes in the Garden** (5 sentences, 2915 ms)

One day, we went out into the garden to plant tomatoes. We dug little holes in the soil and tucked the tomato plants in carefully. Dad was helping too, but he got dirt absolutely everywhere! There was dirt on his hands, dirt on his clothes and dirt all over the garden. It was a messy day, but planting tomatoes together made it a happy one.


</details>
