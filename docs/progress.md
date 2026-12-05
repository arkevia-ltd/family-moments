# 进度追踪

| 日期 | 计划 | 状态 | 备注 |
|---|---|---|---|
| 12/2 周三 | 项目骨架 + `/api/draw` + `/draw`，部署到 Vercel | 本地完成；**未部署**（Vercel 待定） | 单元测试 21 个通过；缺 Cloudflare 密钥，尚未真实出图 |
| 12/3 周四 | `/change` + `/api/theme`；`/write` + `/api/story` | 本地完成（模拟 AI 返回）；**测试单未用真实模型跑** | 单元测试 60 个通过；4 种版式 × 5 种边框已逐一目测（`/change/all-covers`）；顺带做了首页四按钮和 `/sample` 翻页框架 |
| 12/4 周五 | `/sample`、首页；实测出图耗时和 neurons；补齐错误处理 | 未开始 | |
| 12/5 周六 | 图书馆 Wi-Fi 测试；代码冻结 | 未开始 | |

## 待办 / 阻塞

- [x] Hengyu：在 `.env.local` 里填 `CF_ACCOUNT_ID`、`CF_API_TOKEN`、`ANTHROPIC_API_KEY`、`ADMIN_KEY`，然后本地实测
- [x] 实测：出图 2.2 秒，1024×1024 JPEG（约 57.6 neurons/张）
- [x] Cloudflare 已升级 Workers Paid（2026-12-05）
- [x] GitHub 仓库 `arkevia-ltd/family-moments`；Vercel 项目 `family-moments`（Arkevia 账号，Hobby），`main` 推送即部署，网址 https://family-moments-arkevia.vercel.app（2026-12-04）
- [x] 关闭 Vercel 部署保护（2026-12-05）
- [x] 线上实测三个工具：画图 2.4 秒、写故事 3.8 秒、改封面约 3 秒；线上日志只有元数据，区域 syd1
- [x] 域名 `familymoments.arkevia.io` 已加进 Vercel 项目
- [x] Hengyu：在 Cloudflare DNS 加 CNAME `familymoments` → Vercel 给的地址（DNS only，灰色云朵）；https://familymoments.arkevia.io 已通（2026-12-05）
- [x] Hengyu：在 Vercel 项目里配置 `CF_ACCOUNT_ID`、`CF_API_TOKEN`、`ANTHROPIC_API_KEY`、`ADMIN_KEY`，然后重新部署
- [x] Hengyu：在 Claude Console 建 API key，填进 `.env.local` 和 Vercel 的 `ANTHROPIC_API_KEY`
- [x] 实测 Opus 5.5（effort low）：`/change` 1.9–3.9 秒、`/write` 2.7–5.1 秒，保留 Opus
- [ ] iPad Safari 真机：填写 → 出图 → 重画 → 下载
- [x] 跑 `scripts/eval-text.mjs`：`/change` 15/15；`/write` 3 个样例都是 5 句。原计划，`/change` 测试单 ≥ 80%；核对文本模型返回格式和耗时；比较 Opus 5.5 与 Haiku 5.5 的速度和效果（见 `docs/notes/2026-12-04-claude-for-text-tools.md`）
- [x] `/sample` 封面换成 Hengyu 用 Draw it 出的剪纸风海边图（`public/sample/cover.webp`），去掉封面 emoji 贴纸（2026-12-05）
- [x] `/sample` 内容：方向 A（海鸥偷薯条），6 页文字 + Hengyu 用 Draw it 出的 6 张剪纸风图，书名改为 "The Day a Seagull Stole Our Chips"（2026-12-05，待 Hengyu 看效果）
- [x] 首页改版：书本图标 + 标题、三条规则、卡片 emoji，页脚右下角 "Presented by" + 小 Arkevia logo（D14；logo 取自 brand.arkevia.io，2026-12-05）
- [x] 横屏一屏放下、不上下滚动（D15）：1366×620、1280×700、1536×730、1024×700、1920×950、1920×1080 下五个页面实测都不滚动；竖放 iPad 的 Draw it、Change it 仍单列滚动（未改）
- [ ] 待确认：首页是否放 Flat Bush Library 的 logo（需图书馆同意，目前只写 "with Flat Bush Library"）
- [x] 升级 Cloudflare Workers Paid（保留到 1 月第二节课后再定）
- [x] Vercel 设 `DAILY_DRAW_LIMIT=400`
- [ ] Cloudflare 后台设账单提醒
- [ ] 课前各跑一次 Write it 和 Change it 预热（结构化输出首次编译）
- [x] 不丢进度（D13）：内容存 sessionStorage，新结果追加成新版本，Start over，挡下拉刷新，出错兜底页；两个子代理审查后修了下载链接失效、存储被禁止时页面出错两个问题（2026-12-05）
- [ ] iPad 真机验收：下拉刷新是否被挡住；"重新打开最近关闭的标签页"能否带回内容
- [x] Change it 书名超过 40 字符时改为显示"书名太长"（推断规格 42，2026-12-05 Hengyu 决定）
- [x] 40 字符书名在 big-picture + handwritten 下最后一行被切掉，封面书名加第三档字号（超过 32 字符），已目测修好
- [x] 每 IP 每分钟上限默认改为 60（代码默认值，无需配环境变量）
- [x] 真实 AI 测试之后、12/5 冻结之前：按设备限流（D12，已实现并测试）（sessionStorage 匿名编号，每台设备每分钟 10 次），见 `docs/notes/2026-12-04-quota-headcount-and-per-device-limit.md`
- [x] 12/6 活动开始时间：13:00（NZDT）以后，课上用全新一份额度

## 版本

| 版本 | 日期 | 内容 |
|---|---|---|
| 0.1.0 | 2026-12-02 | 骨架、`/api/draw`、`/draw`、最简首页 |
| 0.2.0 | 2026-12-03 | `/api/theme` + `/change`、`/api/story` + `/write`、首页四按钮、`/sample` 框架（占位内容） |
