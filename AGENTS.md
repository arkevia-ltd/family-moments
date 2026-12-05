# Family Moments（第一节网站）

<!-- CLAUDE.md 只有一行 @AGENTS.md，规则都写在这里。只写代码里看不出来、且会改变实现方式的信息。 -->

## 一句话
Arkevia 与 Flat Bush 图书馆合作的公益亲子 AI workshop（2026-12-06 周日下午，约 5 组家庭，孩子 8–14 岁）用的网站：三个独立 AI 小工具（Draw it / Write it / Change it）加一本静态样书。教三条规则：说清楚、要核对、你来定。

## 当前阶段
开发中。**12/5（周六）代码冻结，之后只修 bug。**
- 本阶段规格：`docs/family-moments-session1-handoff.md`（含第 11 节实施决策表）
- 进度只看：`docs/progress.md`
- 背景（给人看）：`docs/Family Moments 原型：做成什么样、怎么做.md`，其附录是第二节以后的完整 app，**本阶段不做**

## 本阶段不做
- 聊天界面、多轮对话（`/change` 每次请求独立，不带历史）
- 登录、账号、家庭码、数据库、任何保存功能
- 上传照片
- 合成整本书、发布独立网址、导出 PDF（第二节的事）
- 让 AI 生成任意 HTML/CSS
- 手机竖屏适配

## 硬约束（任何情况不豁免）
- **对外承诺**（已写进给图书馆的 Programme Outline）：不用账号；不上传照片；服务器不保存孩子的图和文字。
- **日志里不出现用户输入的原文，也不出现 AI 生成的文字**，只记结果、耗时、画风 id 这类元数据。三个 API 各有测试守着（各自 `route.test.ts` 里的 "never logs what families typed"）。
- 页面内容只存在浏览器本标签页（sessionStorage）：刷新、回首页都能恢复，关掉标签页即清空；服务器不保存。换组时用页面上的 Start over 或关掉标签页。
- 画图（`/api/draw`）走 Cloudflare Workers AI REST API；文字（`/api/story`、`/api/theme`）走 Claude API（官方 SDK `@anthropic-ai/sdk`）。都只在服务端调用；密钥只在服务端环境变量里。
- 提示词模板只在服务端拼接，家庭看不到也改不了。
- **画风只在 `src/lib/draw-styles.ts` 一个数组里定义。** PPT 第 16 页会现场演示"加一个画风 → 推送上线"，加一项（id、label、可选 emoji、description）就必须能生效，不能要求改别处。
- 所有页面 `noindex`（metadata、`X-Robots-Tag` 头、robots.txt 三处）。
- API 共同要求：每个字段 ≤ 300 字符、总长 ≤ 1000；上游超时 30 秒并返回友好提示；限流见下。

## 设计原则（做取舍时以此为准）
1. **AI 出错是教学内容。** 不自动纠错、不偷偷重试、不美化输出。"找错 → 说出哪里错 → 重来"要放在显眼处。
2. **快。** 每个工具课上只有 5–7 分钟，单次生成目标 ≤ 10 秒；做不到要尽早报给 Hengyu。
3. **孩子一看就懂。** 一页只做一件事，按钮少而大（触屏）。文案短句、友好，**英国/新西兰拼写**（colour、favourite）。错误提示不出现技术词汇。
4. **讲者用同样的页面投影。** 1920×1080 投影下必须清楚，字不能小。
5. **现场网络不确定**（图书馆 Wi-Fi 未测，备用手机热点）。任何失败都能原地重试，页面不能卡死。
- 界面全英文；目标设备 iPad Safari（可能外接键盘）和笔记本 Chrome。

## 限流与额度（实现在 `src/lib/rate-limit.ts`）
- 每 IP 每分钟 60 次（现场所有家庭可能共用一个出口 IP），全站每天 150 次画图（默认值；线上 `DAILY_DRAW_LIMIT=400`，Cloudflare 已升级 Workers Paid）。
- 每台设备每分钟 10 次（三个工具合计）：浏览器在 sessionStorage 存随机编号 `fm-device-id`，请求头 `x-device-id` 带上（`src/lib/device-id.ts`）。编号不是账号，不进日志；缺失时只按 IP 限流。
- 每天的计数在 **00:00 UTC（新西兰夏令时 13:00）** 重置，与 Cloudflare 免费额度的重置时间一致。
- 文本接口（`/api/story`、`/api/theme`）按 IP（每分钟 60 次）和设备限流，不设每日上限。文本走 Claude，不消耗 Cloudflare 额度；Claude 余额用完时显示同样的友好提示。
- 请求头 `x-admin-key` 等于 `ADMIN_KEY` 时跳过限流，也不计入每日计数（Hengyu 批量出图用）。浏览器里打开 `/draw#admin=KEY` 开启，`#admin=off` 关闭。
- 内存限流按 serverless 实例各自计数，是近似值；真正兜底的是 Cloudflare 的 3036 错误，前端会显示友好提示。

