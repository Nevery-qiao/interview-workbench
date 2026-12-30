# 版本记录 · Release notes

## [v0.8.1](https://github.com/Nevery-qiao/interview-workbench/releases/tag/v0.8.1) · 2026-12-30

- 仓库首页用同一个书屋项目演示两轮面试的追问，补上第一次看预览、正式收录和继续讨论的示例。
- 重装时保留本机改过的技能模板和写作规则，返回需要对照的文件。更换技能位置时更新对话文件夹里的原路径，保留个人补充。
- 安装前检查技能文件是否齐全。程序未变时重复安装可继续使用原链接。新服务从已安装的目录启动，不依赖下载文件夹。

## [v0.8.0](https://github.com/Nevery-qiao/interview-workbench/releases/tag/v0.8.0) · 2026-12-30

- 新对话可以直接聊已有项目或发岗位描述。安装器返回独立的 `chat` 文件夹，常用助手打开它后有明确的接续规则。其他文件夹仍由平台选择是否调用。
- 「AI 开场白 → 查看本机助手」显示本机检测结果和对话文件夹。`agents` 只读检测，`connect` 给已有资料库增加助手，不重启服务。
- 两份技能固定指向安装时的资料库，避免切换目录或环境变量时误连。增加[平台差异与新会话实测](docs/new-session.md)。

## [v0.7.2](https://github.com/Nevery-qiao/interview-workbench/releases/tag/v0.7.2) · 2026-12-30

