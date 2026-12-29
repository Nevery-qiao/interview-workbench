# 面试手记 · Interview Notes

**简历上的一句话，能答好几轮追问？** 用你自己的 AI 助手复盘项目，把做过的决定、证据和取舍留在本机。下一场面试，换个岗位也能接着用。

**[在线练一题](https://nevery-qiao.github.io/interview-workbench/)**　·　[打开完整工作台示例](https://nevery-qiao.github.io/interview-workbench/demo/#faq/group/case-first/item/first-item-0/tab/root?ask=first-item-0-q-0)　·　[下载自测单 PDF](https://nevery-qiao.github.io/interview-workbench/project-review.pdf)　·　[发给助手安装](#用自己的经历开始)　·　[English](README.en.md)

## 如果面试官只追问这一句

> **简历**　调整预约流程，两家试点店的首次借阅率从 32% 提高到 41%。<br>
> **面试官**　效果这么好，为什么没有全面推广？

<details>
<summary><strong>先自己答一句，再展开看这段虚构经历的依据</strong></summary>

改版前有 500 名新读者，160 人在注册后 7 天内取了书。改版后有 600 人，246 人取了书。两家店还同时办了开学季活动。

**借阅率提高了 9 个百分点，但还分不清活动和改版各自带来了多少变化。** 所以我建议保留两店试点，下一轮在相同活动条件下比较两个页面版本。

接着练 [只预约没取书，算成功吗？](https://nevery-qiao.github.io/interview-workbench/growth/measurement/) · [下一轮实验怎么做？](https://nevery-qiao.github.io/interview-workbench/growth/next-test/)

</details>

下面是 17 秒的真实操作。搜 `41%` 核对人数，临时翻到「决定是否扩大试点」这节方法，再后退回刚才的追问。

[![打开面试工作台，跟着书屋案例核对数字、查方法、回原题](docs/tour.gif)](https://nevery-qiao.github.io/interview-workbench/demo/#faq/group/case-first/item/first-item-0/tab/root?ask=first-item-0-q-0)

## 换个场景练

4 段虚构经历，每段 3 轮追问，中英文都能练。手机点开就能读，无需登录或上传简历。想和朋友互相提问，点「分享这道题」复制当前题目的链接。

| 你的经历 | 面试官可能问 | 想清楚什么 |
| --- | --- | --- |
| [产品增长](https://nevery-qiao.github.io/interview-workbench/) | 结果涨了，怎么知道是你改的？ | 指标的分母和同期变化 |
| [系统设计](https://nevery-qiao.github.io/interview-workbench/systems/) | [两个人同时预约最后一本书，再查一次就够了吗？](https://nevery-qiao.github.io/interview-workbench/systems/last-copy/) | 页面规则和技术实现的边界 |
| [活动运营](https://nevery-qiao.github.io/interview-workbench/operations/) | 只剩一个名额，为什么不群发？ | 效率、公平和例外处理 |
| [校园经历](https://nevery-qiao.github.io/interview-workbench/campus/) | [只做了两门课，怎么证明有用？](https://nevery-qiao.github.io/interview-workbench/campus/no-metrics/) | 没有增长数字时，拿什么证明贡献 |

[全部 12 道题](docs/practice.md)　·　[30 秒竖屏案例](https://github.com/Nevery-qiao/interview-workbench/releases/latest/download/interview-practice.mp4)　·　[下载中英文练习包](https://github.com/Nevery-qiao/interview-workbench/releases/latest/download/interview-practice.zip)　·　[可编辑的复盘模板](docs/project.md)　·　[图文导览](docs/tour.md)

## 用自己的经历开始

**有一段经历就能开始，不用先建面试。** 把下面这段话发给能在本机读写文件和执行命令的 AI 助手（例如 Codex、Claude Code）。安装需要 Python 3.9 及以上版本。助手负责检查环境，安装器只使用 Python 标准库。

```text
请帮我在这台电脑上安装面试手记。
https://github.com/Nevery-qiao/interview-workbench

先读 AGENTS.md 和 docs/install.md，检查 Python 版本和已有安装。
保留我的资料和其他技能，安装面试手记的两份技能。
确认工作台能打开后，把本机链接发给我。
接着和我聊一段经历，一次只问一题。等我确认收录范围、通过审阅后再写入。
```

用助手返回的**本机链接**查看自己的工作台。第一次打开是空库。在线示例和 [完整下载包](https://github.com/Nevery-qiao/interview-workbench/releases/latest/download/interview-notes.zip) 中直接双击打开的 `index.html` 都是虚构书屋，刷新会清空示例改稿。

没有能安装软件的助手？可以用 [一页纸自测](https://nevery-qiao.github.io/interview-workbench/project-review.pdf) 或复制[纯对话练习](docs/project.md#chat)，先把一个项目讲清楚。

## 两份技能和工作台怎么配合

**在你原本的 AI 助手里聊，在工作台里读、查和改。** 两份技能（Skills）给助手一套可复用的工作方法。对话、图片、简历 PDF、招聘截图和文档都可以作为起点。助手只能读取你指定且它有权限处理的内容。

| 你可以这样说 | 助手会怎样做 |
| --- | --- |
| “整理刚才那段实习，先分清我做了什么、同事做了什么。” | [经历整理](.agents/skills/notes-project-review/SKILL.md) 帮你还原目标、分工、关键决定和结果。确认收录后，保留一份可反复查阅的项目原文 |
| “这是岗位描述和投递简历，先判断岗位看重什么。” | [面试备战](.agents/skills/notes-interview-prep/SKILL.md) 逐步讨论岗位、能力、项目、问法和优先级，把本场进度记在「备战总账」 |
| “现在模拟面试。一次问一题，等我回答。” | 根据你的真实回答继续追问。面后可以对照原文，找出没讲清的决定或依据 |

一面问为什么暂缓推广，复试问新门店能否沿用试点结果。两场分别准备，共用项目原文。临时查其他经历和通用方法，从「全部资料」进入，仍然留在本场。

![面试左栏保留本场重点，全部资料里可直接打开方法小节](docs/materials.png)

## 确认和隐私

- **什么时候保存？** 只讨论时不会自动收录。网页改稿先暂存。正式写入要经过本人授权、规则检查和两份独立审阅，一位核对事实，另一位只看成稿能否读懂。可由两个独立 AI 会话或真人完成。暂缺审阅时可以先预览草稿。
- **资料放在哪里？** 默认在本机 `~/.interview-notes/`，与源码分开。网页不会自动扫描历史对话、唤起助手或调用系统文字识别。助手是否把材料发送给远端模型，取决于你的工具和设置。先去掉不便分享的内容。
- **如何反馈？** [提问题或建议](https://github.com/Nevery-qiao/interview-workbench/issues/new/choose) 请用虚构数据，别公开简历、工作材料或带访问凭据的本机链接。涉及隐私或安全问题请看[私下报告方式](SECURITY.md)。

[新手指南](docs/guide.md)　·　[安装、升级与备份](docs/install.md)　·　[参与贡献](CONTRIBUTING.md)　·　[开发与验收](docs/develop.md)　·　[更新记录](CHANGELOG.md)　·　[MIT](LICENSE)
