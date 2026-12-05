# Write it / Change it：文本模型选择、额度和主题校验

> 2026-12-04 更新：文字工具已改用 Claude，见 `2026-12-04-claude-for-text-tools.md`。本文的模型选择和额度部分只作历史记录。

结论已写进 `docs/family-moments-session1-handoff.md` 第 11 节（D7–D10，推断规格 13–24）和 `AGENTS.md`。本文记录过程。

## 起因

12/3 的任务是 `/change` + `/api/theme`、`/write` + `/api/story`，两者都要用文本模型。当时还没有 Cloudflare 密钥，所以先用模拟的 AI 返回把页面、校验和测试做完；真实调提示词、跑测试单留到有密钥之后。

## Cloudflare 文本模型（2026-12-03 查官方文档）

- JSON 模式：请求里加 `response_format: { type: "json_schema", json_schema: {...} }`。官方支持名单包括 `@cf/meta/llama-3.3-70b-instruct-fp8-fast`、`@cf/meta/llama-3.1-8b-instruct`、`@cf/meta/llama-3-8b-instruct` 等。
- 模型达不到 schema 时，Cloudflare 返回错误 "JSON Mode couldn't be met"，文档没给数字错误码。代码按错误文本识别：`/change` 显示 not-understood，`/write` 显示普通失败。
- 文档没说清 JSON 模式下 `result.response` 是字符串还是已解析的对象，代码两种都处理（字符串时还会去掉 ```json 代码块包裹）。**拿到密钥后第一件事核对这一点。**
- JSON 模式不支持流式输出。`max_tokens` 默认 256，我们设为 400–500。
- `@cf/meta/llama-3.1-8b-instruct-fast` 的文档页是 404，不用。

## 额度估算（neurons，按 pricing 页单价，token 数为估计）

| 请求 | 输入 / 输出 token | 70B fp8-fast | 3.1-8B |
|---|---|---|---|
| `/api/theme` 一次 | 约 800 / 150 | 约 52 | 约 32 |
| `/api/story` 一次 | 约 250 / 150 | 约 37 | 约 18 |
| 对照：画一张图 | — | 57.6 | — |

单价：70B 每百万 token 输入 26,668、输出 204,805 neurons；8B 输入 25,608、输出 75,147 neurons。

现场估算（5 个家庭）：Change it 约 50 次、Write it 约 15 次、画图约 40 张（含演示），用 70B 合计约 5,500 neurons，在 10,000 的免费额度内。

**发现的问题：** 文本请求一次的消耗和画一张图差不多，但每日 150 张的上限只管画图。如果同一天文本用得多，画图会在 150 张之前就撞上 Cloudflare 的 3036。12/6 当天的量够用；12/4 批量出图那天要避免同时大量跑测试单（跑一轮测试单约 900 neurons）。

## 讨论过程与被否方案

| 议题 | 结论 | 被否方案及原因 |
|---|---|---|
| 默认模型 | 70B fp8-fast，`TEXT_MODEL` 可切换 | 8B：便宜约 40%，但"只改相关字段、不编造"这类指令遵循更弱；有密钥后用测试单实测比较再定 |
| 输出格式 | JSON 模式 + 服务端 zod 严格校验 | 只靠提示词要求输出 JSON：解析失败率高 |
| `/api/theme` 返回结构 | 让模型输出 `status` 字段（changed / needs-feature / not-understood），而不是返回 `{ error }` | 让模型二选一地返回两种不同形状：schema 不好约束 |
| 文本接口每日上限 | 不设 | 和画图共用 150：文本会挤占画图次数 |
| 贴纸 | 20 个 emoji | SVG 素材：12/5 冻结前没时间做 |

## 待续

> 以下四项 deprecated（2026-12-05）：文字已改走 Claude，测试单已跑过（`/change` 15/15，`/write` 3 个样例都是 5 句），见 `docs/progress.md`。

- [ ] 填好 `.env.local` 后跑 `node --env-file=.env.local scripts/eval-text.mjs http://localhost:3000`，把结果表贴到本文下方。
- [ ] 核对 `result.response` 的实际类型；核对单次耗时（目标 ≤ 10 秒）。
- [ ] `/change` 测试单达标线：15 条里至少 80% 改出合理结果，其余落到两种友好提示；不达标就调系统提示词，或比较 8B。
- [ ] `/write` 看"正好 5 句"的达成率和编造程度。编造本身不处理，但如果 5 句经常做不到，要调提示词。
