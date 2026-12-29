# 面试手记 · Interview Notes

**和 AI 助手聊项目，用工作台准备面试。** 平时聊过的分工、决定和结果，助手可以帮你整理成一份项目记录。下次收到面试邀请，发去简历和招聘截图，就能接着用这些经历选项目、练追问。

[在线示例](https://nevery-qiao.github.io/interview-workbench/#start) · [让助手安装](#让助手安装) · [使用指南](docs/guide.md) · [English](README.en.md)

**想先试一下？** 打开示例，点「02 整理项目经历」看一次书屋改版，再点「04 准备一面和复试」看同一段经历在两轮面试里会被问到什么。示例使用虚构资料，无需注册或上传简历。

## 让助手安装

把下面这段发给能在你电脑上读写文件、运行命令的 AI 助手，例如 Codex 或 Claude Code。电脑需要 Python 3.9 及以上版本。

```text
请在这台电脑上安装面试手记
https://github.com/Nevery-qiao/interview-workbench
先读 AGENTS.md 和 docs/install.md。
检查已有安装，保留我的资料和其他技能。
验证两份技能和工作台后，把本机链接发给我。
只收录我同意且已通过独立审阅的内容。
```

**装好后，在原对话里接着聊。** 第一次打开助手给你的本机链接，会看到「从一段经历开始」。如果打开就看到了晴谷书屋，你还在示例里。

## 两份技能和工作台怎么配合？

技能（Skills）告诉助手怎么整理、追问和写入。你告诉它哪些内容值得保留。通过审阅后，助手写进工作台，发回原文链接。

- **项目整理**　没有面试也可以说“整理我们刚聊的实习项目，先分清我和同事各做了什么”。也可以指定助手能看到的旧对话，或直接发文档、PDF 和照片。
- **面试备战**　发岗位描述和投递的简历，告诉助手还有多少时间。它会陪你分析岗位，挑出最值得讲的经历和可能的追问。
- **本机工作台**　在「工作总表」看项目，在「全部面试」看每轮的重点。按 `/` 搜数字。想接着练，点「AI 开场白」复制当前题目的提示，发给助手。

想让助手记下一段经历，可以说“这段分工和取舍可以收进工作台，结果先留空。写好后带我看原文。”

[从空库到复试](docs/journey.md) · [下载完整安装包](https://github.com/Nevery-qiao/interview-workbench/releases/latest/download/interview-notes.zip) · [更新与备份](docs/install.md)

## 同一个项目，两轮面试怎么用？

假设你改了书屋的预约流程，两家店的首次借阅率从 32% 升到 41%。助手问你同期还发生了什么。你补充说，门店也在做开学季活动，所以你建议暂缓推广。

1. 在[工作总表的项目原文](https://nevery-qiao.github.io/interview-workbench/#book?ref=work%2Fstage3%2Fchild%2Fw32)里，展开可以看到取书人数和当时的判断。
2. [一面问为什么没有推广](https://nevery-qiao.github.io/interview-workbench/#faq/group/case-first/item/first-item-0/tab/root?ask=first-item-0-q-0)，你可以直接查两批读者的活动条件。
3. [复试问新门店能否沿用结果](https://nevery-qiao.github.io/interview-workbench/#faq/group/case-second/item/second-book/tab/root?ask=proof-again)，还是这份项目，复试有自己的问法。

这段工作台实录从使用指南开始。展开项目、进入一面核对取书人数，再回到复试，看新门店还要比较什么。

[![从工作总表的试点记录，到一面与业务复试的不同问题](docs/tour.gif)](https://nevery-qiao.github.io/interview-workbench/)

## 什么时候会保存？

**平时可以只讨论和试讲。** 想下次继续，让助手把本轮进度记在「备战总账」。想正式收录某段经历，告诉它要保留哪一段。助手检查结构和引用，再安排独立审阅。一位对照材料核实事实，另一位单看成稿能否读懂。两位审阅者可以是独立 AI 会话或你信任的人。没有审完时，先看候选稿。

**只有一个助手会话？** 打开「备战总账 → 草稿与审阅」，在候选稿下点「查看给助手的开场白」。复制给原来的助手，请它接着安排，或按[两份材料怎样分开交给审阅者](docs/guide.md#只有一个助手会话怎么办)继续。

在工作台手动改字，点「暂存草稿」后可以对照原文。需要收录时再告诉助手。具体步骤见[怎样改稿和继续上次的讨论](docs/guide.md#改好一句话怎样保留)。

**资料默认存在电脑上的 `~/.interview-notes/`。** 网页不扫描历史对话，不调用系统文字识别，也不会自动唤起助手。材料由你指定的助手读取。它能否读图、读文件，是否发送到远端模型，取决于工具和设置。请先去掉不宜分享的内容。

## 更多资料

- [图文导览](docs/tour.md) · [30 秒追问练习](https://github.com/Nevery-qiao/interview-workbench/releases/latest/download/interview-practice.mp4) · [12 道补充练习](docs/practice.md) · [打印自测单](docs/project-review.pdf) · [可编辑模板](docs/project.md) · [双语题卡包](https://github.com/Nevery-qiao/interview-workbench/releases/latest/download/interview-practice.zip)
- [产品需求文档](docs/prd.md) · [项目整理 Skill](.agents/skills/notes-project-review/SKILL.md) · [面试备战 Skill](.agents/skills/notes-interview-prep/SKILL.md) · [开发与验收](docs/develop.md)
- [参与贡献](CONTRIBUTING.md) · [反馈问题](https://github.com/Nevery-qiao/interview-workbench/issues/new/choose) · [隐私与安全](SECURITY.md) · [更新记录](CHANGELOG.md) · [MIT](LICENSE)

反馈问题请使用编造的例子，不要公开简历、工作材料或带访问凭据的本机链接。
