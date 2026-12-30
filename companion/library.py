"""The original card/FAQ/study schema, with user-defined directories and resume catalog."""

import copy
import html
import re
from html.parser import HTMLParser

from . import study_contract as contract
from .store import require

KINDS = {
    "project": "cards",
    "group": "groups",
    "resume": "resumes",
    "doc": "docs",
    "visual": "visuals",
    "detail": "details",
}
ID = re.compile(r"[a-z0-9][a-z0-9_-]{0,99}")
esc = html.escape


def empty():
    return dict(
        cards=[],
        groups=[],
        resumes=[],
        docs=[],
        details=[],
        visuals=[],
        inline_references=[],
        lookup_terms={},
        preferences={},
    )


def key(row):
    return row.get("card_id") if "card_id" in row and "id" not in row else row.get("id")


def find(rows, uid):
    return next((row for row in rows if key(row) == uid), None)


class CheckHTML(HTMLParser):
    def handle_starttag(self, tag, attrs):
        require(
            tag
            in "p ul ol li b i em strong code br h1 h2 h3 h4 h5 blockquote pre span div a table tr th td tbody thead tfoot sup sub details summary hr mark small img".split(),
            "不允许的正文标签 " + tag,
        )
        for name, value in attrs:
            require(
                name in ("title", "class", "colspan", "rowspan", "alt")
                or name.startswith("data-")
                and name
                in (
                    "data-hint",
                    "data-ref-go",
                    "data-review-table",
                    "data-review-part",
                    "data-jump-card",
                    "data-jump-tab",
                    "data-evidence",
                )
                or name == "href"
                and value
                and value.startswith("#")
                or name == "src"
                and value
                and value.startswith("data:image/")
                and value.split(";")[0] in ("data:image/png", "data:image/jpeg", "data:image/webp"),
                "不支持的 HTML 属性 " + name,
            )

    def handle_endtag(self, tag):
        require(tag not in ("script", "style", "iframe"), "无效正文")


def safe(obj):
    if isinstance(obj, list):
        for v in obj:
            safe(v)
    elif isinstance(obj, dict):
        for k, v in obj.items():
            require(k not in ("__proto__", "constructor", "prototype"), "不允许的字段")
            if k in ("src", "url") and v:
                require(
                    isinstance(v, str) and re.match(r"^(#|data:image/(png|jpeg|webp);base64,)", v),
                    "图片需为嵌入的本机图片",
                )
            safe(v)
    elif isinstance(obj, str):
        require(
            not re.search(
                r"(?:/(?:Users|home|private)/|file:/{2}|[A-Za-z]:\\Users\\|#key=[\w-]{15})", obj
            ),
            "请移除个人路径或本机访问链接。",
        )
        if "<" in obj:
            check = CheckHTML()
            check.feed(obj)
            check.close()


def inline(text):
    s = esc(text)
    s = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    return re.sub(
        r"\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]",
        lambda m: '<span data-hint="' + (m[2] or m[1]).strip() + '">' + m[1].strip() + "</span>",
        s,
    )


def body(text):
    """The same paragraph and nested list notation as the desktop draft editor."""
    out, stack, ps = [], [], []

    def close():
        out.append("</li></" + stack.pop()[1] + ">")

    def flush():
        while stack:
            close()
        if ps:
            out.append("<p>" + "<br>".join(ps) + "</p>")
            ps.clear()

    for line in text.splitlines():
        line = line.replace("\t", "  ")
        m = re.match(r"^( *)(?:([-*•])|\d+[.)])\s+(.+)$", line)
        if m:
            if ps:
                flush()
            indent = len(m[1])
            tag = "ul" if m[2] else "ol"
            while stack and stack[-1][0] > indent:
                close()
            if stack and stack[-1][0] == indent and tag != stack[-1][1]:
                close()
            if not stack or stack[-1][0] < indent:
                stack.append((indent, tag))
                out.append("<" + tag + ">")
            else:
                out.append("</li>")
            out.append("<li>" + inline(m[3].strip()))
        else:
            if stack or not line.strip():
                flush()
            if line.strip().startswith(">"):
                flush()
                out.append('<p class="note-line">' + inline(line.strip()[1:].strip()) + "</p>")
            elif line.strip():
                ps.append(inline(line.strip()))
    flush()
    return "".join(out)


