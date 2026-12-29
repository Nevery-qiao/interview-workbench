# 开发与验收

## 工作台怎样接收内容

两份技能在 .agents/skills/ 中。面试备战处理范围和试讲，项目整理处理正式写入。它们指向同一本机命令。给普通用户看的 [图文导览](tour.md) 与给作者的 [组件规范](../.agents/skills/notes-project-review/references/architecture.md)、[命令手册](../.agents/skills/notes-project-review/references/records.md) 分开维护。

| 文件 | 职责 |
| --- | --- |
| desktop/app.js、app.css、template.html | 工作总表、场次、简历、引用、多层提词、改稿、检索和阅读位置 |
| desktop/host.js、host.css | 示例、连接凭据、使用说明、对话开场白、材料箱和总账 |
| desktop/demo.json | 可执行的虚构多场次样例，演示各级原文与引用 |
| companion/library.py | 组装目录、原文、简历、附件、搜索索引和兼容数据 |
| companion/study_contract.py | 声明式接入场次，验证原卡页签、段落、追问、讨论及跳转关系 |
| companion/lint_card.py | 逐块和整卡机检，锁、挂载与问号一致性、写作规则 |
| companion/workflow.py | 总账、大纲、候选、两个审阅包、事务、手改、快照与冻结 |
| notes.py、companion/server.py | 本机安装与命令、动态端口、页面和草稿接口 |
| companion/store.py、book.py | 连接、旧版格式校验和迁移支持 |
| src/ | 历史离线记录兼容，未打包进本机应用 |

正式内容按本机 SQLite 事务更新。项目、章节、专题、简历、问答各有稳定标识。新场次作为附带 prep_plan 的组使用已发布的项目。不需要为每一场改前端。浏览器暂存不改原文，批准的候选须与审核时的正式版本、草稿和审阅记录相符。独立身份和用户原话由执行者真实提供，本机程序只能检查记录一致性，无法认证提交者身份。

## 可复现检查

```sh
python3 scripts/build.py
python3 scripts/build.py --check
python3 scripts/check_demo.py
python3 -m unittest discover -s tests -p 'test_*.py'
node --test tests/core.test.js
python3 scripts/package.py
```

交互验收用 Python Playwright 和独立临时配置。下面使用 WebKit，其他可选参数包括 --channel chrome 和 --channel chromium。只使用临时资料与临时技能位置。命令行的模拟意见只用于检查程序，不能当成真人或独立审阅结论。

```sh
python3 tests/browser.py --channel webkit
python3 tests/agent_browser.py --channel webkit
python3 tests/navigation.py --channel webkit
```

导航验收核对两场的原文、全部资料浮层、查题、查项目、拆分追问、来源预览、阅读位置、后退、重复入口和跨区返回。测试生成截图时加 --screens 指定临时输出目录。README 动图只用虚构项目录制，步骤标题和鼠标提示为演示标注。

发布前用干净环境解压包和克隆源码各走一次。验证命令、技能实际路径、材料字节、只讨论、先看候选、网页手改、独立双审、回看原段、同项目跨场和恢复。另用真实独立 Agent 测试两份技能。审阅反馈需回原人复验。公开仓库与下载包只含通用逻辑与虚构材料，发布前核查链接、路径、图片元数据和文件清单。

旧离线读写兼容演练可单独运行 `python3 scripts/build_portable.py` 和 `python3 tests/portable_browser.py`。生成的 portable.html 供迁移测试，不是安装入口。
