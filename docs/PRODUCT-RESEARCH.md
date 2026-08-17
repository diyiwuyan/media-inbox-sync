# 跨平台媒体知识库插件：产品研究与路线

调研时间：2026-08-08（Asia/Shanghai）

## 1. 原产品拆解

原帖展示的是一个「小宇宙 → Obsidian」桌面插件，价值不只是导出文本，而是把播客消费行为变成结构化知识库：

1. 带时间戳逐字稿与原节目回跳。
2. AI 总结、核心观点、章节大纲、金句。
3. 新收听单集自动进入 Vault。
4. 同步收藏评论、收藏节目、时长、收听进度。
5. 本地 Markdown + YAML 属性，供 Obsidian Base 查询。

原帖在本次查看时约有 123 赞、179 收藏、58 评论；评论区高频意图是「求分享 / 怎么下载」，并出现移动端、导入 ima 等扩展诉求。收藏数高于点赞数，说明它更像一个明确的效率工具需求，而不是单纯内容消费。

同作者产品页给出的商业模型是：免费同步 100 集，永久版 ¥129.9；永久版增加无限任务、历史/进度/收藏和自带 Key 的 AI 总结。

来源：

- [原始小红书笔记](https://www.xiaohongshu.com/explore/6a71448b0000000033009225)
- [XiaoYuzhou2Obsidian 产品页](https://xiaoyuzhou.2obsidian.com/)

## 2. 真正应该复刻的不是功能表，而是闭环

```text
内容消费平台
  → 发现用户已经看过/听过什么
  → 获取元数据、字幕或音频
  → 统一成 MediaItem
  → AI 加工成可复用知识卡
  → 写入本地 Markdown
  → 用 Base / 双链 / 搜索再次使用
```

单平台插件容易被平台接口变化卡死。更稳的产品形态是「跨平台 Media Inbox」：平台适配器只负责发现和读取，核心数据模型、AI、模板、去重和 Obsidian 写入保持统一。

## 3. 竞品与开源样本

### 小宇宙

- [XiaoYuzhou2Obsidian](https://xiaoyuzhou.2obsidian.com/)：最接近原帖，账号同步完整，但为闭源付费产品。
- [xyz-podcast](https://github.com/leawhatever-superbubu/xyz-podcast)：单集 URL → 音频切片 → ASR → AI → Markdown，MIT；适合参考转录流水线。
- [r266-tech/xiaoyuzhou](https://github.com/r266-tech/xiaoyuzhou)：只读 CLI，可读取订阅、历史与官方逐字稿，MIT；证明账号态同步在技术上可行，但依赖未公开接口与凭证。

### B站

- [Bilibili-Obsidian-Clipper](https://github.com/haixiong1997/Bilibili-Obsidian-Clipper)：浏览器扩展，在视频页抓字幕并写入 Obsidian，MIT，当前约 500+ stars，说明 B站字幕 → Obsidian 已有明确需求。
- [bilibili-obsidian-daily-sync](https://github.com/dowhatido/bilibili-obsidian-daily-sync)：收藏夹同步、三层字幕获取与 Whisper 兜底，MIT。
- [bilibili-API-collect 文档](https://github.com/SocialSisterYi/bilibili-API-collect)：观看历史、收藏、播放器字幕等接口资料。B站没有面向此类第三方同步产品的稳定官方 SDK，应按“易变适配器”管理。

### Obsidian

- [Obsidian 官方 sample plugin](https://github.com/obsidianmd/obsidian-sample-plugin)：工程结构、构建与发布基线。本 MVP 以官方插件 API 直接写 Vault，不要求用户额外安装 Local REST API。
- [PodNotes](https://github.com/chhoumann/PodNotes)：参考播客库、节目层级、模板和播放进度的组织方式。
- [Media Extended](https://github.com/aidenlx/media-extended)：参考媒体时间戳回跳、可交互逐字稿与源媒体联动。
- [Audio Notes](https://github.com/jjmaldonis/obsidian-audio-notes)：参考“时间戳引用 + 用户笔记”及远程音频转写流程。
- [Obsidian Transcription](https://github.com/djmango/obsidian-transcription)：参考 Whisper 转写和时间戳结构。
- [Media Notes](https://github.com/jemstelos/obsidian-media-notes)：参考媒体链接、时间戳快捷键与继续播放体验。
- [Annotate Audio](https://github.com/12-VidE/annotate-audio)：参考音频位置与用户评论的关联方式。

## 4. 平台能力矩阵

| 能力 | 小宇宙 | B站 | YouTube | 通用网页 |
|---|---|---|---|---|
| 公开元数据 | 强 | 强 | 中（oEmbed） | 中（OG） |
| 公开字幕 | 不稳定 | 视频相关 | 不稳定 | 无统一标准 |
| 登录后字幕 | 可用官方逐字稿 | 部分视频需要 | 依平台限制 | 不适用 |
| 历史/收藏 | 需要账号 Token | 需要 Cookie | 需要 OAuth | 不适用 |
| 收听/观看进度 | 需要账号态 | 历史接口可读 | 需要 OAuth/历史能力 | 不适用 |
| 音频 ASR 兜底 | 公开音频通常可取 | 需要下载音轨 | 下载限制较多 | 取决于页面 |
| 接口稳定性 | 中低 | 中低 | 中 | 低 |

结论：P0 应先做“用户主动导入 + 能拿字幕就拿 + 粘贴逐字稿兜底”；账号历史与自动同步放到 P1，并把凭证与限流单独治理。

## 5. 当前 MVP

当前代码已经完成：

- 统一 `MediaItem` / `TranscriptCue` 数据模型。
- 小宇宙 `__NEXT_DATA__` 公开页面解析。
- 小宇宙官方逐字稿 Token 通道。
- B站公开视频信息与字幕读取。
- YouTube oEmbed、通用网页 OG 读取。
- OpenAI 兼容 AI 知识卡。
- 稳定来源 ID、平台/节目或创作者二层目录、重复导入增量更新。
- Obsidian Base 友好的 YAML frontmatter。
- 逐字稿手工粘贴兜底。
- Deepgram 远程音频转写兜底。
- 稳定时间片段锚点、选中原文添加批注、用户区更新保护。

独立实现原则：没有下载、解包或复制原闭源付费插件代码；只参考公开产品行为、公开页面结构、官方/开源文档与 MIT 项目所验证的技术路径。

## 6. 下一阶段优先级

### P1：从“导入器”变成“自动同步器”

1. 小宇宙内置登录与 Token 刷新；同步最近收听、收藏、订阅、进度。
2. B站账号连接；同步收藏夹、稍后再看、最近历史与进度。
3. 增量游标、指数退避、平台限流自动暂停、失败任务可重试。
4. 本地封面下载、附件去重、删除保护。
5. 自动 ASR：本地 Whisper/Qwen 或可选云服务，长音频切片与断点续跑。

### P2：多平台与移动收件箱

1. 抖音、小红书、视频号、播客 RSS 适配器。
2. 手机分享链接到云端/微信小程序收件箱，桌面 Obsidian 拉取。
3. Notion、Logseq、纯文件夹输出。
4. 模板市场：读书、课程、访谈、投资研究、创作选题等不同 AI 卡片。

### P3：产品化

1. 免费版：手动导入、每月有限 AI/ASR、2 个平台。
2. Pro：账号自动同步、无限平台、本地 ASR、定时任务。
3. Team：共享素材库、统一模板、权限与审计。

## 7. 关键风险

- 平台条款与接口变更：优先官方/公开入口；未公开 API 必须隔离在适配器，允许随时禁用。
- 凭证安全：Obsidian `data.json` 默认不加密；正式版应接入系统 Keychain 或本地代理服务。
- 版权：默认只供用户个人知识管理，不提供公开再分发；对付费/私密内容不绕过访问控制。
- ASR 成本：应优先平台字幕，其次本地 ASR，最后用户自带云端 Key。
- 自动同步限流：最小同步间隔、增量游标、失败熔断必须成为基础能力。