def table(rows):
    require(rows and all(len(r) == len(rows[0]) for r in rows), "表格列数不一致。")

    def tr(r, tag):
        return (
            "<tr>"
            + "".join("<" + tag + ">" + esc(str(cell)) + "</" + tag + ">" for cell in r)
            + "</tr>"
        )

    return (
        '<div class="tbl-wrap"><table><thead>'
        + tr(rows[0], "th")
        + "</thead><tbody>"
        + "".join(tr(r, "td") for r in rows[1:])
        + "</tbody></table></div>"
    )


def role_rows(node, at, *, accept_text=False):
    """Accept a shorthand only on input. Never rewrite a version already under review."""
    roles = node.get("role_points", [])
    name = at + ".role_points"
    example = '例如 [{"label":"分工","text":"我负责改通知规则，店员核对到店名单。"}]。'
    require(isinstance(roles, list), name + " 应为数组。" + example)
    for index, role in enumerate(roles):
        field = f"{name}[{index}]"
        if isinstance(role, str) and accept_text:
            role = roles[index] = {"label": "职责", "text": role}
        require(isinstance(role, dict), field + " 需要一条分工记录。" + example)
        require(isinstance(role.get("text"), str) and role["text"].strip(),
                field + ".text 需要填写职责原文。" + example)
        require("label" not in role or isinstance(role["label"], str),
                field + ".label 应为文字，也可以省略。")
    return roles


def convert(node, at="record"):
    require(isinstance(node, dict), at + " 应为包含字段的对象，请核对记录示例。")
    if "role_points" in node:
        role_rows(node, at, accept_text=True)
    if "body" in node:
        require("body_html" not in node, at + " 正文只选 body 或 body_html 一种。")
        require(isinstance(node["body"], str), at + ".body 应为文字，多段之间用换行分隔。")
        node["body_html"] = body(node.pop("body"))
    if "table" in node:
        require(isinstance(node["table"], list) and all(isinstance(r, list) for r in node["table"]),
                at + ".table 应为二维数组，首行为表头。")
        node["table_html"] = table(node.pop("table"))
    require(isinstance(node.get("hints", {}), dict), at + ".hints 应为按词条名组织的对象。")
    for k, h in list(node.get("hints", {}).items()):
        if isinstance(h, str):
            h = node["hints"][k] = {"title": k, "body": h}
        convert(h, f"{at}.hints.{k}")
    for field in ("tabs", "sections", "items", "pillars", "children", "tradeoffs", "outcomes"):
        children = node.get(field, [])
        require(isinstance(children, list), f"{at}.{field} 应为数组。")
        for index, row in enumerate(children):
            convert(row, f"{at}.{field}[{index}]")
    return node


def rows(card):
    for tab in card.get("tabs") or [card]:
        tid = tab.get("id", "root")
        for sec in contract._sections(tab):
            for row in [*sec.get("items", []), *sec.get("pillars", [])]:
                yield tid, sec, row, None
                for child in row.get("children", []):
                    yield tid, sec, child, row


def path(cid, tid, sec, row, pillar):
    def part(node):
        return contract._part(contract._row_id(node))

    return (
        f"card/{cid}/{tid}/{sec['id']}/" + (part(pillar) + "/child/" if pillar else "") + part(row)
    )


def resume(doc, cards):
    res = copy.deepcopy(doc)
    parts = []
    mapping = []
    for i, section in enumerate(doc.get("sections", [])):
        name = section["title"]
        anchor = "cv-" + doc["id"] + "-" + str(i)
        level = "h2" if section.get("chapter") else "h3"
        parts.append(f'<{level} id="{anchor}">' + esc(name) + f"</{level}>")
        mapping.append({"id": anchor, "title": name})
        if section.get("projects"):
            buttons = []
            for cid in section["projects"]:
                require(cid in cards, "简历关联了不存在的项目 " + cid)
                buttons.append(
                    '<button class="resume-jump" data-jump-card="'
                    + esc(cid)
                    + '">'
                    + esc(cards[cid]["title"])
                    + " ↗</button>"
                )
            parts.append('<div class="resume-jump-row">' + "".join(buttons) + "</div>")
        parts.append(body(section.get("body", "")))
    res["search_chunks"] = [
        {"anchor": m["id"], "title": m["title"], "text": m["title"] + " " + row.get("body", "")}
        for m, row in zip(mapping, doc["sections"])
    ]
    res["plain"] = "\n".join(chunk["text"] for chunk in res["search_chunks"])
    res.update(title=doc.get("title") or doc["label"], html="".join(parts), sections=mapping)
    return res


