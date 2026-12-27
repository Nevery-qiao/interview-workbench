# 给本地 Agent 的安装说明

用户只需说明想安装面试手记。以下步骤由本机 Agent 完成。需要能运行本机命令和 Python 3.9+。请在用户授权的电脑上操作，远程容器里的回环地址不会连回用户的浏览器。

1. 下载完整仓库，保留隐藏的 `.agents`。默认使用 `git clone https://github.com/Nevery-qiao/interview-workbench.git` 到新的独立目录，或解压 GitHub 源码 ZIP。只有网页的体验包不含安装器。先检查入口和写入范围。
2. 在源码根目录选择一条命令。Codex 用 `python3 notes.py install --agent codex`，Claude Code 用 `python3 notes.py install --agent claude`。没有这两类技能目录的 Agent 可用 `--agent manual`，直接读取本仓库的两个 SKILL.md。Windows 有 Python 3 时可用 `py -3`。依赖仅 Python 标准库，不需要 npm、模型密钥或 OCR 软件。
3. 默认应用和资料位于 `~/.interview-notes/`，两个独立技能名以 `notes-` 开头。按 [Codex 技能目录](https://learn.chatgpt.com/docs/build-skills) 或 [Claude Code 技能目录](https://code.claude.com/docs/en/skills) 分别放入 `~/.agents/skills/` 或 `~/.claude/skills/`。已有其他同名技能时会拒绝覆盖。安装不修改 Agent 全局配置。当前会话未发现新技能时直接读安装输出中的两份 SKILL.md，必要时在下一次会话检查自动发现。
4. **隔离验收**时必须同时指定临时资料路径和临时技能目录。`python3 notes.py --home /临时目录/库 install --agent codex --skills-dir /临时目录/用户/.agents/skills`。之后用安装结果中的 command，不能退回日常用户目录。若只验证安装文件，可加 `--no-start`。
5. 以下 NOTES 代表安装返回的完整 command，默认可用 `python3 ~/.interview-notes/notes.py`。运行 `NOTES status`，检查版本、回环链接和技能文件。只有返回可访问的 url 才算连接完成。安装或写入后如退出码为 3 且 stored 为真，资料已保存。按正常权限流程取得本机回环访问权限，只执行返回的 retry 命令。不要重装或重复写入。首次打开空库正常，不写虚构数据。给本人链接，直接在当前对话接着聊。比如「我们可以先聊你刚做完的项目，也可以直接发一张招聘截图」。用户已有材料就从材料开始，不需要回网页填写。链接只供本机本人使用。受宿主沙盒限制时申请本机必要权限。后台进程不能持续时，可在长期终端中运行 `NOTES serve`，另一个终端运行 `NOTES status` 取链接。
6. 以后用 `NOTES start` 取得入口，`NOTES stop` 只关闭本安装实例。升级前先下载备份，再用原路径和同样的参数从新版源码重装。入口会变化，资料库和材料箱保留。不要重复安装到不同位置。卸载前可先停服务，保留个人资料，仅移除经 .notes-owner 核对属于本次安装的两个技能。

## 正常使用

直接看用户发来的文件、对话和截图。网页材料箱供用户把原件放在本机，`NOTES inbox` 返回待整理文件路径。按技能里的步骤读原件、写入、读回，最后给项目或面试链接。没有主动运行中的 Agent 时，网页会保留待整理状态，不能宣称已自动处理。文件读取能力由 Agent 提供，不另装 OCR、联网转换或强行提取。只在本人指明的项目或资料范围内工作。


## 解压之后找不到项目，怎么办

- 如果只有 index.html、START.txt 和 LICENSE，这是体验包。请改用仓库完整源码安装。确认两个技能目录内都有 SKILL.md 和 references，写入手册与写作参考必须一起安装。
- v0.2 的项目可以继续用原编号补充。升级后请先读取一项旧记录，再开始新的整理。不要把所有旧摘要批量改写成完整项目。
- 首次检阅时可以让用户先看 3.2，再用自己的一个项目尝试相同的读法。如果 Agent 只给了四个摘要字段，而用户已有明确的工作步骤，请按记录手册在原项目补充相应章节。
