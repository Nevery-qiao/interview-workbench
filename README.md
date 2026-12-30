# <img src="showcase/mark.svg" width="32" height="32" alt=""> 面试手记

**和 AI 助手聊做过的项目，收到面试邀请后，用自己的经历练追问。**

面试手记包含两份给 AI 助手用的技能（Skills）和一个本机工作台。你在助手里聊经历、发简历、练追问，在工作台里看整理好的项目和每轮面试的复习重点。

[先看示例，免安装](https://nevery-qiao.github.io/interview-workbench/#start) · [按场景找用法](#按场景找用法) · [English](README.en.md)

## 从零开始

<a id="让助手安装"></a>
### 1. 把这段话发给 AI 助手

打开能在电脑上读写文件、运行命令的助手，例如 [Codex](https://openai.com/codex/)。把下面整段发给它。电脑需要 Python 3.9 或更高版本，助手会先检查。

```text
请按仓库里的安装说明，在这台电脑上安装面试手记。
https://github.com/Nevery-qiao/interview-workbench
只连接当前助手。装过就用原来的，保留已有资料和技能。
装好后，请发我工作台链接和 chat 文件夹的位置。
```

装好后，助手会给你两个入口。

- 点开**工作台链接**。第一次会看到[「从一段经历开始」](docs/empty.png)，以后在这里看自己的记录。看到「晴谷书屋」说明你打开的是公开示例。
- 在助手里打开 **`chat` 文件夹**，把它作为常用项目。现在就可以在里面新建对话，以后也从这里接着聊。

### 2. 选一句开始聊

**已经收到面试邀请**，把岗位截图和简历 PDF 发给助手。工作台还是空的也能直接练。

> 我明天一面，只有半小时。帮我从简历里挑一个最值得讲的项目，告诉我为什么选它。然后你当面试官，先问我一道题，等我回答。

**还没有面试**，也没有整理好的材料，可以让助手从第一个问题问起。

> 我想整理一段自己做过的项目经历。请一次问我一个问题，帮我讲清楚当时遇到了什么问题、我做了哪些决定、结果怎么样。最后给我看整理稿。

### 3. 告诉助手想留下什么

**明天接着练这场面试**，可以直接保存进度。

> 今天先练到这里。把选好的项目和还没答好的问题记到这场面试的备战总账里。

下次在 `chat` 里新开对话，说“继续准备上次那场一面”，助手就能查到[已保存的进度](docs/ledger.png)。

**以后面试还想用这段经历**，先核对整理稿，再告诉助手。

> 这段分工和结果我确认了。请安排两个独立会话分别核对事实和表达，通过后收进工作台，把原文链接发给我。

收录后，在[工作总表](docs/journey/project.png)看项目。审核中的稿子可以在[备战总账 → 草稿与审阅](docs/review.png)查看。助手不能自动分派时，可以[自己开两个会话分别转交任务](docs/guide.md#只有一个助手会话怎么办)。讨论、试讲和保存进度都不用等审阅。

## 按场景找用法

<table>
  <thead>
    <tr><th width="27%" align="left">我现在的情况</th><th align="left">怎么用，能得到什么</th></tr>
  </thead>
  <tbody>
    <tr>
      <td><a href="docs/guide.md#先整理一段经历">只有零散材料</a></td>
      <td>把相关聊天片段、文档或照片发给助手。它会按项目整理草稿，再问你缺少的细节。</td>
    </tr>
    <tr>
      <td><a href="docs/journey.md#平时记一件事">说不清个人贡献</a></td>
      <td>讲一件和同事一起做的事。助手会分清各自的工作，帮你挑一个体现个人判断的例子。</td>
    </tr>
    <tr>
      <td><a href="docs/guide.md#有面试了">不知该讲哪个项目</a></td>
      <td>发岗位描述（JD）、投递的简历和剩余时间。助手会和你选主讲项目，列出可能的追问，排好复习顺序。</td>
    </tr>
    <tr>
      <td><a href="docs/guide.md#接着上次的问题练">担心被追问</a></td>
      <td>让助手一次只问一题，等你答完再追问。你能发现哪一步没解释清楚，还缺哪个例子。</td>
    </tr>
    <tr>
      <td><a href="docs/guide.md#临场查证与面后复盘">临场核对数字</a></td>
      <td>在工作台按 <kbd>/</kbd>，搜数字或原问题。点开结果就能查到当时的计算方法和适用条件。</td>
    </tr>
    <tr>
      <td><a href="docs/journey.md#复试继续用同一个项目">一面后准备复试</a></td>
      <td>把一面原题和回答发给助手，单独整理复试重点。收录后，在「全部面试」里分别看两轮。</td>
    </tr>
    <tr>
      <td><a href="docs/guide.md#改好一句话怎样保留">想改已存的内容</a></td>
      <td>在工作台改字，点「暂存草稿」再查看差异。对照新旧两版，告诉助手要保留哪一句。</td>
    </tr>
  </tbody>
</table>

## 看看实际效果

下面是虚构的书屋案例。预约流程改版后，首次借阅率从 32% 升到 41%。同一个项目，两轮面试要回答的问题不同。

- [一面问“效果这么好，为什么还不推广？”](https://nevery-qiao.github.io/interview-workbench/#faq/group/case-first/item/first-item-0/tab/root?ask=first-item-0-q-0)　[项目原文](https://nevery-qiao.github.io/interview-workbench/#book?ref=work%2Fstage3%2Fchild%2Fw32)记着门店同期还办了开学季活动，不能把增长都算在改版上。
- [复试问“换一家店，结果还能一样吗？”](https://nevery-qiao.github.io/interview-workbench/#faq/group/case-second/item/second-book/tab/root?ask=proof-again)　这次要看新店的营业时间、到店距离和可借库存。

[![工作台操作实录。查看项目原文，核对一面的数字，再打开复试的追问。](docs/tour.gif)](https://nevery-qiao.github.io/interview-workbench/#prep/first)

[从空库到复试的图文演练](docs/journey.md) · [先练一道题](https://nevery-qiao.github.io/interview-workbench/practice/growth/)

## 常见问题

<details>
<summary>助手打不开 GitHub，或我已经装过了怎么办？</summary>

[下载完整安装包](https://github.com/Nevery-qiao/interview-workbench/releases/latest/download/interview-notes.zip)，解压后把文件夹交给助手。已经装过就让它打开原来的资料库。升级前先[备份资料和技能](docs/install.md)。

</details>

<details>
<summary>换个对话还能找到之前的项目吗？支持哪些助手？</summary>

在本机工作台点「AI 开场白 → 查看本机助手」，可以找回 `chat` 文件夹。在普通目录里，助手有时会把讲经历当作闲聊。工作台保存的是你委托助手记下的内容，未保存的聊天需要另外提供。

Codex 已实测能在新会话里读回项目。Claude Code 已验证能发现技能。[其他平台的支持情况](docs/new-session.md)

</details>

<details>
<summary>简历和面试资料存在哪里？</summary>

默认保存在电脑的 `~/.interview-notes/`。能否读取图片和 PDF、是否把内容发给远端模型，取决于助手和你的授权。请勿在公开反馈里上传简历、工作原件或含访问凭据的本机链接。[隐私说明](SECURITY.md)

</details>

---

[使用指南](docs/guide.md) · [项目整理 Skill](.agents/skills/notes-project-review/SKILL.md) · [面试备战 Skill](.agents/skills/notes-interview-prep/SKILL.md) · [产品需求](docs/prd.md) · [开发与验收](docs/develop.md) · [反馈问题](https://github.com/Nevery-qiao/interview-workbench/issues/new/choose) · [参与贡献](CONTRIBUTING.md) · [MIT](LICENSE)
