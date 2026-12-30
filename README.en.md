# Interview Notes

**Turn a conversation about your work into a project record you can use in your next interview.** Interview Notes gives your AI assistant two skills and keeps your approved notes in a local workbench. Bring a résumé, a job post, or just a story about a decision you made.

[Try the demo](https://nevery-qiao.github.io/interview-workbench/) · [Install](#start-with-your-own-project) · [Walkthrough](docs/journey.md) · [中文说明](README.md)

The workbench and the skills are in Chinese. You can ask your assistant to work in English. The online demo uses fictional data. Use the local link your assistant returns to work with your own materials.

## One project, two interviews

Imagine you changed a bookshop's reservation form. The share of new readers who picked up a book within seven days rose from 32% to 41%.

- [First interview](https://nevery-qiao.github.io/interview-workbench/#faq/group/case-first/item/first-item-0/tab/root?ask=first-item-0-q-0) — Why hold off on rolling it out? A promotion ran at the same time, so you cannot attribute the entire increase to the new form.
- [Second interview](https://nevery-qiao.github.io/interview-workbench/#faq/group/case-second/item/second-book/tab/root?ask=proof-again) — Would a new store see the same result? Check its opening hours, stock and travel times before making a forecast.

Both questions refer back to [one project record](https://nevery-qiao.github.io/interview-workbench/#book?ref=work%2Fstage3%2Fchild%2Fw32).

## What you get

- The [project review skill](.agents/skills/notes-project-review/SKILL.md) helps you explain your contribution, the decisions you made and the evidence for them. You can start without a job description.
- The [interview prep skill](.agents/skills/notes-interview-prep/SKILL.md) helps you choose which projects to talk about and which questions to rehearse. In a mock interview it waits for your answer.
- The [local workbench](https://nevery-qiao.github.io/interview-workbench/demo/#faq/group/case-first/item/first-item-0/tab/root?ask=first-item-0-q-0) keeps one account of a project. Each interview can link to the same work with its own follow-up questions.

<a id="start-with-your-own-project"></a>

## Start with your own project

Send this prompt to an assistant that can read files and run commands on your computer. You need Python 3.9 or later. We verified project recall in new Codex sessions. For Claude Code we verified skill discovery only.

```text
Please install Interview Notes from
https://github.com/Nevery-qiao/interview-workbench
Read AGENTS.md and docs/install.md first.
Detect local assistants and check for an existing install.
Connect only this assistant. Preserve my notes and other skills.
Verify both skills. Send me the local link and the chat folder.
Ask about one project at a time in English.
Tell me if you can delegate to independent sessions.
When I approve a section, ask one fresh session to check
the facts and another to assess clarity. Save it only
after both reviews pass.
```

If you have used Interview Notes before, ask your assistant to reopen the existing workspace. For an upgrade, back up the full data directory and both installed skills first. See [installation and recovery](docs/install.md) in Chinese.

For a manual installation with Codex, use the commands below. The installer uses only the Python standard library.

```sh
git clone https://github.com/Nevery-qiao/interview-workbench.git
cd interview-workbench
python3 notes.py install --agent codex
```

Run `python3 notes.py agents` for a local, read-only check. The installer can select the current assistant with `--agent auto`. You can also specify `claude`, `antigravity`, `cursor` or `gemini`. Use `connect --agent claude` from the matching source package to add Claude Code to an existing installation without restarting it. Use `--agent manual` for an assistant without a known local skill directory. Some assistants read shared skill directories, even if only one platform was selected.

For a new session, open the returned `chat` folder as a project in your assistant. Tell a project story or paste a job description without naming a skill. The assistant can read your saved projects and interview progress even when the browser is closed. In another directory, automatic skill selection depends on the host and can miss a casual story. Only saved records are available across chats. [Test and platform details in Chinese](docs/new-session.md)

Open the returned URL on the same computer. Reopen later with `python3 ~/.interview-notes/notes.py start`. Opening `index.html` directly shows the fictional demo.

[![From one project to two interviews in the Chinese workbench](docs/tour.gif)](https://nevery-qiao.github.io/interview-workbench/demo/#book)

## When you get a job description

Send the posting and the résumé you submitted to your assistant. Ask it to explain the role first, then decide together which projects matter and what could be challenged. You can rehearse before you save anything. Ask the assistant to keep a progress record if you want to resume later. Once a project has been approved and reviewed, the workbench links it to each interview that draws on it.

## Find your way around the Chinese reader

The first time you open your own workspace, look for **从一段经历开始**. If you see the bookstore project instead, you are viewing the example. Ask the assistant that installed Interview Notes to reopen your local workspace.

- **工作总表** opens your projects. Expand a decision to check the evidence behind it.
- **全部面试** lists interviews by role and round. Switching résumés changes the reference for the current round only.
- **AI 开场白** gives you a prompt for the project or question on screen. Copy it to your assistant when you are ready.
- **材料箱** holds local copies of files. Tell your assistant which ones it may read.
- **备战总账** shows decisions, unresolved questions and rehearsal notes for each interview.
- **更多 → 改稿** lets you edit a paragraph. Save a draft with **暂存草稿**, then select **查看差异** to compare it with the original. Tell your assistant which changes you want to keep.

## Before you share anything

- Keep the returned URL private. The local app stores your data in `~/.interview-notes/`, outside this repository. Back up that folder and any edited skills before upgrading.
- You decide what the assistant may read. Your assistant and model provider determine whether material leaves your computer. Remove confidential details first.
- Discussion and rehearsal can happen before saving. Formal inclusion requires approval, automated checks and two independent reviews. One reviewer checks the evidence. Another reads the draft on its own. Two separate AI sessions or human readers can do this. Without them, keep a preview.
- You can stay in one chat if your assistant can delegate to two independent sessions. Both can use the same platform and model. Each starts without the writing conversation. The assistant collects feedback and sends revisions back to the same readers.
- If only you can start new chats, open **备战总账 → 草稿与审阅 → 自己新建会话审阅**. Check what you intend to share. Send **复制事实任务** to one fresh chat and **复制表达任务** to another. Bring each reply back to the original chat with its source. The workbench does not send the messages for you.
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
