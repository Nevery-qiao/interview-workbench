# 面试工作台接入手册

## 1　先决定材料放在哪里

[工作台产品架构与组件使用规范](architecture.md)是两个 Skill 的共用判断依据。依次看[用途](architecture.md#choose)、[项目与问答](architecture.md#content)、[维护](architecture.md#sources)和[验收](architecture.md#accept)。本手册只说明已选组件如何接入、如何检查。样例用于说明字段，不要求其他场次照搬。

## 2　在副本里组织一场

在个人库外保留代码。本机用 `NOTES library` 查当前项目、问答与有效简历，`NOTES sources 编号` 查实际可引用的路径。只读检查候选，收到具体授权后按[本机写入流程](records.md)发布。

最小例子来自虚构书屋数据。示范零新增回答、原题定位和待讨论项。以下组引用示例库里的原卡与简历。

```json
{
  "id": "case-pilot",
  "kind": "topic",
  "title": "读者服务 · 业务复试",
  "prep_plan": {
    "id": "pilot",
    "name": "读者服务",
    "role": "产品经理",
    "round": "复试",
    "resume": "cv-first",
    "discussion": {
      "pilot-book/root": {
        "status": "待讨论",
        "label": "为什么暂缓推广",
        "reason": "已知试点变化，还要讨论推广条件。",
        "question": "pilot-question"
      }
    }
  },
  "items": [
    {
      "id": "pilot-book",
      "title": "新读者首次借阅优化",
      "goal": "看清决策理由和试点边界",
      "review_card": "book",
      "children": [
        {
          "id": "pilot-question",
          "title": "为什么暂缓推广",
          "review_tab": "root",
          "review_section": "work",
          "review_source_only": true,
          "references": [
            {
              "source": "card/book/root/work/stage3/child/w32",
              "part": "full"
            }
          ]
        }
      ]
    }
  ]
}
```

- **场次。** `id / name / role` 必填，`round`、参考简历 `resume` 可选。简历 ID 取现役清单。参考不代表实际投递。`brief` 可放 `heading / context`，`focus` 为按顺序排列的 `[项目或问题ID, 提示]` 数组，`also` 为 `[卡ID, 入口名]` 数组。复习重点里左栏已显示题目，右栏只给能唤起判断的提示，不能把同一题名再写一次。没有简报时从项目生成。`extra_groups` 仅合并同一场已有的其他专题组。常规岗位一组即可。
- **重点项目。** 在 `items` 里按复习顺序放 `review_card` 项，一个完整项目占一行。`title` 用原名，需单独限定本场标题时写 `project_label`。项目按本场意图明确选择，哪怕零追问也可独立成立，此时省略 `children`。其余简历项目只核对覆盖和原卡入口，由本场简历或“全部资料”里的工作总表访问，不为备查另建专题或常驻栏目。普通问答、原件和场次管理不混进项目。
- **章节。** 单卡不填 `review_pages`，无页签时用 `root`，多页签时直接用原卡页签 ID。跨卡时按顺序列 `review_pages`，每个对象填 `id / short / card`，多页签原卡另填默认 `tab`。同一张多页签原卡只列一次，平台保留其全部子页。项目主卡必须包含在内。禁止 `include` 截取正文。切换章节时项目名保持不变。普通备查与重点共用阅读方式。
- **外部依据。** 章节归属见[组件规范](architecture.md#content)。只作为依据的材料按第 3 节挂原文链接。
- **进度。** `prep_plan.discussion` 按本场项目 ID 或 `项目ID/章节ID` 记录。尚未聊透用上例对象，`label` 写左栏能看懂的一句短问，`reason` 写已有的依据和仍缺的判断。讨论进度放在提示里，保持原答案不变。用 `question` 指向该范围内已有的题目或原卡定位 ID，拆分题的后半问可用带 `-more` 的 ID。若本来就没有对应题目，省略 `question`，保留项目或章节入口，不为标记新建题。没有待讨论内容就不必填写。
- **完成讨论。** 只删除本场对应记录，或把它改为 `"已讨论"`。保留重点项目和原题。旧的裸字符串 `"待讨论"` 需先按总账补齐议题和原因，不能推定个人观点或顺手改成已讨论。
- **高频问答与推演。** 同一组中另放普通专题条目，沿用 `id / title / goal / children`，按需指定 `study_role` 为 `question` 或 `application`。简短目录问法用 `nav_label`，实际阅读仍取原题。长期观点沿用原出处。本场的普通题不填项目定位字段。

项目名依次取本场 `project_label`、简称 `short`、原题名 `title`。简历跳转、左栏、追问速查要看见同一个名称。后台校验一次问答能否读到，不能验证实际的折叠标题是否清楚。

## 3　项目追问只选一种承载方式

项目追问需要 `id / title / review_tab / review_section`。先运行 `NOTES get 编号` 和 `NOTES sources 编号`。单卡页签为 root。
| 阅读结果 | 用哪些字段 | 不要同时填什么 |
| --- | --- | --- |
| 只展开已有原段 | `review_source_only: true` 与当前页正文的 `references` | 不插入新问答，不填 `review_after`、原答下标或第二份正文 |
| 显示一条已发布的原答 | `review_answer_ref` 指向 `references` 中的一条原始答法 | 不能指向另一条转引、拆分题或问号 |
| 在当前项目下写确有必要的新答法 | `cue` 与 `body_html`，可补原文链接 | 不重复挂原卡定位或原答下标 |
| 本场高频问答或目标业务推演 | 另建普通问答条目，`study_role` 写在父项，推演要标清假设 | 不填项目的 `review_tab`、`review_section` 或原答下标。已有判断用正文中的具体原词或链接引回 |

1. **已有问答。** `review_answer_ref` 是 `references` 的零起始下标，引用一份可读的原始 FAQ 答案。原文、问号和数据沿来源更新。不抄正文，不引到另一条转引。必要时补充的本场链接沿用 `jump_tabs`。
2. **原卡直接回答。** 填 `"review_source_only":true` 和 `"references":[{"source":"card/book/root/work/stage3/child/w32","part":"full"}]`。此例属于 `root / work`。速查定位到原卡实际内容，不再插一份相同正文。来源必须属于对应页签，可以连带同页其他证据。原卡路径一般为 `card/卡ID/页签或root/段落/条目`，子项再接 `/child/子项`。条目标识依次取 `ref_id、id、num、原题名`，不使用数组序号。
3. **确有新内容。** 复核后填写 `cue`、`body_html` 和必要的 `hints`，沿用[内容写作 Skill](../SKILL.md)的表达、审阅和保护要求。额外依据放 `references`。同一答法确需两处定位时使用 `review_part` 指明另一个 `tab / section / title / cue`，在原文里标出 `data-review-part="more"` 的分段。不用额外复制一题。

<a id="inline"></a>

### 把证据放到触发追问的位置

工作台内就地读原文，优先用下方的 `references` 和唯一原词。写业务卡正文或其他需要手写链接的地方，使用工作台识别的 `wb-inline`，并核对 `data-ref-go` 对应的当前原段。例子只展示链接格式。

```html
<a class="wb-inline" data-ref-go="card/book/root/work/stage3/child/w32" href="#book?ref=work%2Fstage3%2Fchild%2Fw32">试点后暂缓推广</a>
```

**先核对原段编号。** 从 `NOTES sources 编号` 或当前原卡字段逐级核对。子条目依次取实际的 `ref_id`、`id`、`num`、完整标题。没有编号的子项用原题全名，不能把显示顺序或列表序号拼成 `child/01`。同一个链接的地址与 `data-ref-go` 必须指到同一段。要引整组才停在父级。点击检查能否看见刚才说的那一句，不能只看页面打开了没有。

**原文定位和补充证据分开。** 原文定位只给直达入口和自然问法，能直读时省掉二次摘要。若必须补一行，将这行与点开后真正看到的标题、简介和展开文字面对面核对。如需说明功能在哪个页面发起，看操作段。若要说明已交付给谁，看结果段。两个段落同属一张卡，也不能让成果链接替另一段的操作细节作证。

一则原文定位只配它自己能答的标题和引句。一个回答还用到另一段时，给另一处独立的可见链接，不要只写在草稿备注中。只有 `href` 的普通蓝字会离开当前页。原位引用应实测悬停预览、点击固定、关闭后项目与展开位置不变。跳转整个项目用普通入口。同页原段优先用本页定位与返回。题目引用的是一句原文，就指到这条，不能指向只有相似词的项目首页。

- **指定具体原句。** 只有要在页面插入原答或新答法才选填 `review_after`。用 `review_after` 指明落在哪个条目后，也可放在该段落顶部。
- **原文链接。** 问题的 `references` 可新增 `{"source":"card/book/root/work/stage3/child/w32","part":"full","label":"试点结果"}`。同题可附多个已有来源，悬停读原文，点击固定。也可把 `label` 换为 `anchor`，其值必须是本题正文中唯一一段原词，保留原字。把数据链接挂在样本或指标上，决定的依据另引当时判断。链接不得修改原文、拷贝长表或生成第二份题目。
- **只读原答中的一个要点。** 已有完整问答可按 `review_answer_ref` 引用。仅需要其中一个有编号的独立段落时，填 `review_point` 和 `review_excerpt: true`，读取对应原文、对照表和边界。要点不能独立成立时保留上下文。可同时用上面的原文链接。跨卡整页跳转要定位原段时，`jump_tabs` 的 `source` 必须属于对应卡和原页签。
- **局部解释。** 已有拆分题可以在 `inline_references` 中用 `target`、单一 `sources`、原词 `anchor` 和 `sourcePart`（`main` 或 `more`）原位读问号。普通短解释仍用已有问号，不能为生成问号先建题。
- **保留旧入口。** 组上 `prep_plan.redirects` 仅记录已退出目录的本组相对路径，例如 `{"old-book/tab/pilot":"pilot-question"}`。目标为当前场次已有题目 ID 或 `card/原卡ID`，不能覆盖活入口、跳到其他场次或多次转引。旧地址和原文引用都要复测。

<a id="review"></a>

## 4　候选检查与发布

先按[共用验收](architecture.md#accept)核对每个入口的用途。用 `NOTES inspect 候选编号` 盘点组织关系。重复出现、跨卡、单一入口、只定位原文、题目密集处都逐项看，不能凭数字机械删除。
依次执行[候选和发布步骤](records.md)。正式资料与候选隔离。核对场次、页面、原卡、段落、引用、待讨论项，保护现行草稿和定稿。任何返修必须重新检查。
发布后按[共用验收](architecture.md#accept)逐项走查，包括正文、跨页原文和没有新增追问的项目。

## 5　维护与兼容

- 项目原卡本身已有背景，项目条目的 `goal` 为可选导航说明。新写通用方法专题仍需总起。复用的原答如果已分要点，可用 `review_point` 指定速查打开哪一个原有编号，例如仅取原答第二个要点可加 `review_excerpt: true`。不要复制原答表格或把过程指标写成独立归因。
- **用换问法找一次。** 标题或正文不好命中的常用说法，放进题目 `keywords`。写成用空格隔开的字符串，如 `"keywords": "重剪 抽检"`。数组能通过结构检查，但多词会连在一起，可能搜不到。用听到的原问实搜，确认能看到对应条目。长词分开后才命中时，按实际切词补短词，别在正文堆同义词。
- **原有入口。**跨条目既有词表和随文绑定在内容文件的 `lookup_terms`、`inline_references` 中。正文只需一般引用时优先使用 `references`，交给阅读器展示。只有需要在旧正文的某个标题下读取最新来源时，才按已有随文绑定实例核对目标标题、来源和实际展示。场次简报可带核对数字的 `checks`、相关原文 `evidence` 和带出处的 `debrief`。不要把其他场的复盘作为新岗位事实。
- 老的 `#prep/场次/project/卡ID` 和 `/question/题ID` 会定位到本场已有章节。若一张原卡在同一场多个位置出现，发链接要用指定项目和页签的完整地址。工作总表与常见问题仍可从资料库直接进入。
无效场次不得替换已发布资料。发布后刷新并打开一条旧入口和一条新入口读回，不能只看命令返回成功。

<a id="reading"></a>

## 6　让用户从当前面试直达同一份原文

- `NOTES list` 的 sessions 列已收录场次，id 是场次编号，group 是对应的内容组。用 `NOTES get 组编号` 查本场安排。has_ledger 为 false 仍可直接打开本场。ledgers 只列已保存的讨论进度，含尚未收录的面试。不要因为某项不存在就替用户新建。
- 用 `NOTES sources 编号` 定位原文。进入场次时用 `NOTES start --session 场次ID`。下列参数加在同一条命令后，完整地址只发给本人。返回的链接含本机凭据，不保存进正文。
- `--material card/项目ID` 打开本场项目。已准备时优先进入本场章节及追问，备查项目沿用原卡。指定原段时传完整路径，如 `--material card/book/root/work/stage3/child/w32`。有多页签时 root 换成实际页签。
- `--material faq/组ID/条目ID` 打开整题或方法专题。具体小节可用 `--material faq/method/reasoning/step-4`。共享资料和单独的资料库链接用途不同。不要把其他面试专属题挂入本场。
- `--ask 项目条目ID/问题ID` 直达本场追问。`sources` 只列原题。拆分追问先用 `get 组编号` 核对 review_part，第二处用原问题 ID 加 `-more`。原答引用仍停留在这道题。已有原文定位，检查相应原段已展开。不要对用户暴露字段名。
- 同一项目只选一次。`short` 是专题短名，`nav_label` 是具体问题的目录短问法。保留 `extra_groups` 的原始分类。不要为了显示在左栏把方法小节复制成本场新题。
- 按[共用验收](architecture.md#accept)核对同一题在问法目录、搜索、速查和链接中的实际落点。搜索原题或目录短名应优先命中整题。查数字先预览，再查看原文。后退回原阅读位置，重开搜索继续筛选。
