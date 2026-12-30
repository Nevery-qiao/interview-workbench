# <img src="showcase/mark.svg" width="32" height="32" alt=""> Interview Notes

**Tell your AI assistant about work you’ve done. When an interview comes up, use those projects to practice follow-up questions.**

Two skills help your assistant organize project stories and prepare for interviews. You chat with your assistant and use the local workbench to check facts, review each round, and pick up where you left off. The interface and skill instructions are in Chinese. You can ask your assistant to work in English.

[Try the demo](https://nevery-qiao.github.io/interview-workbench/#start) · [Choose a task](#scenarios) · [中文说明](README.md)

<a id="start-with-your-own-project"></a>

## Start from scratch

### 1. Ask your assistant to install it

Use an assistant that can read files and run commands on your computer, such as [Codex](https://openai.com/codex/). You’ll need Python 3.9 or later. Send the whole request in one message.

```text
Please follow the setup instructions to install Interview Notes.
https://github.com/Nevery-qiao/interview-workbench
Connect only this assistant. Keep my existing data and skills.
Send me the local link and the chat folder. Work in English.
```

- Open the **local link** to see [your empty workbench](docs/empty.png). The bookshop belongs to the public demo.
- Open the **`chat` folder** as a project in your assistant. Start a fresh chat there. Return to that project for future conversations.

### 2. Start with what you have

**Interview tomorrow?** Attach the job posting and the résumé you submitted. You can start with an empty workbench.

> I have 30 minutes. Pick the most relevant project from my résumé, explain why it fits, then ask me one interview question. Wait for my answer.

**No interview lined up?** Start with a conversation, even if you have no files.

> Help me reconstruct a project I worked on. Ask one question at a time about the problem, my decisions, and what changed. Show me a draft at the end.

### 3. Decide what to keep

To **continue preparing tomorrow**, ask your assistant to save your choices and unresolved questions in the interview log (备战总账). Next time, ask it to resume that interview.

To **reuse a project across interviews**, check the draft first. When it’s accurate, send a message like this.

> I approve this section. Have one independent session verify the facts and another check clarity. Once both pass, save it and send me the link.

Your project will appear in [工作总表](docs/journey/project.png). Check [备战总账 → 草稿与审阅](docs/review.png) for a pending draft. If your assistant can’t delegate, [pass the two tasks to separate chats](docs/guide.md#只有一个助手会话怎么办). You can rehearse or save progress while you wait.

<a id="scenarios"></a>

## Choose a task

| What you need | What to do and what you get |
| --- | --- |
| Gather scattered notes | Share relevant chat excerpts, documents, or photos. Get a draft for each project and questions about what’s missing. |
| Explain your contribution | Describe a team decision. The assistant helps separate your work from your teammates’ and identify a specific choice you made. |
| Choose what to review | Share the job posting, résumé, and time available. Get a shortlist, likely follow-ups, and a practice order. |
| Rehearse | Ask for one question at a time. The assistant uses your answer to decide what to ask next. |
| Check a number | Press `/` in the workbench. Search for a figure or question and open the original passage to check how it was measured. |
| Prepare for a second round | Share the first round’s questions and your answers. Keep the same project record and prepare a separate set of follow-ups. |
| Correct a detail | Save a draft in the workbench, compare it with the original, then tell your assistant which changes to keep. |

## One project, two interviews

In the fictional bookshop example, the share of new readers who picked up a book within seven days rose from 32% to 41%.

- [First round](https://nevery-qiao.github.io/interview-workbench/#faq/group/case-first/item/first-item-0/tab/root?ask=first-item-0-q-0) — Why hold off on a wider rollout? A promotion ran at the same time, so you cannot attribute the entire increase to the new form.
- [Second round](https://nevery-qiao.github.io/interview-workbench/#faq/group/case-second/item/second-book/tab/root?ask=proof-again) — Would a new store see the same result? Check its opening hours, inventory, and travel times before making a forecast.

[![The same project record used in two interviews](docs/tour.gif)](https://nevery-qiao.github.io/interview-workbench/#prep/first)

## Setup options

<details>
<summary>Install from a download, connect another assistant, or upgrade</summary>

If the assistant cannot reach GitHub, [download the full package](https://github.com/Nevery-qiao/interview-workbench/releases/latest/download/interview-notes.zip), unzip it, and give the assistant the folder. Back up existing data and skills before upgrading. [Installation and recovery](docs/install.md)

To install manually for Codex, run the following commands.

```sh
git clone https://github.com/Nevery-qiao/interview-workbench.git
cd interview-workbench
python3 notes.py agents
python3 notes.py install --agent codex
```

Use `--agent claude` for Claude Code. From a matching version of the source package, run `python3 notes.py connect --agent claude` to connect Claude Code to an existing default installation. Some assistants share skill directories.

We verified fresh-session recall in Codex and skill discovery in Claude Code. An ordinary chat outside the `chat` folder may miss a casual project story. [Platform details and tests](docs/new-session.md)

</details>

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