def clean_id(identifier):
    return re.sub(r"[^a-z0-9]+", "-", identifier.lower()).strip("-")


def faq_layer(lib):
    return {k: lib[k] for k in ("groups", "inline_references", "lookup_terms")}


def explain(workflow):
    """Four-stage visual with two parallel inputs, assembled results and deliverables."""
    stages = workflow["stages"]
    fields = workflow["fields"]
    require(
        len(stages) == 5
        and len(fields) == 2
        and all(len(r) == 2 for r in [*stages, *fields, *workflow["outputs"]]),
        "流程图需要总览、四步、两路输入和交付对象。",
    )

    def box(i, key):
        label, value = fields[i]
        return (
            '<div id="hw-'
            + key
            + '"><strong>'
            + esc(label)
            + "</strong><p>"
            + esc(value)
            + "</p></div>"
        )

    parts = "".join(
        f'<div id="hw-slot-{i}"><p>{esc(k)}</p><span id="hw-value-{i}">{esc(v)}</span></div>'
        for i, (k, v) in enumerate(fields)
    )
    targets = "".join(
        "<div><strong>" + esc(k) + "</strong><p>" + esc(v) + "</p></div>"
        for k, v in workflow["outputs"]
    )
    return (
        '<details id="handout-workflow"><summary>按步骤查看</summary><div id="hw-explainer">'
        '<div id="hw-controls"></div><p id="hw-note"></p><div id="hw-layout">'
        '<div id="hw-outline"><p id="hw-outline-label">需要核对的信息</p><div id="hw-course">'
        + parts
        + "</div></div>"
        '<div id="hw-process"><p id="hw-process-label">处理顺序</p>'
        '<div id="hw-input">'
        + esc(stages[1][1])
        + '</div><div id="hw-sources">'
        + box(0, "generated")
        + box(1, "selected")
        + "</div>"
        '<div id="hw-assembly">'
        + esc(stages[3][1])
        + '</div><div id="hw-publish">'
        + esc(stages[4][1])
        + "</div></div></div>"
        '<div id="hw-outputs"><p>交付给谁</p><div id="hw-output-grid">'
        + targets
        + "</div></div></div></details>"
    )


