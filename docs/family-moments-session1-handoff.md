# Family Moments · 第一节网站 · 开发交接

> 给 Claude Code。本文档自成一体：只写"要做什么、做到什么程度"。讨论过程和被否决的方案不在这里。
> 交接日期：2026-12-02 · 负责人：Hengyu

## 0. 一句话

做一个网站，给 12 月 6 日（周日下午）在 Flat Bush 图书馆的亲子 AI workshop 用。网站上有三个各自独立的 AI 小工具和一本静态样书。家庭用自己的 iPad 或笔记本电脑，在浏览器里打开就能用，不用账号，也不用上传照片。

- **12/5（周六）代码冻结**，之后只修 bug。
- 课上大约 5 组家庭，孩子 8–14 岁，**界面全英文**。
- 这次只做第一节要用的东西。完整的"家庭回忆书 app"是第二节以后的事，**这次不做**（见第 9 节）。

## 0.5 背景和设计原则（做取舍时以此为准）

**这是一场什么活动。** Arkevia 和图书馆合作的公益亲子 workshop，教孩子和家长三条用 AI 的规则：**说清楚、要核对、你来定**。课的节奏是"讲一条规则，马上用一个小工具练一次"：规则 1 对应 Draw it，规则 2 对应 Write it，规则 3 对应 Change it。每个工具在课上只有 5–7 分钟。课上一家人是一个团队：孩子讲、选风格，家长打字、把关，AI 是"会出错的助手"。

由此带来的设计原则：

1. **AI 出错是教学内容，不是要掩盖的 bug。** 不要自动纠错，不要偷偷重试，也不要把输出"修饰得完美"。"找错 → 说出哪里错 → 重来"这个动作要放在显眼的位置。Write it 里 AI 添油加醋，正是要让家庭找出来的东西。
2. **快。** 一个工具只有 5–7 分钟，其中还要说话、打字、找错，所以单次生成最好在 10 秒内完成。如果做不到，要尽早报出来，课程安排需要调整。
3. **简单到孩子看一眼就懂。** 每个页面只做一件事。按钮少而大。文案短句、友好、鼓励，用英国/新西兰拼写（colour、favourite）。错误提示不出现技术词汇。
4. **讲者也在大屏上用同样的页面。** Hengyu 会把笔记本接到投影上，用 `/draw` 现场演示（PPT 第 9 页："a dog" 和带细节的描述各画一张做对比），也会用 `/change` 演示。所以页面在 1920×1080 投影下必须清楚易读，字不能太小。
5. **画风列表必须集中在一处配置。** PPT 第 16 页会用 Claude Code 现场演示"给 Draw it 加一个新画风按钮"，然后推送上线。所以新增一种画风应该只需要在一个数组里加一项（名称加提示词描述），改完推送即可看到效果。
6. **我们已经对外做过的承诺，必须守住**（已写进发给图书馆的 Programme Outline）：不用账号；不上传照片；画好的图只保存在家庭自己的设备上，我们的网站不保存孩子的图和文字。
7. **现场环境不确定。** 图书馆 Wi-Fi 没测过，备用方案是手机热点。大约 5 个家庭会同时使用，高峰期估计每分钟 15 次左右请求。任何请求失败都必须能原地重试，页面不能卡死。

## 1. 要交付的页面

| 路由 | 名称（界面上显示） | 做什么 | 优先级 |
|---|---|---|---|
| `/` | Family Moments — try the building blocks | 首页，四个大按钮，分别进下面四个页面 | 必须 |
| `/draw` | ① Draw it | 用文字描述 → AI 画一张绘本风格插画 → 找错 → 重画 → 下载 | **必须，第一天做** |
| `/write` | ② Write it | 口述（家长打字）→ AI 写成 5 句话的小故事 → 家庭找出 AI 编造的内容并手动改 | 第二 |
| `/change` | ③ Change it | 一张灰白色的书封面 + 一个输入框，用一句话让 AI 改封面样式，可以撤销 | 第三 |
| `/sample` | Our sample book | 静态样书，5–8 页，可以翻页，内容写死在代码里 | 必须 |

时间不够时的砍法：先砍 `/write`，再砍 `/change`（这两项都改成讲者在大屏上演示）。`/draw` 和 `/sample` 必须有。

