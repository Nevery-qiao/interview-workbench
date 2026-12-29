# 本机 Agent 安装、升级与恢复

以下步骤由受托安装的 Agent 执行。请先确认能在用户打开浏览器的那台电脑上运行 Python 3.9+，能向用户授权的独立目录写入。远程沙盒的回环地址不属于用户电脑。没有安装能力也可以先按技能讨论，明确告知未连接。

## 1　拿到代码

用户发 GitHub 地址时，读仓库根目录 AGENTS.md。已下载完整包时优先使用该目录。否则在新的独立目录执行

```sh
git clone https://github.com/Nevery-qiao/interview-workbench.git
cd interview-workbench
```

也可以解压 GitHub 源码 ZIP。检查 notes.py、index.html、companion/、隐藏的 .agents/skills/ 和 LICENSE 都在。仅有单页时先获取完整包。无需云端账号、模型密钥、系统 OCR 或第三方 Python 包。

## 2　检查已有安装，再选择一条命令

默认资料位于 `~/.interview-notes/`。已有安装先用旧版命令查看 status，检查两个技能的 .notes-owner、用户手改和资料备份。用户只要求打开时沿用当前安装，不重复装。已有其他同名技能或目录时不覆盖。升级见下方。

| 当前助手 | 在源码根目录运行 | 默认技能目录 |
| --- | --- | --- |
| Codex | `python3 notes.py install --agent codex` | `~/.agents/skills/` |
| Claude Code | `python3 notes.py install --agent claude` | `~/.claude/skills/` |
| 其他本地助手 | `python3 notes.py install --agent manual` | 将本仓库两份 SKILL.md 和 references 作为本次工作规则，使用安装器返回的命令 |

Windows 可将 python3 换成 py -3。需要自选位置时，在 install 之前指定 --home，在 install 之后指定 --skills-dir。使用绝对路径，技能目录和资料库分开，放在源码之外。测试时永远使用两个独立临时位置，不默认写入日常目录。

安装器返回版本、完整 command、技能路径、资料位置和 url。下文 NOTES 代表原样引用的 command，路径含空格时保留引号。安装器仅写两个 notes- 前缀的独立技能及本应用目录，不修改全局配置。当前会话没自动发现新技能时，先读本次安装的 SKILL.md 再执行，下一次会话再验证发现情况。

## 3　交付前实际检查

- 运行 `NOTES status` 和 `NOTES list`。检查安装的 notes-project-review、notes-interview-prep 含指向当前库的命令及附录。核对连接是本机回环地址，页面能打开。测试时可用 --no-start 只检查文件，此时不能报告网页已连接。
- 只把完整本机链接交给本人。首次使用应该是空库，直接在聊天里开始。不要预填虚构资料。用户已给 JD 时先读材料和岗位，已有经历先核对生效的工作台原句。
- 如果状态码为 3 且 stored 为 true，写入已经完成。按当前环境授权要求排查本机回环权限，只执行返回的 retry，不重复提交。后台进程无法保留时，在持久终端 `NOTES serve`，另一个终端取 status。
- 以后使用 `NOTES start` 取得本次入口。`NOTES stop` 只关闭这份安装的服务。原件副本用 `NOTES inbox` 读取。本机助手决定能否读图、PDF 和办公文件。网页不会自动唤起它。

发布过的场次和保存过的讨论进度分开查看。`NOTES list` 的 sessions 会列出已收录的场次、对应内容组和总账状态。没有总账也能读原题。面试中打开其他材料，按[本场入口](../.agents/skills/notes-project-review/references/study-contract.md#reading)给出保留场次的链接。

## 4　升级、恢复与移除

1. 停止当前安装。将完整个人目录、技能目录及改过的本地规则复制到用户私有备份目录。保留 notes.sqlite3 及其配套文件、inbox/ 原件。浏览器的临时引用和阅读偏好另行保留。不要把备份放在 Git 仓库或共享会话。
2. 在新代码目录里用原 home、原技能位置、原 agent 参数重装。安装器会更新属于本应用的技能与规则文件，手改先对照再恢复。升级旧连接版时读取旧项目、关联和轮次，保留原始数据。旧资料口径和旧题目的组织可能不满足新的写作规则，先抽查，得到指示再按块整理。
3. 新版 `NOTES backup` 可输出文字库，网页「备战总账」也能下载。`NOTES restore --file 备份文件` 只恢复到空库。旧离线版先在原浏览器、原文件位置导出 JSON，导入新的空库后分别核对项目、简历和试讲记录。恢复时历史审阅不自动授权发布，未结束候选需要重新核对。文字备份不含材料箱原件和数据库历史快照。
4. 用 `NOTES snapshots` 查看本机旧快照，`NOTES revision 快照号` 只读导出当时状态。需要回退时，先在独立空目录验证。若要停用，先 stop，保留资料，仅移除已按 .notes-owner 核对为本次安装的技能。