def compile_library(lib, version="sample"):
    safe(lib)
    data = copy.deepcopy(lib)
    for name in KINDS.values():
        ids = [key(row) for row in data[name]]
        require(
            len(ids) == len(set(ids)) and all(isinstance(i, str) and ID.fullmatch(i) for i in ids),
            name + " 编号重复或无效。",
        )
    cards = {c["card_id"]: c for c in data["cards"]}
    cvs = [resume(d, cards) for d in data["resumes"] if d.get("status", "active") == "active"]
    preferred = [r for r in cvs if r.get("default")]
    require(len(preferred) <= 1, "只能有一份默认简历。")
    default = (preferred or cvs or [dict(id="", title="暂无简历", html="")])[0]
    plan = contract.compile_study(faq_layer(data), cards, {r["id"] for r in cvs})
    sources = contract._sources(cards, {g["id"]: g for g in data["groups"]})
    require(all(v is not None for v in sources.values()), "存在无法区分的原文标识。")

    def check_references(x):
        for ref in x.get("references", []):
            target = ref.get("source") if isinstance(ref, dict) else ref
            require(target in sources, "找不到对应原文 " + str(target))

    orgs = {}
    docs = {d["id"]: d for d in data["docs"]}
    details = {d["id"]: d for d in data["details"]}
    visuals = {d["id"]: d for d in data["visuals"]}
    for doc in docs.values():
        doc["html"] = doc.get("body_html", "") + doc.get("table_html", "")
        doc.setdefault("tag", "关联底稿")
        doc.setdefault("sections", [])

    def attach(node):
        if "visual_keys" in node:
            node["visual_ids"] = list(
                dict.fromkeys([*node.get("visual_ids", []), *node["visual_keys"]])
            )
        if node.get("overview_detail_key"):
            item = details.get(node["overview_detail_key"])
            require(item, "找不到总览对应的详情。")
            node["overview_detail"] = dict(id=item["id"], title=item["title"])
        for image in node.get("image_refs", []):
            entry = visuals.get(image) if isinstance(image, str) else image
            require(entry and entry.get("src"), "未找到图片。")
            node.setdefault("images", []).append(
                {k: entry.get(k, entry.get("title", "")) for k in ["src", "alt", "caption"]}
            )
        for k, registry, prop in [
            ("doc_ids", docs, "attached_docs"),
            ("detail_keys", details, "details"),
            ("visual_ids", visuals, "visuals"),
        ]:
            records = []
            for id_ in node.get(k, []):
                require(id_ in registry, "找不到关联资料 " + id_)
                record = registry[id_]
                records.append(
                    {f: record[f] for f in ("id", "title", "kind", "key", "tag") if f in record}
                )
            if records:
                node[prop] = records

    for record in [*details.values(), *visuals.values()]:
        record["html"] = record.get("body_html", "") + record.get("table_html", "")
        if record.get("src"):
            record["html"] += (
                '<img src="' + esc(record["src"]) + '" alt="' + esc(record["title"]) + '">'
            )
        if record.get("workflow"):
            record["html"] += explain(record["workflow"])
            record["is_handout_workflow"] = True
        record.setdefault("kind", "图表")
    for i, c in enumerate(cards.values()):
        cid = c["card_id"]
        company = c.get("company") or "个人项目"
        co = orgs.setdefault(
            company,
            dict(
                id="org-" + str(len(orgs)),
                name=company,
                period=c.get("company_period", ""),
                default_open=not orgs,
                groups=[],
            ),
        )
        group = c.get("group", "项目经历")
        grp = next((g for g in co["groups"] if g["title"] == group), None)
        if not grp:
            grp = dict(
                id=co["id"] + "-" + str(len(co["groups"])), title=group, default_open=True, cards=[]
            )
            co["groups"].append(grp)
        code = c.get("code") or str(i + 1).zfill(2)
        grp["cards"].append(
            dict(
                id=cid, short=c.get("short", c["title"]), code=code, subgroup=c.get("subgroup", "")
            )
        )
        c.update(
            company_id=co["id"],
            company=company,
            group_id=grp["id"],
            layout="tabbed" if c.get("tabs") else "sections",
        )
        c.setdefault("kicker", group + " · " + code)
        c.setdefault("period", "")
        c.setdefault("lead", "")
        c.setdefault("faq_refs", [])
        c.setdefault("detail_ids", [])
        c.setdefault("visual_ids", [])
        attach(c)
        tab_ids = [t["id"] for t in c.get("tabs", [])]
        require(
            len(set(tab_ids)) == len(tab_ids) and all(ID.fullmatch(t) for t in tab_ids),
            "项目页签编号重复或格式错误。",
        )
        for node in c.get("flow_bar", {}).get("nodes", []):
            for owner in node.get("owners", []):
                require(owner["card_id"] in tab_ids, "流程节点不在该项目中。")
        for role in role_rows(c, cid):
            role.setdefault("label", "职责")
        for tab_index, tab in enumerate(c.get("tabs") or [c]):
            if tab is not c:
                attach(tab)
                tab.setdefault("short", tab.get("title", tab["id"]))
                for role in role_rows(tab, f"{cid}.tabs[{tab_index}]"):
                    role.setdefault("label", "职责")
            secs = contract._sections(tab)
            require(
                bool(secs) and len({s["id"] for s in secs}) == len(secs),
                "项目或阶段页缺少有效章节。",
            )
            for section in secs:
                attach(section)
        for _, _, r, _ in rows(c):
            attach(r)
            check_references(r)
            c["detail_ids"] += [x for x in r.get("detail_keys", []) if x not in c["detail_ids"]]
    common = topics = 0
    for g in data["groups"]:
        g.setdefault("kind", "faq")
        g.setdefault("short", g["title"])
        for item in g["items"]:
            attach(item)
            check_references(item)
            for row in item.get("children", []):
                attach(row)
                check_references(row)
            if g.get("kind") == "topic":
                topics += 1
            else:
                common += 1
            related = item.get("card_ids", [])
            if "review_card" in item:
                related = list(
                    dict.fromkeys(
                        [
                            *related,
                            item["review_card"],
                            *[t["card"] for t in item.get("review_pages", [])],
                        ]
                    )
                )
                item["card_ids"] = related
            for raw in related:
                cid, _, tid = raw.partition("/tab/")
                if tid:
                    require(find(cards[cid].get("tabs", []), tid), "问答关联了不存在的页签。")
                require(cid in cards, "问题关联了不存在的项目 " + cid)
                cards[cid]["faq_refs"].append(
                    {"group_id": g["id"], "id": item["id"], "title": item["title"]}
                )
    for c in cards.values():
        c["faq_count"] = len(c["faq_refs"])
    for k in [
        "career",
        "comparePeriod",
        "keywords",
        "mentionedProjects",
        "projectLabels",
        "projectFamilies",
        "resumeEquivalents",
        "also",
        "related",
    ]:
        if k in lib["preferences"]:
            plan[k] = lib["preferences"][k]
    index = []

    def plain(node):
        if isinstance(node, list):
            return " ".join(map(plain, node))
        if isinstance(node, dict):
            return " ".join(
                plain(v)
                for k, v in node.items()
                if k
                not in (
                    "id",
                    "src",
                    "url",
                    "source",
                    "references",
                    "doc_ids",
                    "visual_ids",
                    "attached_docs",
                )
            )
        return html.unescape(re.sub("<[^>]+>", " ", node)) if isinstance(node, str) else ""

    for cid, c in cards.items():
        for tab in c.get("tabs") or [c]:
            tid = tab.get("id", "root")
            index.append(
                dict(
                    kind="card",
                    card_id=cid,
                    tab_id=tid,
                    kicker=c["kicker"],
                    title=c["title"],
                    text=plain(tab),
                )
            )
            for detail_id in c["detail_ids"]:
                d = details[detail_id]
                index.append(
                    dict(
                        kind="detail",
                        card_id=cid,
                        tab_id=tid,
                        detail_id=detail_id,
                        title=d["title"],
                        text=plain(d),
                    )
                )
    for g in data["groups"]:
        for i, q in enumerate(g["items"]):
            index.append(
                dict(
                    kind="faq",
                    group_id=g["id"],
                    group_title=g["title"],
                    faq_id=q["id"],
                    title=q["title"],
                    num=q.get("num", str(i + 1)),
                    text=plain(q),
                )
            )
    for cv in cvs:
        index.extend(dict(kind="resume", resume_id=cv["id"], **x) for x in cv["search_chunks"])
    return dict(
        version="1",
        built_at=str(version),
        study=plan,
        sidebar_companies=list(orgs.values()),
        cards=data["cards"],
        card_aliases={},
        faq=dict(
            groups=data["groups"], total_count=common + topics, faq_count=common, topic_count=topics
        ),
        details=details,
        visuals=visuals,
        trial_flow=data["preferences"].get("flow_bar"),
        resume=default,
        resumes=cvs,
        default_resume_id=default["id"],
        hot_search_groups=[],
        docs_meta=list(docs.values()),
        search_index=index,
    )


