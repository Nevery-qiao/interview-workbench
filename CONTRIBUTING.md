# 参与面试手记 · Contributing

## 可以从一道题开始

[试一道题](https://nevery-qiao.github.io/interview-workbench/)，然后告诉我们你在哪一步停下了。你也可以[提一道自己设计的追问](https://github.com/Nevery-qiao/interview-workbench/issues/new?template=03-case.yml)。

一个有用的例子包含三件事。

- 简历上可以写下的一句**原创虚构经历**。
- 一句面试官会自然接着问的问题。
- 这道题需要的证据，以及现有信息还不能证明什么。

别把自己的真实简历、面试实录、公司资料或本机链接发到公开仓库。遇到安全问题，请按 [SECURITY.md](SECURITY.md) 私下报告。

## 提交代码或文档

1. 先用书屋示例确认需要改善的具体步骤。尽量一次解决一个问题。
2. 改阅读器从 `desktop/` 开始，改两份技能从 `.agents/skills/` 开始。线上练习由 `showcase/rounds.json` 和 `scripts/build_pages.py` 生成。技能、示例和界面都要从同一个项目原文引用依据。
3. [按开发说明验收](docs/develop.md)。新装和升级测试必须同时使用隔离的资料目录和技能目录。不要把本人的材料、工作台、浏览器数据或访问凭据带进提交。
4. 在 PR 里写出虚构例子、变更前后行为和验证结果。视觉改动附仅含示例的截图。更新问题时检查中英文含义和对应的证据入口。

## In English

[Try a question](https://nevery-qiao.github.io/interview-workbench/en/) or [suggest an original fictional example](https://github.com/Nevery-qiao/interview-workbench/issues/new?template=03-case.yml). A strong submission includes one résumé bullet, a natural follow-up and a clear distinction between the evidence and the claim.

For code changes, follow the checks in [the development guide](docs/develop.md). Use separate temporary homes for both the notebook and skills. Describe the user problem, what you changed and how you tested it. Never submit real résumés, interview transcripts, local links or private data.
