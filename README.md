# 面试手记 · Interview Notes

**和 AI 助手聊项目，用工作台准备面试。** 你可以从今天做过的一件事开始，也可以直接发一份简历和一张招聘截图。下次换岗位，助手能接着用你已经整理好的经历。

[打开工作台示例](https://nevery-qiao.github.io/interview-workbench/)　·　[从空库到复试的实拍记录](docs/journey.md)　·　[使用指南](docs/guide.md)　·　[English](README.en.md)

第一次来，点上方的「打开工作台示例」。左侧「使用指南」用同一个书屋项目演示五步操作。打开原文或追问后，浏览器后退就能接着读。你也可以点左下角的「使用指南」回到这份说明。

## 我需要装什么？

面试手记包含两份给 AI 助手用的技能（Skills）和一个在你电脑上打开的工作台。

| 你想做的事 | 在哪里做 |
| --- | --- |
| 把刚聊过的工作整理成一段经历 | 留在常用的 AI 助手里。「项目整理」帮你理清分工、做过的决定、依据和结果 |
| 针对一个岗位准备面试 | 把岗位和简历发给同一个助手。「面试备战」带你选项目、准备追问、试讲 |
| 检查助手写了什么，临时找一个数字 | 打开助手给的本机工作台。工作总表里查项目，常见问题里查通用方法，每场面试保留自己的重点和追问 |

## 让助手安装

把下面这段发给能在你电脑上读写文件、运行命令的 AI 助手，例如 Codex 或 Claude Code。需要 Python 3.9 或更高版本。手机上的普通聊天助手如果不能操作你的电脑，可以先聊项目，暂时无法写入本机工作台。

```text
请在这台电脑上安装面试手记
https://github.com/Nevery-qiao/interview-workbench
先读 AGENTS.md 和 docs/install.md。检查已有安装，保留我的资料和其他技能。
验证两份技能和工作台后，把本机链接发给我。
等我明确同意收录并通过审阅后再写入。
```

**第一次安装后，直接在原对话里继续。** 助手发来的本机链接会打开你自己的工作台。新资料库是空的。在线示例和双击下载包里的 `index.html` 都只展示书屋案例。

- **手上只有一件事**　“整理我们刚聊的实习项目，先分清我和同事各做了什么。”也可以指定助手能读到的一段旧对话，或直接发文档、PDF 和照片。
- **已经有面试**　“这张截图是岗位要求，PDF 是我投递的简历。下周一面，先跟我判断这个岗位最关心什么。”助手先读材料，能看出的岗位名称无需再填。
- **想看整理结果**　“这段分工和取舍可以收进工作台，结果先留空。写好后带我看原文。”助手按指定范围检查和安排审阅，通过后写入，发回对应段落。

如果想手动下载，请用[完整安装包](https://github.com/Nevery-qiao/interview-workbench/releases/latest/download/interview-notes.zip)。[安装、更新与备份说明](docs/install.md)里有具体命令。

## 同一个项目，两轮面试怎么用？

假设你改了书屋的预约流程，两家店的首次借阅率从 32% 升到 41%。助手问你同期还发生了什么。你补充说，门店也在做开学季活动，所以你建议暂缓推广。

1. 在[工作总表的项目原文](https://nevery-qiao.github.io/interview-workbench/#book?ref=work%2Fstage3%2Fchild%2Fw32)里，展开可以看到取书人数和当时的判断。
2. [一面问为什么没有推广](https://nevery-qiao.github.io/interview-workbench/#faq/group/case-first/item/first-item-0/tab/root?ask=first-item-0-q-0)，你可以直接查两批读者的活动条件。
3. [复试问新门店能否沿用结果](https://nevery-qiao.github.io/interview-workbench/#faq/group/case-second/item/second-book/tab/root?ask=proof-again)，还是这份项目，复试有自己的问法。

下图是工作台实录。搜 `41%` 核对人数，从「全部资料」打开通用方法，再回到刚才的问题。

[![在当前面试中查数字、看方法、回到原题](docs/tour.gif)](https://nevery-qiao.github.io/interview-workbench/#faq/group/case-first/item/first-item-0/tab/root?ask=first-item-0-q-0)

## 什么时候会保存？

**只讨论时，正式内容不变。** 需要保存讨论进度时，可以让助手记在「备战总账」。收录进正式工作台需要本人授权、程序检查和两份独立审阅，一位核对事实，另一位只读成稿。可以由两个独立 AI 会话或真人完成。暂缺审阅时可以看候选，继续讨论和试讲。在网页上改字后，点「暂存」，回到对话告诉助手“请把我刚改的这句话收进正式稿”。核对通过后按你的原字保留。

**资料默认存在电脑上的 `~/.interview-notes/`。** 网页不扫描历史对话，不调用系统文字识别，也不会自动唤起助手。材料由你指定的助手读取。它能否读图、读文件，是否发送到远端模型，取决于工具和设置。请先去掉不宜分享的内容。

## 更多资料

- [图文导览](docs/tour.md) · [12 道补充练习](docs/practice.md) · [打印自测单](docs/project-review.pdf) · [可编辑模板](docs/project.md) · [双语题卡包](https://github.com/Nevery-qiao/interview-workbench/releases/latest/download/interview-practice.zip)
- [产品需求文档](docs/prd.md) · [项目整理 Skill](.agents/skills/notes-project-review/SKILL.md) · [面试备战 Skill](.agents/skills/notes-interview-prep/SKILL.md) · [开发与验收](docs/develop.md)
- [参与贡献](CONTRIBUTING.md) · [反馈问题](https://github.com/Nevery-qiao/interview-workbench/issues/new/choose) · [隐私与安全](SECURITY.md) · [更新记录](CHANGELOG.md) · [MIT](LICENSE)

反馈问题请使用编造的例子，不要公开简历、工作材料或带访问凭据的本机链接。
