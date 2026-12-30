# 本机总账与正式工作台

使用技能开头的 NOTES 完整命令。`NOTES list` 按公司、岗位和轮次核对场次，`NOTES agendas` 查看讨论进度，`NOTES ledger-show 场次ID` 和 `NOTES plan-text 场次ID` 读取本场结构与 Markdown 总账。纯讨论、单题、现场速查按当下要求办，不自动建档。收到保存进度的委托后，一场一份总账。接续时保留已定结论。原件可直接由 Agent 阅读，放在网页材料箱时用 `NOTES inbox` 找到本人指定的副本。资料不齐时先做能做的部分，不能假设已读过所有页。

已收录场次和讨论总账可以分别存在。`list` 中 sessions 的 id 用来打开面试，group 用于 `NOTES get 组编号` 查已收录安排。has_ledger 为 false 时直接读场次与原文。只查资料不得新建或改写任何记录。

总账的模块名用本人能认出的项目名或原问题。已有模块继续使用原键，避免同一件事出现两次。如果旧记录用项目编号，工作台会在「各项进度」里显示对应的项目名。总账里的优先级决定复习顺序，项目内的追问速查按原文所在的章节排列。验收时除了搜索原题，还要用本人自然的问法搜一次，打开首条核对实际段落。

`NOTES ledger` 用 UTF-8 JSON 标准输入或 --file 记录本轮，仅交当前一步。step 顺序为 1 业务和岗位、2 能力、3 经历与证据、4 可能的问法、5 优先级。示例只记录第一步，等待意见。

```json
{"id":"pilot","company":"匿名书屋","role":"产品经理","round":"业务复试","title":"读者服务 · 业务复试","jd":"提升首次借阅转化","step":1,"conclusion":"岗位负责从选书到首次取书的过程。判断这轮会关注预约后的履约。","evidence":["当轮 JD 第 1 条"],"open":"实际考核以预约还是取书为准"}
```

本人确认后按相同 step、原判断、依据、缺口回传，加入 confirmed 原话。修正后重新核对受影响的后续结论。本人指定跳步时用 skip 记下原话，不假定同意遗漏项。分模块记录 modules，键为项目或具体问题，值为含 status、note 的对象。已聊透要有本人 confirmed，已落台只按真实发布结果记录。可附 interviewer、time_budget、参考 resume。试讲在本人答题后才追加 practice 对象，包含 q、a 和 actual=true，保留实际反馈。面后用 feedback 记本人真实复盘。

用 `NOTES library` 读取现行项目、问答和简历，`NOTES sources 编号` 核对原文定位。打开本场用 `NOTES start --session 场次ID`。追加 `--ask 项目条目ID/问题ID` 进入追问，追加 `--material card/项目ID` 看项目，追加 `--material faq/组ID/条目ID/小节ID` 看共用方法小节。详见[本场入口](../../notes-project-review/references/study-contract.md#reading)。独立查原卡才用 `NOTES start --project 项目ID --ref 原段ID`。有材料、聊过、确认、正式收录、实际试讲分开记录。

只有明确批准落台后才读 [逐块流程](../../notes-project-review/SKILL.md)、[命令](../../notes-project-review/references/records.md) 和[场次结构](../../notes-project-review/references/study-contract.md)。用 kind=group，ledger=本场编号，module=批准的实际模块，record=完整组。先核对本场已确认的邀约，选取与当前候选相关的原话放入 sources。仅写 ledger 不会自动提供这个依据。先检查，再由主助手[分派两份独立审阅并收回意见](../../notes-project-review/references/review.md)，核对实际预览后按确认范围发布。