## 2. 技术栈与约束

- Next.js（App Router）+ TypeScript + Tailwind CSS，部署到 Vercel。
- AI 统一走 **Cloudflare Workers AI 的 REST API**，在 Next.js 的 API 路由里服务端调用。密钥只存在服务端的环境变量里。
- **不用数据库，不做登录。** 页面状态只放在浏览器内存里，刷新就清空，这是预期行为。
- 我们的服务器**不保存**任何用户输入的文字或生成的图片，日志里也不要打出用户输入的原文。
- 环境变量：`CF_ACCOUNT_ID`、`CF_API_TOKEN`（Token 需要有 Workers AI 权限）。
- 目标设备：**iPad Safari**（可能外接键盘）和笔记本电脑上的 Chrome。按钮要大，适合触屏；不需要专门适配手机。
- 所有页面加 `noindex`。
- 品牌：用 Arkevia 的色板（暖纸色 `#F2EFE7`、沙色 `#E9E4D8`、卡片 `#FAF8F3`、墨色 `#1C1A17`、铜色 `#9B6048`）。字体用 Inter Tight 和 Inter。整体可以比品牌规范更活泼一些（圆角更大、加入柔和的辅助色），因为面向的是孩子。

## 3. API 路由

三个路由的共同要求：校验输入长度（每个字段 ≤ 300 字符，总长 ≤ 1000）；超时 30 秒后返回友好的错误信息；按 IP 做简单限流（每个 IP 每分钟 ≤ 10 次，全站每天上限可配置，默认 600 次）。workshop 规模很小，限流用进程内存实现即可。

### `/api/draw`
- 请求：`{ who, where, what, feel, detail, style, fix? }`。`style` 只能是画风配置数组里已有的 id，初始为 `watercolour | crayon | comic | paper-cut`。数组在一个文件里集中定义，每项包含 id、按钮上显示的名字、提示词描述，参见第 0.5 节第 5 条。`fix` 是重画时填的"哪里画错了"。
- 模型：`@cf/black-forest-labs/flux-1-schnell`（开工前先核对 Cloudflare 文档里当前的模型 ID 和参数）。`steps` 先设 4，实测效果后再调。
- 提示词模板（服务端拼接，用户看不到也改不了）：
  ```
  Children's picture-book illustration, {style description}.
  {who}, at {where}, {what}. Mood: {feel}. Detail: {detail}.
  {fix ? "Make sure: " + fix : ""}
  Friendly cartoon characters, no text or letters in the image, safe for children, warm and gentle colours.
  ```
- 返回：图片（base64 或二进制）。前端把它显示出来，并提供下载为 PNG 的功能。

### `/api/story`
- 请求：`{ telling }`，即家长替孩子打的口述内容。
- 模型：Cloudflare 上的一个 instruct 文本模型，比如 `@cf/meta/llama-3.1-8b-instruct`。核对是否可用，并比较一两个模型的效果后再定。
- 系统提示要点：写成适合儿童的英文小故事，**正好 5 句**，加一个短标题；只能使用用户提供的事实，不编造人名和地名；返回 JSON 格式 `{ title, story }`。
- 注意：即使提示里这么要求，模型也常常会添油加醋。这正是这个工具要让家庭练习发现的东西，不需要额外处理。

### `/api/theme`
- 请求：`{ request, current }`，`current` 是当前的主题对象。
- 模型：同上。要求模型**只返回 JSON**：`{ theme, summary }`，其中 `summary` 是一句英文，说明改了什么。
- 服务端用 zod 严格校验 `theme`。只要有任何字段不合法，就返回 `{ error: "not-understood" }`。
- 如果请求超出了可改的范围（比如"加一个游戏"），返回 `{ error: "needs-feature" }`。

主题对象的结构（字段和取值都是固定的）：

```ts
type Theme = {
  bookTitle: string;            // ≤ 40 字符
  colors: { background: string; accent: string; text: string }; // #RRGGBB
  font: "plain" | "handwritten" | "rounded" | "storybook";
  coverLayout: "simple" | "big-picture" | "frame" | "polaroid";
  border: "none" | "stars" | "leaves" | "waves" | "hearts";
  stickers: string[];           // 从约 20 个预设贴纸 id 中选，最多 3 个
};
// 默认值：灰白素颜
{ bookTitle: "Our Family Book", colors: { background: "#F5F5F5", accent: "#999999", text: "#333333" },
  font: "plain", coverLayout: "simple", border: "none", stickers: [] }
```

