# 进度追踪

| 日期 | 计划 | 状态 | 备注 |
|---|---|---|---|
| 12/2 周三 | 项目骨架 + `/api/draw` + `/draw`，部署到 Vercel | 本地完成；**未部署**（Vercel 待定） | 单元测试 21 个通过；缺 Cloudflare 密钥，尚未真实出图 |
| 12/3 周四 | `/change` + `/api/theme`；`/write` + `/api/story` | 本地完成（模拟 AI 返回）；**测试单未用真实模型跑** | 单元测试 60 个通过；4 种版式 × 5 种边框已逐一目测（`/change/all-covers`）；顺带做了首页四按钮和 `/sample` 翻页框架 |
| 12/4 周五 | `/sample`、首页；实测出图耗时和 neurons；补齐错误处理 | 未开始 | |
| 12/5 周六 | 图书馆 Wi-Fi 测试；代码冻结 | 未开始 | |

## 待办 / 阻塞

- [ ] Hengyu：在 `.env.local` 里填 `CF_ACCOUNT_ID`、`CF_API_TOKEN`、`ANTHROPIC_API_KEY`、`ADMIN_KEY`，然后本地实测
- [ ] 实测：单张出图耗时（目标 ≤ 10 秒）、图片尺寸、每张实际消耗多少 neurons
- [ ] 确认 Cloudflare 账号是 Workers Free 还是 Paid（Paid 超额会扣费，不会报 3036）
- [x] GitHub 仓库 `arkevia-ltd/family-moments`；Vercel 项目 `family-moments`（Arkevia 账号，Hobby），`main` 推送即部署，网址 https://family-moments-arkevia.vercel.app（2026-12-04）
- [ ] Hengyu：关闭 Vercel 部署保护（Vercel Authentication），否则家庭打不开网站
- [ ] Hengyu：在 Vercel 项目里配置 `CF_ACCOUNT_ID`、`CF_API_TOKEN`、`ANTHROPIC_API_KEY`、`ADMIN_KEY`，然后重新部署
- [ ] Hengyu：在 Claude Console 建 API key，填进 `.env.local` 和 Vercel 的 `ANTHROPIC_API_KEY`
- [ ] 有 Claude key 后：实测 Opus 5.5（effort low）单次耗时，超过 10 秒就把 `CLAUDE_TEXT_MODEL` 换成 `claude-haiku-5-5`
- [ ] iPad Safari 真机：填写 → 出图 → 重画 → 下载
- [ ] 有密钥后：跑 `scripts/eval-text.mjs`，`/change` 测试单 ≥ 80%；核对文本模型返回格式和耗时；比较 Opus 5.5 与 Haiku 5.5 的速度和效果（见 `docs/notes/2026-12-04-claude-for-text-tools.md`）
- [ ] `/sample` 真实内容：团队的真实经历文字（5–8 页）+ Hengyu 用 `/draw` 生成的插画放进 `public/sample/`
- [ ] 首页 Arkevia logo 文件
- [ ] Hengyu：决定是否升级 Cloudflare Workers Paid（建议保留到 1 月第二节课后）；升级后调高 `DAILY_DRAW_LIMIT`（建议 400），并设账单提醒
- [ ] Hengyu：确认部署时把每 IP 每分钟上限调到 60（应对人数超预期）
- [ ] 真实 AI 测试之后、12/5 冻结之前：按设备限流（sessionStorage 匿名编号，每台设备每分钟 10 次），见 `docs/notes/2026-12-04-quota-headcount-and-per-device-limit.md`
- [x] 12/6 活动开始时间：13:00（NZDT）以后，课上用全新一份额度

## 版本

| 版本 | 日期 | 内容 |
|---|---|---|
| 0.1.0 | 2026-12-02 | 骨架、`/api/draw`、`/draw`、最简首页 |
| 0.2.0 | 2026-12-03 | `/api/theme` + `/change`、`/api/story` + `/write`、首页四按钮、`/sample` 框架（占位内容） |
