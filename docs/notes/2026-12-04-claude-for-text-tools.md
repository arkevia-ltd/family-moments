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

- 真实 Claude 调用还没跑过：速度、结构化输出在 Opus 5.5 上的表现，都要等有 key 后实测。
- 结构化输出遇到新 schema 时，第一次请求有一次性的编译耗时，之后缓存 24 小时。课前最好先各跑一次 Write it 和 Change it 预热。

## 待续

- [ ] Hengyu：在 Claude Console 建 API key，填进 `.env.local` 和 Vercel
- [ ] 实测 Opus 耗时；跑 `scripts/eval-text.mjs`（`/change` ≥ 80%），并与 Haiku 比较