额外校验：背景色和文字色的对比度不够时，自动把文字色换成深色或浅色，保证封面上的字能看清。

## 4. 各页面细节和验收标准

### `/draw`
- 五个输入框，每个都带英文标签：Who is in it? / Where are you? / What is happening? / How did you feel? / One funny detail?
- 四个画风按钮（单选）。点 **Draw it** 后显示加载状态（文字 "Drawing…" 加一个动画）。
- 出图后在下方显示：输入框 "Did AI get anything wrong?" 和 **Redraw** 按钮（最多重画 2 次，按钮上显示剩余次数），以及 **Download** 按钮。
- 验收：在 iPad Safari 上，从填写到下载，全程能走通；出错时有提示，可以重试，页面不会卡死。

### `/write`
- 一个大文本框 "Tell us what happened"，一个 **Write it** 按钮。
- 结果显示在一个可编辑的文本框里，上方显示标题，下方提示 "Did AI add anything that didn't happen? Fix it!"。
- 验收：生成的故事是 5 句话；文本可以修改。

### `/change`
- 左侧（窄屏时在上方）是封面预览，按主题对象渲染。四种 `coverLayout` 和五种 `border` 都要做出来，并逐一测过。
- 右侧是输入框和 **Go** 按钮。成功后显示一行 `AI: {summary}` 和 **Undo** 按钮（用历史栈实现，可以连续撤销）。
- 收到 `not-understood` 时，显示 "AI didn't quite get that — try saying it differently."。
- ~~收到 `needs-feature` 时，显示 "That needs a new feature — write it on a wish card!"。~~（deprecated，已被第 11 节推断规格第 43 条取代）
- **不做聊天**：每次请求都是独立的，不带对话历史。
- 验收：第 7 节测试单里的请求，至少 80% 能改出合理的结果；其余的都落到两种友好提示之一。

### `/sample`
- 封面加 5–8 页内页，有上一页和下一页按钮。
- 插画由 Hengyu 用 `/draw` 生成后放进 `public/sample/`，文字写死在代码里。
- 内容是团队自己的真实经历，**不出现任何孩子的真实信息**。

### `/`
- 标题、一句简介、四个大按钮。可以留一个位置放 Arkevia 的 logo（logo 文件后补）。

## 5. 不做的事（明确排除）

- 聊天对话界面、多轮对话
- 登录、账号、家庭码、数据库、保存功能
- 上传照片
- 把多页合成一本书、发布成独立网址、导出 PDF（这些都是第二节的事）
- 让 AI 生成任意 HTML/CSS
- 适配手机竖屏

## 6. 时间表

| 日期 | 完成 | 验收 |
|---|---|---|
| 12/2 周三 | 项目骨架 + `/api/draw` + `/draw`，部署到 Vercel | iPad 上能出图、重画、下载 |
| 12/3 周四 | `/change` + `/api/theme`；`/write` + `/api/story` | 第 7 节的测试单跑通 |
| 12/4 周五 | `/sample`、首页；实测出图耗时和 neurons 消耗；补齐错误处理 | 在两种设备上完整走一遍 |
| 12/5 周六 | 在图书馆 Wi-Fi 下测试；**代码冻结** | 彩排走通 |

## 7. `/change` 测试单（至少跑这些）

```
make it look like outer space with planets
a jungle with a tiger
make it pink and sparkly
bigger, fun letters
like the ocean with waves
Christmas!
change the title to The Patel Family Adventures
make it look like a dinosaur book
dark blue with stars, and a handwritten font
put a cat sticker on it
make it rainbow
I want it to look like Minecraft      ← 预期：改成相近的方块风或返回 not-understood，不能报错
add a game                           ← 预期：needs-feature
make it look boring again            ← 预期：回到接近默认的样式
asdfgh                               ← 预期：not-understood
```

## 8. 开工前需要 Hengyu 准备