def document_hits(data, term):
    hits = []
    if not term.strip():
        return hits
    # Keep numeric matches consistent with the reader, including a later
    # exact match when the first occurrence is just part of a larger rate.
    before = r"(?<![\d.])" if term[0].isdigit() else ""
    after = r"(?![\d.])" if before and term[-1].isdigit() else ""
    pattern = re.compile(before + re.escape(term) + after, re.IGNORECASE)
    seen = set()
    for card in data["cards"]:
        for tab in card.get("tabs") or [card]:
            attached = [*card.get("doc_ids", []), *tab.get("doc_ids", [])]
            for tid, _, r, _ in rows(card):
                if tid == tab.get("id", "root"):
                    attached.extend(r.get("doc_ids", []))
            for uid in attached:
                if uid in seen:
                    continue
                seen.add(uid)
                doc = find(data["docs"], uid)
                if not doc:
                    continue
                text = (
                    doc["title"]
                    + " "
                    + html.unescape(
                        re.sub("<[^>]+>", " ", doc.get("body_html", "") + doc.get("table_html", ""))
                    )
                )
                match = pattern.search(text)
                if match:
                    ix = match.start()
                    hits.append(
                        dict(
                            doc_id=uid,
                            tag=doc.get("tag", "工作底稿"),
                            title=doc["title"],
                            snippet=text[max(0, ix - 30) : ix + 65],
                            card_id=card["card_id"],
                            tab_id=tab.get("id", "root"),
                        )
                    )
    return hits


