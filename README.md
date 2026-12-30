<p align="center"><a href="https://nevery-qiao.github.io/interview-workbench/#start">
  <picture>
    <source media="(max-width: 600px)" srcset="docs/cover-small.png">
    <img src="docs/cover.png" width="100%" alt="面试手记 · Interview Notes。和 AI 聊项目，用自己的经历准备面试。">
  </picture>
</a></p>

<p align="center">
  <a href="https://nevery-qiao.github.io/interview-workbench/#start"><strong>在线示例</strong></a> · <a href="#让助手安装"><strong>让助手安装</strong></a> · <a href="docs/guide.md">指南</a> · <a href="README.en.md">English</a>
</p>

**面试手记（Interview Notes）** 让你把和 AI 助手聊过的项目整理成自己的经历库。收到面试邀请后，把岗位描述和投递的简历发给助手，它就能从这些经历里挑项目，陪你练追问。

两份技能（Skills）分别教助手**整理项目**和**准备面试**。装好后，用助手打开 `chat` 文件夹就能开始聊。想看收录的原文、核对数字或复习每一轮的问题，打开**本机工作台**就行。

## 一个项目，两轮面试

假设你的简历里有这么一句话。

> 我调整了书屋的预约流程，两家试点店的首次借阅率从 32% 升到了 41%。

**[一面　效果这么好，为什么还不推广？](https://nevery-qiao.github.io/interview-workbench/#faq/group/case-first/item/first-item-0/tab/root?ask=first-item-0-q-0)**

[项目原文](https://nevery-qiao.github.io/interview-workbench/#book?ref=work%2Fstage3%2Fchild%2Fw32)里记着，改版前有 500 名新注册读者，其中 160 人在 7 天内取书。改版后，600 人里有 246 人取书。两家店同期还办了开学季活动，不能把这 9 个百分点都算在改版上。

**[复试　换一家店，还能达到 41% 吗？](https://nevery-qiao.github.io/interview-workbench/#faq/group/case-second/item/second-book/tab/root?ask=proof-again)**

这次要看新店的营业时间、读者到店的距离和可借库存。两轮面试各有自己的问题，都能回到同一份项目记录。

[![工作台操作实录。展开书屋项目，查看一面追问和复试里的新店判断。](docs/tour.gif)](https://nevery-qiao.github.io/interview-workbench/#prep/first)

示例里的书屋和数据都是虚构的。[直接试用](https://nevery-qiao.github.io/interview-workbench/#start)无需注册或上传简历，刷新后示例改动会清空。

## 让助手安装

电脑需要 **Python 3.9 或更高版本**。把下面整段发给能在这台电脑上读写文件、运行命令的 AI 助手，例如 Codex。

你只要和一个助手聊。正式收录前，它会请两个独立的 AI 会话分别核对事实和表达。平台支持自动分派时，你不用自己传话。

```text
请在这台电脑上安装面试手记
https://github.com/Nevery-qiao/interview-workbench
先读 AGENTS.md 和 docs/install.md，检查现有安装。
只连接当前助手，保留我的资料和其他技能。
验证两份技能后，发我本机链接和 chat 文件夹的位置。
我同意收录后，请用两个独立会话分别核对事实和表达。
两份都通过再写入。不能自动分派时，告诉我怎么继续。
```

助手不能访问 GitHub 时，可以[下载完整安装包](https://github.com/Nevery-qiao/interview-workbench/releases/latest/download/interview-notes.zip)，解压后把文件夹交给它。已经装过的用户请先看[升级与备份](docs/install.md)。

装好后会有两个入口。

- **本机链接**用来查看项目、面试和讨论进度。第一次打开是空库。如果看见晴谷书屋，你打开的是示例。
- **`chat` 文件夹**用来继续对话。在助手里把它作为项目打开。以后新开聊天，直接讲经历或贴岗位描述就行。它能查到已保存的记录，未保存的旧聊天需要你另外提供。

## 记下第一段经历

还没收到面试邀请也可以开始。聊一件自己做过的事，或把准备好的 PDF、照片、工作文档发给助手。

> 我做过一次预约流程改版。请先帮我分清哪些决定是我做的，哪些是门店做的。整理好后，给我看一下预览。

核对预览后，告诉助手想保留哪一段。

> 分工和暂缓推广的理由都对，我同意把这两段收进工作台。审阅通过后，发我原文链接。

助手写好后，打开本机链接，在「工作总表」里就能看到项目。还在审阅的内容可以从「备战总账 → 草稿与审阅」查看。如果助手无法自动分派，你可以[自己新开两个会话，分别转交任务](docs/guide.md#只有一个助手会话怎么办)。

## 明天就要面试

**空库也可以直接准备。** 发岗位截图和简历，告诉助手还剩多少时间。练习不需要等项目收录完。

| 什么时候 | 可以直接发给助手 |
| --- | --- |
| 刚收到面试邀请 | “只有半小时，帮我从投递的简历里挑一个最值得讲的项目。” |
| 聊过试点之后 | “你当面试官，问我为什么没有推广。等我回答完再追问。” |
| 准备明天接着练 | “把这场面试聊到哪里、还有哪些问题没想清楚，记进备战总账。” |

「备战总账」保存这一场的讨论进度。以后想在其他面试里反复用的经历，告诉助手收进「工作总表」。[从空库到复试的操作实录](docs/journey.md)

## 换助手与资料保存

**换个助手还能用吗？** 已验证 Codex 新会话能读回项目和面试进度。Claude Code 已验证能发现技能。其他平台的检测和配置情况见[新会话实测](docs/new-session.md)。在普通文件夹随口聊往事时，助手有时会漏掉已有记录，建议在 `chat` 里开始。

**资料保存在哪里？** 默认保存在电脑上的 `~/.interview-notes/`。工作台不扫描聊天记录。助手能读哪些材料、是否发给远端模型，取决于你用的工具和授权。请勿在公开反馈里贴简历、工作原件或带访问凭据的本机链接。[隐私说明](SECURITY.md)

## 更多资源

- **练习**　[12 道追问](docs/practice.md) · [打印自测单](docs/project-review.pdf) · [项目复盘模板](docs/project.md) · [图文导览](docs/tour.md)
- **工作原理**　[项目整理 Skill](.agents/skills/notes-project-review/SKILL.md) · [面试备战 Skill](.agents/skills/notes-interview-prep/SKILL.md) · [产品需求](docs/prd.md)
- **参与项目**　[反馈问题](https://github.com/Nevery-qiao/interview-workbench/issues/new/choose) · [贡献指南](CONTRIBUTING.md) · [开发与验收](docs/develop.md) · [更新记录](CHANGELOG.md) · [MIT 许可](LICENSE)