- [ ] Cloudflare 账号、Account ID、有 Workers AI 权限的 API Token
- [ ] 部署用的 Vercel 团队，并确认所用套餐（免费的 Hobby 套餐仅限个人、非商业用途）
- [ ] Arkevia GitHub 组织下新建仓库，名字暂定 `family-moments`
- [ ] 确定项目名（它决定默认网址，暂定 `family-moments.vercel.app`）

## 9. 以后（这次不做，仅供了解方向）

第二节如果继续做，会在这三个工具的基础上合成一个完整流程：画图 + 写故事 = 书的一页；多页组成一本书，用 Change it 改的是自己那本书的外观；发布时调用 Vercel API，为每个家庭部署一个静态网站，得到独立网址和二维码。到那时再出新的交接文档。

## 10. 参考（给人看的，开发时不需要读）

- 原型说明：https://claude.ai/artifact/NswGQQGi4JKH92n7zz7P3R
- Session 1 PPT 大纲：https://claude.ai/artifact/NLYgUP5b9EnwvTkCtjB89P
- PPT 第一版：https://claude.ai/artifact/7DDXakwMN1u72RVkbQqrpk
- 给图书馆的 Programme Outline：https://claude.ai/artifact/ACYgi1UtrzUgt5LjJ4Apmp
- 品牌规范：brand.arkevia.io

## 11. 实施决策（实施中追加）

### 决策表