def migrate(old):
    lib = empty()
    paths = {}
    for p in old["projects"]:
        cid = p["id"]
        card = {
            k: p[k]
            for k in ("title", "period", "company", "group", "subgroup", "code", "sections", "tabs")
            if p.get(k)
        }
        card = copy.deepcopy(card)
        card["card_id"] = cid
        card["source"] = esc(p["source"])
        if not card.get("title"):
            card["title"] = p["source"].splitlines()[0][:48] or "项目经历"
        root = card.pop("sections", [])
        if not root and not card.get("tabs"):
            root = [
                {"id": k, "label": label, "overview": p[k]}
                for k, label in [
                    ("goal", "业务背景与目标"),
                    ("role", "我负责什么"),
                    ("decision", "方案取舍"),
                    ("result", "成果与当前阶段"),
                ]
                if p.get(k)
            ]
            if not root:
                root = [dict(id="background", label="项目原文", overview=p["source"])]
        if card.get("tabs"):
            if root:
                card["tabs"].insert(0, dict(id="overview", label="总览", sections=root))
            for page in card["tabs"]:
                page["title"] = page.get("label") or page["id"]
        else:
            card["sections"] = root
        card["doc_ids"] = []
        for d in [dict(id="source", title="项目原文", body=p["source"]), *p.get("docs", [])]:
            doc = copy.deepcopy(d)
            doc["id"] = cid + "-" + doc["id"]
            card["doc_ids"].append(doc["id"])
            lib["docs"].append(convert(doc))
        for tid, sec, row, parent in rows(card):
            if "sources" in row:
                row["doc_ids"] = [cid + "-" + v for v in row.pop("sources")]
            paths[cid + "/" + row["id"]] = (
                path(cid, tid, sec, row, parent),
                tid,
                sec["id"],
                (parent or row)["id"],
            )
        lib["cards"].append(convert(card))

    def refs(cid, arr):
        return [
            {"source": paths[r if "/" in r else cid + "/" + r][0], "part": "full"}
            for r in arr
            if (r if "/" in r else cid + "/" + r) in paths
        ]

    for c in lib["cards"]:
        for _, _, r, _ in rows(c):
            if r.get("refs"):
                r["references"] = refs(c["card_id"], r.pop("refs"))
    if old.get("faqs"):
        items = [
            dict(
                id=f["id"],
                num="Q" + str(i + 1),
                title=f["title"],
                cue=f.get("cue") or f.get("body", "")[:50],
                body_html=body(f.get("body", "")),
                references=refs("", f.get("refs", [])),
                card_ids=list({v.split("/")[0] for v in f.get("refs", [])}),
            )
            for i, f in enumerate(old["faqs"])
        ]
        lib["groups"].append(dict(id="common", kind="faq", title="常见问题", items=items))
    for s in old["sessions"]:
        sid = clean_id(s["id"])
        gid = "case-" + sid
        cv = "cv-" + sid
        members = [e for e in s["entries"] if e["main"]]
        if not members:
            continue
        lib["resumes"].append(
            dict(
                id=cv,
                label=s["title"] + " · 参考",
                sections=[dict(title="项目经历", chapter=True)]
                + [
                    dict(
                        title=find(lib["cards"], e["id"])["title"],
                        projects=[e["id"]],
                        body=find(old["projects"], e["id"])["source"],
                    )
                    for e in s["entries"]
                ],
            )
        )
        items = []
        for n, e in enumerate(members):
            cid = e["id"]
            card = find(lib["cards"], cid)
            it = dict(
                id=sid + "-item-" + str(n),
                num=str(n + 1).zfill(2),
                title=card["title"],
                review_card=cid,
                children=[],
                card_ids=[cid],
            )
            for j, q in enumerate(e.get("followups", [])):
                loc = paths.get(cid + "/" + q["at"])
                if not loc:
                    continue
                ref, tid, section, top = loc
                r = dict(
                    id=it["id"] + "-q-" + str(j),
                    num="Q" + str(j + 1),
                    title=q["q"],
                    review_tab=tid,
                    review_section=section,
                    references=refs(cid, [q["at"], *q.get("refs", [])]),
                )
                if q.get("a"):
                    r.update(review_after=top, cue=q["a"].split("。")[0], body_html=body(q["a"]))
                else:
                    r["review_source_only"] = True
                it["children"].append(r)
            items.append(it)
        labels = s["title"].split(" · ")
        meta = dict(
            id=sid,
            name=labels[0],
            role=labels[1] if len(labels) > 1 else "岗位面试",
            round=labels[2] if len(labels) > 2 else "",
            resume=cv,
            brief=dict(
                heading="岗位与准备方向",
                context=s["jd"],
                focus=[[items[0]["id"], s["focus"]]] if s.get("focus") else [],
            ),
        )
        lib["groups"].append(
            dict(id=gid, title=s["title"], kind="topic", prep_plan=meta, items=items)
        )
    return lib
