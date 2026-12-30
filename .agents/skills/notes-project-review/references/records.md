# 在本机按块工作

NOTES 使用技能开头安装器写入的完整命令，保留引号。带输入的命令从标准输入读取 UTF-8 JSON，也接受 `--file 候选文件`。材料、审批原话、记录、备份、链接都留在本机个人目录。不要用示例冒充用户确认。以下命令由 Agent 操作。

## 先读源

查某场面试时，先按[本场入口](study-contract.md#reading)获取直达链接。只读查找不用创建候选、总账或复制原文。

`NOTES list` 的 sessions 列出已收录场次，ledgers 只列有讨论总账的记录，两者可独立存在。`NOTES get 编号` 取一条，`NOTES library` 读全库，`NOTES sources 编号` 列出原段定位。点击 `NOTES start --project 编号 --ref 条目ID` 核对实际呈现。`NOTES drafts`、`NOTES locks` 和 `NOTES outline-show 编号` 检查手改、冻结与大纲。单纯讨论不落库。`NOTES inbox` 列出本人放进材料箱的副本，本轮只读指定项。按页码、时间、谁做的、可使用范围留来源。图片看不清就指出哪一处，禁止假装读完或自动转给其他服务。

## 确定架构，分块写入

本人确认架构后才执行 `NOTES outline`。blocks 列整个项目的实际页签和板块。plan 记录主干、子项拟题及挂载，基线自动保存。无页签用 root。以下仅为结构示范。

```json
{"id":"pickup","title":"调整取书预约顺序","blocks":["root/background","root/work","root/outcomes"],"plan":{"root/work":["定位读者退出原因","把门店和时段前置"]},"approval":"本人对本项目结构的实际原话"}
```

核准当前一小块后 `NOTES propose`。增量时读取现行整卡，把当前块合入完整 record，保留其余块、附件、ID 和所有已确认原句。blocks 只列实际改的页签/板块，改头部显式加 _header。本人授权合并时在 combine 留其原话。不得用下一块占位假文案代替未写内容。旧块暂未重写才标 pending_rewrite。整卡非正式结构草稿留在大纲。

在项目或页签标题旁的 ⓘ 展示分工时，使用 `"role_points":[{"label":"分工","text":"我负责调整预约顺序，门店核对取书记录。"}]`。每条的 text 保留原话，label 可省略。也可以传字符串数组 `"role_points":["我负责调整预约顺序，门店核对取书记录。"]`，默认标签为「职责」。没有分工信息就省略这个字段，不要把示例当作本人的经历。

```json
{"kind":"project","author":"本次执笔者","scope":"背景与目标","blocks":["root/background"],"sources":["本轮本人明确补充的原句及实际范围"],"record":{"card_id":"pickup","company":"书屋","group":"读者服务","title":"调整取书预约顺序","role_points":[{"label":"分工","text":"我负责调整预约顺序，门店核对取书记录。"}],"sections":[{"id":"background","label":"业务背景与目标","overview":"读者填完个人信息后才知道自己赶不上取书。把取书时段提前，减少无效填写。","items":[{"id":"baseline","title":"先查读者停在哪一步","cue":"对照读者的退出位置和回访记录，确定是哪一步缺少信息。","body":"操作记录只显示退出位置。回访时，读者提到最先想知道能否赶上取书。"}]}]}}
```

1. 本人认可本块方向后执行 `NOTES confirm`，传 ticket 和 approval 原话。`NOTES check` 传 ticket。不得把同意讨论或试讲当成授权录入。`NOTES inspect 编号` 只做组织盘点。`NOTES ticket 编号` 看候选与实际状态。
2. 运行 `NOTES review-plan 编号`。按[独立审阅和手工转交](review.md)把两份任务分别交给不继承写稿历史的会话。已获准在同机运行命令的独立读者可直接使用对应的 `local_request`，不必转抄原文。否则分别用 `NOTES handoff 编号 facts` 与 `NOTES handoff 编号 reading` 的输出。只缺一项就补那一项。原始材料仍可用 `NOTES packet` 传 ticket 和 panel 读取。场次引用的 `displayed_answer` 是读者实际看到的内容，不复制到面试记录里。
3. 每次收到真实审阅结果，`NOTES review` 传 ticket、原 digest、panel、reviewer（实际审阅者标识）、verdict（pass 或 revise）、notes（具体意见）。需要修改时 `propose` 加 replaces 指向旧编号，重新确认变更部分、机检、请原两位复审。稿件、原库、大纲、关联总账或接收的手改改变后重新读取，禁止沿用旧通过结果。
4. `NOTES start --preview 编号` 给出隔离候选。核实真实页面与依据。仅本人明确批准的范围用 `NOTES publish`，传同一 ticket、digest 及本人写入原话 approval。已有授权不重复问。完成自动快照和事务后读回正式记录、重开实际深链。返回 stored=true 但 ready=false 时只重试 start，不能重复发布。未接收的候选可用 `discard` 按 ticket 结束。`snapshots` 列旧版本，`revision 快照号` 只读回看。

## 其他组件和权限

- `kind=group` 用 [接入手册](study-contract.md) 的完整组作为 record，普通单题和跨项目方法同样经过三关。新场次提供 ledger 等于 prep_plan.id，module 是本场实际批准的模块。先读本场总账，将标题、轮次和面试官所依赖的已确认邀约原话放进 sources，避免事实读者缺少依据。仅本人明确指示先做一项时用 direct 留原话。通用做法与岗位推演分开。
- `kind=resume` 的 record 用 id、label、sections，章节用 title、body、projects（真实项目编号列表）及可选 chapter。选为本场参考用 prep_plan.resume。仅本人确认实际投递后，才在简历的 submitted_for 数组记录场次编号。`kind=detail / visual / doc` 有稳定 id、title、body 或 table（首行为表头），已保存的原件可附 material_id。用 detail_keys、visual_ids、doc_ids 关联。`kind=links` 承载 inline_references、lookup_terms 和 preferences。先核对既有映射再合并。
- 普通行可用 body（段落、嵌套列表、`[[显示词|词条]]`、**加粗**）或受限 body_html，hints 按词条键提供 title 和 body。主干用 pillars 及 children。多个阶段用 tabs 下的 sections，各级稳定 id。原文没有就留空，不凭空补成效。
- 原字接收网页手改用 `propose` 的 kind=draft 和 draft=实际草稿 key，不另传 record。保留批注和原始差异。只有批注时先谈具体改动。接收后查 `locks` 对应逐字值。`lock` 和 `unlock` 传 key，`freeze` 和 `thaw` 传 id、kind。都要 approval。解锁和解冻必须由本人点名的维护者执行，传 role=maintainer 及实际 actor。
- `consume` 只列本次已经整理并获准写入的材料编号，发布失败仍待处理。工作台、资料库和命令不调用识别服务。

交互流程图用 visual 的 workflow。stages 依次列总览和四步，fields 列两路输入，outputs 列交付对象。每项由两个字符串组成，分别写标题和说明。适合两路并行核对后交付结果的业务，其他情况用表格、图示或现行原文。