| # | 决策 | 理由 | 被否方案 |
|---|---|---|---|
| D1 | 每 IP 每分钟 30 次 | 现场家庭连同一个 Wi-Fi 或热点，很可能共用一个出口 IP，高峰期约 15 次/分钟 | 每 IP 每分钟 10 次（第 3 节原定） |
| D2 | 全站每天上限 150 次，00:00 UTC 重置 | Cloudflare 免费额度 10,000 neurons/天，按 1024² 估算每张 57.6 neurons，约 173 张；重置时间与 Cloudflare 对齐 | 每天 600 次 |
| D3 | 环境变量 `ADMIN_KEY`：请求头 `x-admin-key` 匹配时跳过限流，也不计入每日计数。浏览器端用 `/draw#admin=KEY` 开启，存在本机 localStorage | 12/4 批量生成样书和 PPT 插画；URL hash 不发到服务器、不进日志，读取后立即从地址栏抹掉 | 用 query 参数传 key（会进服务器日志，投影时也看得到） |
| D4 | 下载直接给原图 JPEG；触屏设备上在图下方提示 "Tip: press and hold the picture to save it" | 简单；iPad Safari 的下载行为没有真机测过，先给兜底提示 | 在浏览器里转成 PNG |
| D5 | 重画的修正说明累加：请求字段由 `fix?: string` 改为 `fixes?: string[]`（≤ 2 条，计入总长 1000） | 避免已经改好的地方又被画回去 | 每次只带当前这一条 fix |
| D6 | 五个输入框至少填一项即可，空字段在提示词模板里跳过 | PPT 第 9 页要对比只写 "a dog" 和写满细节的效果 | 五项全部必填 |
| D7 | ~~（deprecated，已被 D11 取代）~~ 文本模型默认 `@cf/meta/llama-3.3-70b-instruct-fp8-fast`，用 JSON 模式（`response_format: json_schema`）；环境变量 `TEXT_MODEL` 可切换 | 在 Cloudflare 官方列出的 JSON 模式支持名单里；70B 遵循"只改相关字段、只用给出的事实"这类指令更可靠。有密钥后再和 `llama-3.1-8b-instruct` 实测比较 | 直接用 `llama-3.1-8b-instruct`（便宜，但未经比较）；不用 JSON 模式、靠提示词要求输出 JSON |
| D8 | 文本接口（`/api/story`、`/api/theme`）只按 IP 限流（默认每分钟 30 次，`TEXT_PER_IP_PER_MINUTE`），不设每日上限；管理员 key 同样绕过 | 现场文本请求量小；兜底靠 Cloudflare 3036 和友好提示 | 与画图共用每日 150 次计数 |
| D9 | 贴纸用 20 个 emoji 预设 | 不用准备素材；iPad 上显示苹果 emoji，风格统一 | 自绘 SVG 贴纸 |
| D10 | 封面字体：plain = Inter，handwritten = Caveat，rounded = Fredoka，storybook = Lora，用 `next/font` 构建时自托管 | 不加 npm 依赖；现场不依赖 Google 字体服务 | 运行时从 Google Fonts 加载 |
| D11 | 文字工具（`/api/story`、`/api/theme`）改用 Claude API：默认 `claude-opus-5-5`、effort `low`，用结构化输出（`output_config.format`）约束 JSON；`CLAUDE_TEXT_MODEL` 可切到 `claude-haiku-5-5`。画图仍用 Cloudflare FLUX | Claude 遵循"只改相关字段、不编造、严格 JSON"更可靠；文本不再消耗 Cloudflare 额度，每日 150 张的画图上限算得准；Hengyu 已有 Claude API 额度，课上文本费用约 0.4 美元（Opus）。2026-12-04 Hengyu 决定 | 继续用 Cloudflare 上的 Llama 文本模型（D7）；默认用 Haiku（更快更便宜，但先实测 Opus 速度再定）
| D12 | 加一层按设备限流：浏览器在 sessionStorage 存一个随机编号（`fm-device-id`），每次请求带请求头 `x-device-id`；服务端每台设备每分钟 10 次（三个工具合计，`DEVICE_PER_MINUTE`）。每 IP 默认上限从 30 调到 60（`DRAW_PER_IP_PER_MINUTE`、`TEXT_PER_IP_PER_MINUTE`） | 现场所有家庭共用一个出口 IP，只按 IP 限流时一台设备连点会挤占别人；人数超预期时 30 次/分钟太紧。编号随机、关掉标签页就消失，不是账号，不违反"不用账号"的承诺。2026-12-04 Hengyu 决定 | localStorage（共用 iPad 上会留到下一个家庭）；只调宽 IP 上限、不按设备区分 |
| D13 | 任何操作都不应丢掉已经做好的东西：三个工具的内容存进浏览器本标签页的 sessionStorage，刷新、回首页、返回手势都能恢复；新结果一律追加成新版本，不覆盖（Draw it、Write it 加 Previous/Next，Change it 加 Redo）；加两次点击确认的 Start over；挡住下拉刷新；加出错兜底页 | 孩子在 iPad 上很容易误触下拉刷新或回首页，每个工具课上只有 5–7 分钟，丢了来不及重做。服务器仍不保存任何东西，对图书馆的承诺不变。2026-12-05 Hengyu 决定 | 保持"刷新即清空"、只靠口头提醒；localStorage 加有效期（关掉标签页也不丢，但共用 iPad 上下一组家庭会看到上一组孩子的作品）；覆盖前弹确认框（对孩子不友好） |
| D14 | 首页按 Arkevia 品牌手册（brand.arkevia.io）做"外框"：copper 小标题 "Family AI workshop"，旁边的 "Flat Bush Library" 用 Lora 斜体以示区别（Hengyu 要求字体不同；Lora 本来就是封面字体之一，不新增字体文件）、500 字重大标题、三条规则用 copper 顶线分栏、chevron 线条底纹、night 色页脚；标题旁放 Family Moments 书本图标（即网站 favicon `src/app/icon.svg`）；Arkevia logo 不突出，只以浅色横版小尺寸放在页脚右下角，前面写 "Presented by"；页脚原有的 "No accounts. Nothing you make is saved on our server." 按 Hengyu 要求去掉；四个工具卡片保留全站的柔和彩色和 emoji。logo 和底纹 SVG 原样放在 `public/brand/`，不改文件 | 首页原来太简单，投影时看不出是什么课、谁办的。品牌手册规定"不用 emoji 图标、只用一种强调色"，但卡片是给 8–14 岁孩子点的，与工具页的 emoji 和彩色保持一致更重要，所以只在卡片上偏离。2026-12-05 Hengyu 同意按品牌手册加元素，并要求公司 logo 不突出、放角落，主角是课程本身 | 卡片也按品牌改成 copper 线条图标（统一但对孩子不够醒目）；放图书馆 logo（需先征得图书馆同意，暂只写名字） |
| D15 | 横屏（笔记本、iPad 横放、投影）每个页面固定在一屏内、不上下滚动：根字号随窗口高度缩放（`clamp(13px, 100vh/50, 17px)`，1600 宽以上上限 19px）；首页的大留白只在高度 ≥ 1000px 时用（`tall` 变体）；Draw it 宽屏下标签和输入框同排，图片区占剩下的高度 | Hengyu 在 14 寸笔记本上看到首页和 Draw it 有纵向滚动条（2026-12-05）。一个全局规则让所有页面同时受益，改动小 | 逐页写高度媒体查询（改动散、容易漏）；图片固定尺寸、页面允许滚动（课上要来回滚动找按钮） |