- 同机且有权限的两个独立子会话可以各自读取本轮任务。主助手无需转抄长稿，用户不用中转材料。其他读者仍可用[手动转交](docs/guide.md#只有一个助手会话怎么办)。
- 审阅者一次给几条意见时，程序按原顺序保存每一条。缺少意见或版本不一致会说明要补什么，不会记录通过。
- 原题、正文或关键词中写明的“八个百分点”，现在也能用“8 个百分点”找到。查询“8%”不会把“18%”当成同一个数字。

## [v0.7.1](https://github.com/Nevery-qiao/interview-workbench/releases/tag/v0.7.1) · 2026-12-30

- 新用户试用时，助手把分工写成几句原话，直到检查才遇到程序报错。现在项目和页签都支持逐条写职责，保留原句，默认标作「职责」。[本机操作示例](.agents/skills/notes-project-review/references/records.md)补全了分工写法。
- 候选里的分工、正文、表格和词条格式有误时，直接指出需要改的字段。返修材料有误不会替换上一版，也不会改动正式项目。双审和本人授权规则保持不变。
- 搜索保留“怎么办”前的条件，识别“模糊”和“看不清”等近义表达。优先展示题目中连在一起的关键词。窄窗口也可以从本场追问直达原文。总账中的项目编号改为显示对应的项目名，原始记录不变。

## [v0.7.0](https://github.com/Nevery-qiao/interview-workbench/releases/tag/v0.7.0) · 2026-12-30

- 一个主助手可以安排两个独立子会话，完成分派、收回意见和返修。安装说明区分自动分派和手动新建会话。两份审阅与用户授权仍然缺一不可。[看一次实际演练](docs/journey.md#trial)
- 从「备战总账」按公司、项目和段落找到候选，直接打开预览。需要自己转交时，按角色复制任务，只补还缺的那一份。第一份项目收录前，首页也能找回进度。
- 两份技能在准备场次时核对本轮邀约。新增只读命令 `review-plan` 与 `handoff`，原命令继续可用。修正从追问跳到原段时章节标题被导航挡住的问题。

## [v0.6.4](https://github.com/Nevery-qiao/interview-workbench/releases/tag/v0.6.4) · 2026-12-29

- 只有一个助手会话时，可以从[这份说明](docs/guide.md#只有一个助手会话怎么办)了解两位审阅者分别需要看什么、怎样交回意见。安装包里的 `START.txt` 和工作台的使用指南也补上了这一步。
- 「备战总账 → 草稿与审阅」显示每份候选还差哪一步。展开「查看给助手的开场白」，复制给原来的助手即可接着处理。复制不会发送材料、替用户批准收录或修改正式记录。
- 在线练习的回归测试先等目标页面加载完成，再检查是否打开了对应的原文段落。

## [v0.6.3](https://github.com/Nevery-qiao/interview-workbench/releases/tag/v0.6.3) · 2026-12-29

- [使用指南](https://nevery-qiao.github.io/interview-workbench/#start)用同一段经历演示安装、收录和两轮面试。已收到邀请可以跳到选项目。安装后打开示例，能看到怎样回到自己的资料库。
- 在本机工作台点「AI 开场白」，能按正在看的场次、问题、项目或简历继续聊。备战总账优先展开本轮，分开显示讨论结论、原话、仍有疑问的地方和试讲反馈。
- [简历示例](https://nevery-qiao.github.io/interview-workbench/#resume/research)显示版本名和项目入口。切换窗口宽度时保留在读的问题与改稿。窄屏可按当前简历的小节定位，打开项目仍在当前轮次。修复了新资料库从空简历页回不到「工作总表」的问题。
- 搜索支持从本场题目或项目开始，找不到时可以清空或重新查底稿。表格区分合计行，流程图按步骤核对。材料箱能筛选待整理的文件，图片预览失败时仍可下载副本。
- 修复两个窗口交叉改稿时可能覆盖未读修改的问题。暂存冲突时保留输入并显示另一份草稿。移除草稿前核对版本，原文、审阅和收录规则不变。见[双窗口复现测试](https://github.com/Nevery-qiao/interview-workbench/blob/v0.6.3/tests/draft_browser.py)。
- [中英文练习](docs/practice.md)列出每问的重点。展开思路后可以直接练下一题，也可以复制适合这道题的开场白，换成自己的经历。

升级前请按[升级与恢复](docs/install.md)备份自己的资料和已有技能。更新示例或下载新包不会替换电脑上的安装。

## [v0.6.2](https://github.com/Nevery-qiao/interview-workbench/releases/tag/v0.6.2) · 2026-12-29

- [使用指南](https://nevery-qiao.github.io/interview-workbench/#start)用同一个书屋项目演示安装、收录、按岗位选项目、一面和复试、面后复盘。左栏的五个步骤在同页定位。
- 简历可以直接切换版本。版本多或标题过长时展开列表，切换只改变本场参考。修复手机打开指定版本时误显示默认简历的问题。
- 项目、通用方法、场次、搜索、材料箱、总账和草稿都调整了排版和提示。候选和正式稿的区别更明确。保留审核、手改保护和原文引用规则。
- 第一条项目收录后，打开的空工作台会更新。另一个场次的内容变化时，保留当前阅读的追问。修复公司很多时名称挤成竖排，以及搜索摘要中表格数字粘在一起的问题。
- 更新[图文导览](docs/tour.md)、操作动图与双语补充练习。新增[阅读操作测试](https://github.com/Nevery-qiao/interview-workbench/blob/v0.6.2/tests/reader_browser.py)和[自动刷新测试](https://github.com/Nevery-qiao/interview-workbench/blob/v0.6.2/tests/reading_refresh.py)。

## [v0.6.1](https://github.com/Nevery-qiao/interview-workbench/releases/tag/v0.6.1) · 2026-12-29

- [首页](https://nevery-qiao.github.io/interview-workbench/)直接打开示例工作台。从同一段项目对话查看工作总表、一面和复试。双语练习保留在[补充材料](docs/practice.md)。
- 补齐[产品需求](docs/prd.md)、[从空库到复试的实际操作](docs/journey.md)和两种起点的回归测试。没有项目时可以先讨论岗位。
- 修复面试引用原段时审阅者看不到正文的问题。在同一页查看引用时，可以保留刚才展开的追问。

## [v0.6.0](https://github.com/Nevery-qiao/interview-workbench/releases/tag/v0.6.0) · 2026-12-29

- 新增[在线面试练习](docs/practice.md)。产品增长、系统设计、活动运营和校园经历各三轮追问。每道题有中英文页面、独立链接、二维码和对应的工作台依据。
- 新增一页纸项目自测单、可编辑模板、英文 README 和问题反馈模板。可以先练，再决定要不要安装。
- 线上示例与本机个人库继续分开，手机试读明确标注虚构内容。原工作台、技能和本机数据库沿用原来的工作方式。

Try [12 follow-ups in English](https://nevery-qiao.github.io/interview-workbench/en/), share a single question or print the worksheet. The local workbench and its skill guides remain in Chinese.

## [v0.5.0](https://github.com/Nevery-qiao/interview-workbench/releases/tag/v0.5.0) · 2026-12-29

- 加入「全部资料」，在一场面试中查原项目、问答和方法小节。
- 统一目录、搜索、追问和返回方式。每场面试分别保留临时搜索位置，支持本场原文直达。

## [v0.4.0](https://github.com/Nevery-qiao/interview-workbench/releases/tag/v0.4.0) · 2026-12-27

- 项目原文、方法、简历、场次、按块确认、两份独立审阅、网页暂存与冻结整合到同一工作台。
- 旧版直接写入切换为候选流程。升级前请[备份完整个人目录](docs/install.md)，一并更新技能。

[查看全部版本](https://github.com/Nevery-qiao/interview-workbench/releases)
