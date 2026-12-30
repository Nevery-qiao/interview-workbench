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
先检测本机助手和已有安装，只连接当前助手，保留我的资料和其他技能。
验证两份技能和工作台，发我本机链接和新对话要打开的文件夹。
告诉我你能否开独立子会话。我同意收录后，请分别安排两个独立会话核对事实和表达。都通过后再写入。
```

**你可以一直和同一个助手聊。** 如果它能开独立子会话，就由它找两位读者审稿、收回意见、改好后再交回去检查。同一个平台、同一个账号就够了。如果只有你能新开聊天，可以[分两次转交](docs/guide.md#只有一个助手会话怎么办)。

第一次打开助手发来的本机链接，会看到「从一段经历开始」。如果看到的是晴谷书屋，你还在示例里。

## 新开一个对话，还能接着聊吗？

**可以。建议把安装时返回的 `chat` 文件夹作为一个常用项目打开。** 在里面开新对话，直接说你做过的事，或发一份岗位描述，不用记技能名。工作台网页关着也能查到已经保存的内容。

| 新对话里可以直接说 | 助手会怎么做 |
| --- | --- |
| “我之前做过寄存柜报修，顾客就说门打不开。我当时把客服的问题改成了两句。” | 先找同一项目。如果记录里已有那两句，就接着讨论为什么这样问 |
| 直接发一份售后产品经理 JD | 先看岗位职责和现有目录。你想选项目时，再回到相关经历的原文 |
| “明天继续准备上次那场一面，之前留了哪两个问题？” | 看对应面试和讨论进度，接着上次的问题练 |

在其他文件夹里，平台也可能自动调用技能。只讲一段往事时，助手有时会按普通聊天处理。找不到 `chat` 文件夹时，在本机工作台点「AI 开场白 → 查看本机助手」。换平台也能连接同一份资料库。[新会话实测和平台支持](docs/new-session.md)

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

平时可以只讨论和试讲。想下次接着聊，请助手把进度记在「备战总账」。要把某段经历收进「工作总表」，告诉它要保留哪一段。助手会检查结构和引用，再请两位读者分别审阅。

- **一位核对事实。** 门店也在做活动，稿子有没有把借阅率的上升全算成改版的功劳？
- **一位只看成稿。** 点开正文后，读者能不能说清为什么暂缓推广？

没看到正式项目时，打开「备战总账 → 草稿与审阅」。按公司和项目找到那一段，点「查看候选稿」。如果暂时没法安排两位独立读者，仍然可以保留候选、记进度和练面试。[看一个助手实际怎样完成审阅](docs/journey.md#trial)

在工作台手动改字，点「暂存草稿」后可以对照原文。需要收录时再告诉助手。具体步骤见[怎样改稿和继续上次的讨论](docs/guide.md#改好一句话怎样保留)。

**资料默认存在电脑上的 `~/.interview-notes/`。** 网页不扫描历史对话，不调用系统文字识别，也不会自动唤起助手。材料由你指定的助手读取。它能否读图、读文件，是否发送到远端模型，取决于工具和设置。请先去掉不宜分享的内容。

## 更多资料

- [图文导览](docs/tour.md) · [30 秒追问练习](https://github.com/Nevery-qiao/interview-workbench/releases/latest/download/interview-practice.mp4) · [12 道补充练习](docs/practice.md) · [打印自测单](docs/project-review.pdf) · [可编辑模板](docs/project.md) · [双语题卡包](https://github.com/Nevery-qiao/interview-workbench/releases/latest/download/interview-practice.zip)
- [产品需求文档](docs/prd.md) · [项目整理 Skill](.agents/skills/notes-project-review/SKILL.md) · [面试备战 Skill](.agents/skills/notes-interview-prep/SKILL.md) · [开发与验收](docs/develop.md)
- [参与贡献](CONTRIBUTING.md) · [反馈问题](https://github.com/Nevery-qiao/interview-workbench/issues/new/choose) · [隐私与安全](SECURITY.md) · [更新记录](CHANGELOG.md) · [MIT](LICENSE)

反馈问题请使用编造的例子，不要公开简历、工作材料或带访问凭据的本机链接。
