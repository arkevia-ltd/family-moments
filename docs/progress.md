# 进度追踪

| 日期 | 计划 | 状态 | 备注 |
|---|---|---|---|
| 12/2 周三 | 项目骨架 + `/api/draw` + `/draw`，部署到 Vercel | 本地完成；**未部署**（Vercel 待定） | 单元测试 21 个通过；缺 Cloudflare 密钥，尚未真实出图 |
| 12/3 周四 | `/change` + `/api/theme`；`/write` + `/api/story` | 未开始 | |
| 12/4 周五 | `/sample`、首页；实测出图耗时和 neurons；补齐错误处理 | 未开始 | |
| 12/5 周六 | 图书馆 Wi-Fi 测试；代码冻结 | 未开始 | |

## 待办 / 阻塞

- [ ] Hengyu：在 `.env.local` 里填 `CF_ACCOUNT_ID`、`CF_API_TOKEN`、`ADMIN_KEY`，然后本地实测出图
- [ ] 实测：单张出图耗时（目标 ≤ 10 秒）、图片尺寸、每张实际消耗多少 neurons
- [ ] 确认 Cloudflare 账号是 Workers Free 还是 Paid（Paid 超额会扣费，不会报 3036）
- [ ] 确定 Vercel 团队和套餐，建 GitHub 仓库，连接后部署，并在 Vercel 上配置同样的环境变量
- [ ] iPad Safari 真机：填写 → 出图 → 重画 → 下载

## 版本

| 版本 | 日期 | 内容 |
|---|---|---|
| 0.1.0 | 2026-12-02 | 骨架、`/api/draw`、`/draw`、最简首页 |
