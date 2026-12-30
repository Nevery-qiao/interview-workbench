# 开发与验收

先看[产品需求](prd.md)和[从零开始的用户流程](journey.md)。检查某一步时要能说清用户说了什么、助手读取了什么、哪些内容改变了，以及重开后还能不能继续。

## 工作台怎样接收内容

两份技能在 .agents/skills/ 中。面试备战处理范围和试讲，项目整理处理正式写入。它们指向同一本机命令。给普通用户看的 [图文导览](tour.md) 与给作者的 [组件规范](../.agents/skills/notes-project-review/references/architecture.md)、[命令手册](../.agents/skills/notes-project-review/references/records.md) 分开维护。

| 文件 | 职责 |
| --- | --- |
| desktop/app.js、app.css、reader.css、template.html | 工作总表、场次、简历、引用、多层提词、改稿、检索和阅读位置 |
| desktop/host.js、host.css | 示例、连接凭据、使用说明、对话开场白、材料箱和总账 |
| desktop/workflow.js、workflow.css | 流程图的步骤、两路输入、判断与交付对象 |
| desktop/demo.json | 可执行的虚构多场次样例，演示各级原文与引用 |
| companion/library.py | 组装目录、原文、简历、附件、搜索索引和兼容数据 |
| companion/study_contract.py | 声明式接入场次，验证原卡页签、段落、追问、讨论及跳转关系 |
| companion/lint_card.py | 逐块和整卡机检，锁、挂载与问号一致性、写作规则 |
| companion/workflow.py | 总账、大纲、候选、两个审阅包、事务、手改、快照与冻结 |
| companion/platforms.py | 本机平台信号、技能目录、同名冲突检查、绑定状态 |
| companion/review.py | 为主助手列出本版待办，为独立读者分别生成只读任务 |
| notes.py、companion/server.py | 本机安装与命令、动态端口、页面和草稿接口 |
| companion/store.py、book.py | 连接、旧版格式校验和迁移支持 |
| src/ | 历史离线记录兼容，未打包进本机应用 |

正式内容按本机 SQLite 事务更新。项目、章节、专题、简历、问答各有稳定标识。新场次作为附带 prep_plan 的组使用已发布的项目。不需要为每一场改前端。浏览器暂存不改原文，批准的候选须与审核时的正式版本、草稿和审阅记录相符。独立身份和用户原话由执行者真实提供，本机程序只能检查记录一致性，无法认证提交者身份。

改稿窗口要保留用户打开该段时看到的版本。暂存其他段落不能更新这一段的版本。移除多处草稿前，先核对界面显示的清单与服务器当前清单，提交时仍由事务检查版本。两个窗口的验收见 `tests/draft_browser.py`。

总账的命令行和默认接口继续提供 Markdown。阅读页用 `GET /api/progress?view=reader` 取同一份报告的显示字段，保留原有访问检查。用户的正文里即使有标题、星号或“已收录”这样的字样，也不改变讨论状态。

候选进度展示项目、范围、检查结果和两项审阅是否完成。`review-plan` 返回本版仍需分派的任务。`handoff` 和本机 `GET /api/review-task` 只生成指定角色的任务。只有用户主动选择任务才在浏览器读取任务正文，切换或关闭后移除。开场白不含读者身份、事实补充或审阅意见。主助手按[协作步骤](../.agents/skills/notes-project-review/references/review.md)用平台的独立会话转交，收到实际意见才记录。不能把生成任务视为完成审阅。

预览不替换用户正在阅读的版本。收录后显示「查看正式原文」。旧链接失效时提供回到资料库的入口。`tests/review_browser.py` 覆盖从候选到正式原文的往返，以及剪贴板不可用、重启后继续和窄窗口下的交接。

已安装的命令行在 `review-plan` 的每项待办中附 `local_request`，用于同机、已获授权的独立子会话。它指定安装位置和单项 `handoff` 操作，使用时再核对当前版本。网页、手工转交的任务正文和读者的回信均不需要本机路径。命令是只读操作，平台权限仍由外部宿主控制。

## 安装和新会话

安装器在本机 `.notes-templates.json` 记录出厂模板的校验值。文件有个人改动时保留原文件，在 `local_edits_kept` 列出需要对照的路径。这份清单不参与命令执行，不能代替资料备份。安装包变动时还要检查必需的技能附录、旧版升级、重复安装和更换技能位置。

`agents` 在安装前也能运行。`install` 按平台写入两个带绝对命令的技能和独立的 `chat` 项目说明。`connect` 只增加已选平台，不需要停止服务。`.notes-connections.json` 是本机私有位置记录，不得提交到仓库。调用命令显式带上 `--home`，防止新对话的环境变量指向其他库。`GET /api/agents` 只在本机请求通过校验后返回，不在静态示例中发起。

测试 `tests/test_discovery.py` 验证临时目录、环境隔离、冲突保护、平台选择、读回和多平台共用，不会自动调用模型。`tests/agent_browser.py` 另测本机面板、路径复制、窄屏和未连接请求。真实模型选用技能仍需按[单独的会话验收步骤](new-session.md)核对。