## 技术栈
- Next.js 16（App Router）+ TypeScript + Tailwind CSS 4，部署到 Vercel；zod；测试用 vitest。
- 品牌色：暖纸色 `#F2EFE7`、沙色 `#E9E4D8`、卡片 `#FAF8F3`、墨色 `#1C1A17`、铜色 `#9B6048`，外加柔和辅助色（见 `globals.css`）。字体：Inter Tight（标题）、Inter（正文）。

## 常用命令
- 安装：`npm install`
- 本地运行：`npm run dev`（需要 `.env.local`，参考 `.env.example`）
- 测试：`npm test`；类型检查和 lint：`npx tsc --noEmit`、`npm run lint`
- 部署：推送到 `main`（GitHub `arkevia-ltd/family-moments`），Vercel 项目 `family-moments`（Arkevia 账号）自动部署到 https://familymoments.arkevia.io（DNS 在 Cloudflare，CNAME 指向 Vercel；备用 https://family-moments-arkevia.vercel.app），函数区域悉尼 syd1

## 目录结构（只写不明显的部分）
- `src/lib/draw-styles.ts`：画风配置（唯一来源）
- `src/lib/draw-request.ts`：`/api/draw` 的输入校验和提示词模板
- `src/lib/draw-messages.ts`：给家庭看的错误文案（集中在这里改）
- `src/lib/cloudflare.ts`：Workers AI 画图调用和错误码映射（其中的文本 JSON 模式已 deprecated，不再使用）
- `src/lib/claude.ts`：Claude 文本调用（结构化输出）和错误码映射；默认 `claude-opus-5-5`、effort `low`，`CLAUDE_TEXT_MODEL`、`CLAUDE_TEXT_EFFORT` 可切换；不自动重试
- `src/lib/theme.ts`：封面主题的字段、取值、贴纸列表、对比度修正（前后端共用）；`theme-request.ts` 是 `/api/theme` 的提示词和严格校验
- `src/lib/story-request.ts`：`/api/story` 的提示词和校验
- `src/lib/tool-messages.ts`：Write it / Change it 给家庭看的文案
- `src/lib/sample-book.ts`：样书内容（目前是占位）
- `src/lib/saved-state.ts`：三个工具页的 sessionStorage 保存、读取校验和"版本"列表（新结果追加、不覆盖）；`src/app/tool-controls.tsx` 是共用的 Start over、Previous/Next 按钮
- `src/app/error.tsx`：页面出错时的友好兜底页
- `src/app/change/Cover.tsx`：按主题渲染封面；`/change/all-covers` 是自查页，列出全部版式 × 边框
- `scripts/eval-text.mjs`：对运行中的站点跑 `/change` 测试单和 `/write` 样例
- `docs/notes/`：讨论纪要，一个主题一个文件

## 关键路径（动工前说明可能怎么失败、怎么发现）
- 调用 Cloudflare Workers AI（画图）：模型 ID 或参数变化、超时、额度用完（3036）、容量不足（3040）。改动前先查官方文档，改动后跑 `npm test`。
- 调用 Claude API（文字）：模型 ID 或参数变化、超时、余额用完（400 credit balance）、繁忙（429、529）、拒答或输出被截断。改动前先查官方文档，改动后跑 `npm test`。
- 限流和每日计数：改动后跑 `rate-limit.test.ts` 和 `route.test.ts`。
- 隐私：任何新增日志或存储都要先对照"硬约束"。

## 已知坑
- Next 16 的 `LayoutProps` 等全局类型由构建生成。新克隆的仓库先跑一次 `npm run build` 或 `npm run dev`，`tsc` 才不报错。
- `next dev` 会自动往本文件写入下面的 Next.js 规则块，保留它，不要删。
- FLUX 返回 base64 JPEG。下载直接给原图，不转 PNG。

## 验证方式
- `npm test`：覆盖输入校验、提示词拼接、限流、Cloudflare 和 Claude 错误码映射、管理员绕过、日志不含用户输入；主题严格校验和对比度修正。
- 真实模型：`node --env-file=.env.local scripts/eval-text.mjs http://localhost:3000`（第 7 节测试单，验收 ≥ 80%）。
- 页面：iPad Safari 和笔记本 Chrome 真机走一遍"填写 → 出图 → 重画 → 下载"，再看一遍 1920×1080 投影效果。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
