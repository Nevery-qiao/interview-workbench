# Interview Notes

**Use your usual AI assistant to organize your projects and prepare for interviews.** Install two skills and a local workbench. You can start with a conversation, a file, or a job posting. Keep one account of each project and return to it with different questions for each interview.

[Open the sample workbench](https://nevery-qiao.github.io/interview-workbench/) · [Install with your assistant](#start-with-your-own-project) · [Walk through a first project with screenshots](docs/journey.md) · [中文说明](README.md)

The reader, the skill instructions and the illustrated walkthrough are in Chinese. You can ask your assistant to work in English. The sample workbench uses fictional data. Open the local link your assistant returns to work with your own materials.

## What you get

| Component | What it does |
| --- | --- |
| [Project review skill](.agents/skills/notes-project-review/SKILL.md) | Separates your contribution from the team’s work, checks evidence and helps you keep your own wording. You can start without a job description. |
| [Interview prep skill](.agents/skills/notes-interview-prep/SKILL.md) | Goes from the role to the relevant skills, stories, likely questions and rehearsal order. In a mock interview it waits for your answer. |
| [Desktop workbench](https://nevery-qiao.github.io/interview-workbench/demo/#faq/group/case-first/item/first-item-0/tab/root?ask=first-item-0-q-0) | Keeps a single version of each project, with different follow-ups per interview. Search a number, check a source and return to your place. |

[![From one project to two interviews in the Chinese workbench](docs/tour.gif)](https://nevery-qiao.github.io/interview-workbench/demo/#book)

<a id="start-with-your-own-project"></a>

## Start with your own project

Send this prompt to a local assistant that can read files and run commands, such as Codex or Claude Code.

```text
Install Interview Notes from https://github.com/Nevery-qiao/interview-workbench
Read AGENTS.md and docs/install.md. Check for an existing installation
and preserve my notes and other skills. Install both skills, verify the
local link and send it to me. Work in English.
Ask about one project, one question at a time. Do not publish content
to my personal library until I approve it and both reviews pass.
```

Prefer manual setup? Use Python 3.9+ from the full source folder. The installer requires only the Python standard library.

```sh
git clone https://github.com/Nevery-qiao/interview-workbench.git
cd interview-workbench
python3 notes.py install --agent codex
```

For Claude Code use `--agent claude` instead. For another local assistant use `--agent manual` and give it both skill directories and the returned command. Open the returned URL on the same computer. Reopen later with `python3 ~/.interview-notes/notes.py start`. Opening `index.html` directly shows the fictional demo.

## When you get a job description

Send the posting and the résumé you submitted to your assistant. Ask it to explain the role first, then decide together which projects matter and what could be challenged. You can rehearse before you save anything. Ask the assistant to keep a progress record if you want to resume later. Once a project has been approved and reviewed, the workbench links it to each interview that draws on it.

## Find your way around the Chinese reader

The first time you open your own workspace, look for **从一段经历开始**. If you see the bookstore project instead, you are viewing the example. Ask the assistant that installed Interview Notes to reopen your local workspace.

| Label | What you can do |
| --- | --- |
| 工作总表 | Open a project. Expand a decision to check the evidence behind it. |
| 全部面试 | Choose an interview and a round. The résumé switcher sets a reference for this round only. |
| AI 开场白 | Copy a prompt for the project or question on screen. Paste it into your assistant when you are ready. |
| 材料箱 | Keep a local copy of a file. Tell your assistant which files it may read. |
| 备战总账 | Revisit decisions, unresolved questions and actual rehearsal notes for each interview. |
| 更多 → 改稿 | Save a draft with **暂存草稿**. Use **查看差异** to compare it with the original. Ask your assistant to review the changes you want to keep. |

## Before you share anything

- Keep the returned URL private. The local app stores your data in `~/.interview-notes/`, outside this repository. Back up that folder and any edited skills before upgrading.
- You decide what the assistant may read. Your assistant and model provider determine whether material leaves your computer. Remove confidential details first.
- Discussion and rehearsal can happen before saving. Formal inclusion requires approval, automated checks and two independent reviews. One reviewer checks the evidence. Another reads the draft on its own. Two separate AI sessions or human readers can do this. Without them, keep a preview.
- Online examples are fictional. For help, [open an issue](https://github.com/Nevery-qiao/interview-workbench/issues/new/choose) using sample data. For a security concern use [private reporting](SECURITY.md).

## Optional practice in English

> After we changed the reservation flow, first-time borrowing rose from 32% to 41% at two stores.

1. [If it worked so well, why didn’t you roll it out?](https://nevery-qiao.github.io/interview-workbench/en/)
2. [Would you count someone who reserved a book but never collected it?](https://nevery-qiao.github.io/interview-workbench/en/growth/measurement/)
3. [How would you separate the effect of the promotion?](https://nevery-qiao.github.io/interview-workbench/en/growth/next-test/)

<details>
<summary>Check the evidence behind the first answer</summary>

Before the change, 160 of 500 new readers collected a book within seven days. Afterward, 246 of 600 did. Both stores ran a back-to-school promotion during the second period. The nine-point gain is real in this fictional example, but the numbers cannot tell us how much the redesign contributed.

</details>

Try another case in [systems design](https://nevery-qiao.github.io/interview-workbench/en/systems/), [operations](https://nevery-qiao.github.io/interview-workbench/en/operations/) or [a student project](https://nevery-qiao.github.io/interview-workbench/en/campus/). Each link works without an account, an AI subscription or a résumé upload. Use **Copy question link** to practice with a friend.

[Printable worksheet](docs/project-review-en.pdf) · [All 12 practice questions](docs/practice.md) · [Download](https://github.com/Nevery-qiao/interview-workbench/releases/latest/download/interview-notes.zip) · [Contribute](CONTRIBUTING.md) · [Release history](CHANGELOG.md) · [MIT](LICENSE)