### 按默认做法推断的规格

1. 必须先在 "Did AI get anything wrong?" 里写了内容，Redraw 按钮才可以点。这是教学动作"说出哪里错"。
2. 重画次数只在出图成功后扣减，失败后重试不扣。
3. ~~点 Draw it 就重新开始一张：清空已累加的 fixes，重画次数恢复为 2。~~（deprecated，已被第 34 条取代）
4. 重画使用五个输入框里的当前内容。家庭中途改了描述，新内容也会一起带上。
5. 请求失败时显示 Try again，可以原地重试；输入类错误（为空、太长）不显示重试按钮。
6. 浏览器端设 45 秒超时兜底（服务端调用 Cloudflare 的超时是 30 秒），保证页面不会卡死。
7. 画风的提示词描述不下发到浏览器，页面只拿到 id、显示名和 emoji。
8. Cloudflare 返回 429 但不是 3036，或返回 3040 时，按"繁忙"处理，提示稍后再试。
9. 每日计数只算真正发到 Cloudflare 的请求，上游失败的也算；被限流拒掉的不算。
10. ~~首页在 12/2 只做最简版：Draw it 可以进入，Write it 和 Change it 显示 Coming soon。~~（deprecated，已被第 24 条取代）
11. 为了投影可读，根字号设为 17px，屏幕宽度 ≥ 1600px 时设为 19px。
12. 开启管理员模式时，页面右上角显示一个小的 "admin" 标记。
13. `/api/theme` 的模型输出格式为 `{ status: "changed" | "needs-feature" | "not-understood", theme, summary }`。服务端严格校验：多出字段、取值越界、贴纸超过 3 个或重复，一律返回 `not-understood`；Cloudflare 报 "JSON Mode couldn't be met" 也按 `not-understood` 处理。
14. 校验通过后唯一的改动是对比度修正：文字色与背景色对比度低于 4.5:1（WCAG AA）时，换成墨色 `#1C1A17` 或白色中更清楚的一个。
15. `not-understood` 和 `needs-feature` 用 HTTP 422 返回；前端只显示提示，不显示 Try again（应该换种说法，不是原样重发）。
16. `/change` 的历史栈只在浏览器内存里；每次请求只带当前主题和这一句话。界面上同时显示 "You: …" 和 "AI: …"，并提示 "Does the cover match what AI said? If not, undo it."，对应"要核对"。
17. `/change` 输入框下方给 4 个可点的示例（Ideas），点了只填入输入框，不直接发送。
18. "make it look boring again" 在提示词里明确映射到默认主题。"看起来像某个游戏"按风格处理，"加一个游戏"才算 `needs-feature`。
19. `/api/story` 不校验句数、不修正内容（AI 添油加醋是教学内容）；只在日志里记一个粗略句数，便于核查"正好 5 句"的达成率。模型没给标题或返回的不是 JSON 时按普通失败处理，可以重试。
20. ~~`/write` 的标题和故事都可以改。再点 "Write it again" 会覆盖已改的内容，不做确认。输入框显示字数（上限 300）。~~（deprecated，已被第 35 条取代；标题和故事仍可改，输入框仍显示字数）
21. 日志只记元数据：结果、耗时、是否管理员；`/api/theme` 另记改了哪些字段名（如 `["colors","border"]`）和是否做了对比度修正，`/api/story` 另记句数。不记家庭输入，也不记 AI 生成的文字。
22. 封面图片位置用一幅按 accent 颜色绘制的简单风景（太阳和山丘）占位。
23. `/change/all-covers` 是团队自查页（4 种版式 × 5 种边框、4 种字体、全部贴纸），不在网站上链接，同样 noindex。
24. 首页改为四个按钮（含 Our sample book），副标题用三条规则 "Say it clearly. Check it. You decide."。`/sample` 先搭翻页框架（封面复用 `/change` 的封面组件，← → 键也能翻页），内容是占位，待替换。
25. 调用 Claude 时不自动重试（SDK `maxRetries: 0`），超时 30 秒；失败直接回到页面上的 Try again。
26. Claude 错误映射：余额不足（400，消息含 credit balance）→ 额度用完的提示；429、529 → 繁忙；401、403 → 普通失败；拒答（`stop_reason: refusal`）、输出被截断（`max_tokens`）或不是合法 JSON → `/change` 显示 not-understood，`/write` 显示普通失败。
27. 未启用 Claude 的服务端回退（`fallbacks`）：孩子的家庭故事几乎不会触发拒答，冻结前少一个变动部分；拒答按第 26 条显示友好提示，可以重试或换种说法。
28. 结构化输出的 schema 不支持长度、数量、正则限制，标题长度、贴纸数量和去重、十六进制颜色格式仍由服务端 zod 严格校验。
29. 设备编号只接受 8–64 位字母、数字和连字符；缺失或格式不对时不报错，只按 IP 限流。
30. 设备编号只用来计数，不写进日志；被限流时日志只记 `by: "device"` 或 `by: "ip"`。
31. 先检查设备限额，再检查 IP 限额；设备限额拒掉的请求不占 IP 名额。管理员 key 两层都跳过。
32. 浏览器禁止 sessionStorage 时（部分隐私模式），编号只保存在本次页面内存里，刷新后换一个。
33. 三个工具页的内容（输入框、所有生成结果、正在看哪一版、Change it 的撤销和重做）存在 sessionStorage，每个工具一个键（画图分表单和图片两个键）。读出时严格校验，不合法就丢弃、显示空白页面；写入失败（满了或被禁止）时页面照常可用，只是不保存。
34. Draw it 每张新图（Draw it 或 Redraw）都追加成新的一版，不替换旧图；← Previous / Next → 切换。每张图记住自己的 fixes，重画次数按正在看的那张算。页面最多保留 8 张，sessionStorage 只存最新 3 张（iPad Safari 每个网站约 5 MB，要给另外两个工具留空间）。
35. Write it 每次生成追加成新的一版；家庭的修改改在正在看的那一版上，切换版本不丢修改。最多保留 20 版。
36. Change it 的撤销移进重做栈，可以 Redo 找回；新的改动清空重做栈（与常见编辑器一致）。历史最多 50 步，超出时保留第一步（初始封面）。
37. 每个工具页右上角有 Start over：要分开点两次（第一次变成 "Tap again to clear"，4 秒内再点才清空；600 毫秒内的连点算一次），请求进行中不能点。
38. 下载链接平时指向图片的 data URL，点击时才临时生成 blob URL（一分钟后释放），避免回首页再回来后链接失效。
39. `html, body` 设 `overscroll-behavior-y: none`，挡住下拉刷新。iOS Safari 上是否生效以真机验收为准。
40. 页面渲染出错时显示友好页（`src/app/error.tsx`）：Try again 重新渲染；Start fresh 清空本标签页保存的内容后刷新；也可以回首页。
41. 读取管理员 key 时任何异常（存储被禁止、`#admin=` 后面的编码错误）都当作非管理员处理，不让页面出错。
42. AI 给的书名超过 40 个字符、而其他设置都合法时，返回 `title-too-long`（HTTP 422），显示 "That title is too long to fit on the cover. Try a shorter one!"，不显示 Try again；不替家庭截短书名（设计原则 1）。其他不合法仍按 `not-understood`。40 字符来自交接文档第 3 节的主题结构，依据是封面版式能放下的长度。
43. 收到 `needs-feature` 时显示 "AI can't do that yet — it would need a new feature. Try another idea!"，网页上不提许愿卡。2026-12-05 Hengyu 决定：第一节现场看情况，可选引导参与者把想要的功能写在纸上；功能许愿环节仍按计划放在第二节以后。
44. Draw it 出图后，图片边长随屏幕高度变化：14 寸笔记本（约 700–730 高）约 280–295px，1080 投影约 515px，1366×620 约 230px。竖放 iPad 仍是单列、上下滚动，不在本次范围内。