仓库首页的封面源文件是 `showcase/readme-cover.html`。以 1600 × 570 和 840 × 838 视口打开，用浏览器截取 `main`，分别生成 `docs/cover.png` 和 `docs/cover-small.png`。发布前核对数字、两道追问与示例原文。更换文件后同步检查根目录 README 和完整安装包中的相对链接。

## 可复现检查

```sh
python3 scripts/build.py
python3 scripts/build.py --check
python3 scripts/check_demo.py
python3 -m unittest discover -s tests -p 'test_*.py'
node --test tests/core.test.js
python3 scripts/package.py
python3 scripts/package_practice.py
```

交互验收用 Python Playwright 和独立临时配置。下面使用 WebKit，其他可选参数包括 --channel chrome 和 --channel chromium。只使用临时资料与临时技能位置。命令行的模拟意见只用于检查程序，不能当成真人或独立审阅结论。

```sh
python3 tests/first_use.py
python3 tests/review_browser.py
python3 tests/question_search.py
python3 tests/reader_browser.py
python3 tests/draft_browser.py
python3 tests/reading_refresh.py
python3 tests/browser.py --channel webkit
python3 tests/agent_browser.py --channel webkit
python3 tests/navigation.py --channel webkit
python3 tests/practice_browser.py
```

导航验收核对两场的原文、全部资料浮层、查题、查项目、拆分追问、来源预览、阅读位置、后退、重复入口和跨区返回。测试生成截图时加 --screens 指定临时输出目录。README 动图只用虚构项目录制，步骤标题和鼠标提示为演示标注。

发布前用干净环境解压包和克隆源码各走一次。验证命令、技能实际路径、材料字节、只讨论、先看候选、网页手改、独立双审、回看原段、同项目跨场和恢复。另用真实独立 Agent 测试两份技能。审阅反馈需回原人复验。公开仓库与下载包只含通用逻辑与虚构材料，发布前核查链接、路径、图片元数据和文件清单。

旧离线读写兼容演练可单独运行 `python3 scripts/build_portable.py` 和 `python3 tests/portable_browser.py`。生成的 portable.html 供迁移测试，不是安装入口。

### 阅读与更新

- `reader_browser.py` 检查同页指南、复制失败、简历版本、长公司名单、键盘、材料入口、同场引用和浏览器后退。在 1214、901、390、320 像素宽度运行，无需登录。
- `reading_refresh.py` 保持空工作台打开，通过临时安装写入第一条经历，等页面自己的更新检查。再挂入一面和复试，核对未关闭的原题。它会等待数次正常更新周期。
- `agent_browser.py` 包括失效的本机链接、材料部分失败、移除副本的取消和确认、改稿的未存提示、候选只读与正式接收后的保护。

## 工作台示例和公开发布

首页直接使用打包给用户的阅读器、项目数据和面试入口。公开环境用示例，个人模式从本机资料库读取。首次使用测试在两个独立目录分别走先有项目、先有面试的流程，均不预先导入示例。解压后可运行 `python3 tests/first_use.py --root 解压目录` 复测安装包。

练习内容在 `showcase/rounds.json`。同一问的英文、中文、题卡和工作台原文用同一个编号。旧的中文示例分类地址直达原项目，题卡从 `practice/` 下的第一题开始。不要为了入口改版另做一套阅读功能。每个案例只使用虚构资料。

- `python3 scripts/build_pages.py <空目录>` 以明确的发布清单生成静态页面、原文示例、打印材料与站点地图。它不会访问个人安装目录。使用预览服务器时只把这个输出放到 `/interview-workbench/` 下，禁止把父目录或个人库作为站点目录。
- `python3 tests/test_pages.py` 检查每道题的语言切换、预览图、链接与发布文件边界。浏览器检查另需安装 Playwright WebKit。`python3 tests/practice_browser.py --live` 只读核对公开站点。
- 题卡源是 `showcase/poster.html`，更新题目后可在安装了 Playwright WebKit 和 qrcode 的开发环境运行 `python3 scripts/render_cards.py`。核对排版、二维码和题目后再提交。两份 A4 PDF 内嵌 Noto Sans SC 字形子集，字体采用 [SIL OFL 1.1](https://github.com/google/fonts/blob/main/ofl/notosanssc/OFL.txt)。
- 练习短片源是 `showcase/clip.html`。在上述开发环境另装带 libx264 的 FFmpeg 和中文字体，运行 `python3 scripts/render_clip.py /tmp/interview-practice.mp4`。可用 `--ffmpeg` 指定路径。逐段核对数字、断行和片尾二维码，视频单独放在版本附件里。这些工具只在制作演示材料时需要。
- 站点由独立 gh-pages 分支的根目录发布。发布时先在干净副本重新生成空目录，将输出与该分支逐文件对照，确认只有静态公开材料，再以普通提交发布。发布后检查 Pages 状态并重走访客路径。不要将个人库、原始文件、测试输出或本地凭据带入站点。
- 下载包从受控文件清单构建。全套分享图片和自测单另有独立下载，不要求用户先安装任何软件。
