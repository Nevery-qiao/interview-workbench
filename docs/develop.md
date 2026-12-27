# 开发与验证

源码仓库提交可直接打开的 index.html 和源文件。连接版以同一份页面为入口，安装器只复制所需文件和技能。

| 位置 | 作用 |
| --- | --- |
| notes.py | 安装、启动、查看目录与原件、读回记录、写项目和场次 |
| companion/store.py | SQLite 事务、旧备份校验、版本检查和手改保护 |
| companion/server.py | 动态端口，只绑定 127.0.0.1，按本次启动凭据读写 |
| companion/materials.py | 原件副本与处理状态，不启动模型或 OCR |
| src/openers.js | 对话开场白、场次与项目上下文、复制失败时的文字选择 |
| src/shared.js | 浏览器与本机资料库同步、直达链接、材料箱 |
| src/app.js、core.js、coach.js | 工作台、自助练习、复习页与手动回填 |
| .agents/skills/ | 两个 Agent 技能。prompt 标记之间的部分也用于手动模式 |
| scripts/build.py、package.py | 用 Python 标准库生成单文件页面、免安装 ZIP |

## 运行检查

使用 Python 3.9+ 和 Node.js 22。修改前端或技能后重新生成页面。

```sh
python3 scripts/build.py
python3 scripts/build.py --check
node --test tests/core.test.js
python3 tests/test_companion.py
python3 scripts/package.py
```

完整交互测试还需 Python Playwright 和桌面 Chrome。也可加 `--channel chromium` 选择 Playwright Chromium。均使用临时配置和虚构材料，连接版还需要本机回环端口权限。

```sh
python3 tests/browser.py
python3 tests/agent_browser.py
```

两个浏览器测试都会模拟剪贴板允许和拒绝两种情况，核对开场白和未写入状态，避免影响日常剪贴板。新增入口时，先给能发给 Agent 的当前任务，手动填写留作次选。

发布前在新的临时目录按 [安装说明](install.md) 验证。切勿在测试里写入日常用户的技能目录。检查原件字节不变、助手写入后网页能查看、网页手改可读回、冲突不会覆盖、另一场能复用原项目且回答分开。界面测试使用命令行模拟 Agent 写入，还应在单独的真实 Agent 对话中检查技能使用和材料理解。

## 持久化

安装器默认复制运行时到用户目录，不要求保留下载的源码。服务只对页面开放限定的本机接口。网页用版本号写入，Agent 通过相同的 SQLite 事务保存增量。变更的字段和冲突字段由写命令分别返回。材料箱只在相关写入成功时标为已整理。恢复 JSON 备份不改材料箱。开发时使用虚构资料，不要提交真实附件、私有链接、数据库或服务日志。

## 阅读组件和资料结构

目录树、章节导航、滚动定位、折叠提词、问号、多级列表和排版沿用原工作台。通用组件在 src/workbench.js、src/sidebar.html 和 src/workbench.css。src/reader.js 负责从个人库与面试场次组织阅读、搜索、跳转、证据和编辑。示例 src/example.json 按普通数据加载，不包含示例专用页面分支。

项目、子页、章节、工作主干、子项和证据以稳定编号关联。src/book.js 和 companion/book.py 分别校验浏览器备份和 Agent 的写入。请同时验证两边。技能附带相同的[读写示例](../.agents/skills/notes-project-review/references/records.md)，测试会用两个技能的文档校对并实际写入例子。修改原段的测试应检查原句保护、反向引用、跨场引用和未涉及字段不变。不要把 HTML、任意文件路径或本机链接当作正文执行。
