# work buddy

个人定制的日程 + 背单词 + AI 排程助手。给个别几个人用，不做成大产品。

## 核心模块

- **背单词 SRS**：上传单词 PDF，Claude 结构化解析成词条；SM-2 风格的间隔重复抽查（记住 / 模糊 / 没记住）。
- **AI 日程规划**：输入可用时间段、任务量（课程数、单词量）、想做的事，Claude 生成当天日程；每天结束手动复盘，复盘数据反哺后续排程的时长预估。
- **今日待办**：登录后的仪表盘，展示待复习单词数和今日日程。

日历/提醒本轮明确不做（详见项目讨论）：提醒推送留到之后视需要再加（短信/邮件/电话），这一版只做网站内的"今日待办"视图。

## 技术栈

Next.js (App Router, TypeScript) + Prisma + SQLite + NextAuth (credentials) + Anthropic SDK。

## 开始使用

```bash
cp .env.example .env
# 填入 ANTHROPIC_API_KEY 和 AUTH_SECRET（随便生成一个随机字符串即可）

npx prisma migrate dev
npm run dev
```

**没有公开注册入口**，账号只能由管理员开。第一个管理员账号用脚本创建：

```bash
ADMIN_EMAIL=me@example.com ADMIN_PASSWORD=xxxxxxxx npm run create-admin
```

用这个账号登录后，导航栏会出现"账号管理"，在那里给其他人开账号（邮箱+初始密码），把密码告诉对方即可。

## 数据模型

- `User`（含 `isAdmin`）— 账号
- `VocabDeck` / `VocabCard` / `ReviewLog` — 单词表、单词卡片（含 SM-2 状态）、每次抽查记录
- `DailyPlan` / `PlanTask` / `DailyReflection` — 每日日程、任务、复盘

## 已知限制 / 后续可做

- PDF 解析目前走文本提取（`pdf-parse`）+ Claude 结构化抽取，遇到复杂多栏排版可能需要升级为"页面截图 + 视觉模型识别"的方案。
- 提醒推送（上课前提醒等）未实现，v2 可考虑短信/邮件，或更硬核的电话提醒（Twilio）。
- 完成度反馈目前是手动打卡，暂不做自动行为推断。
