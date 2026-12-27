"""Shared project sections, evidence and questions. All identifiers survive title edits."""

import re
import secrets

META = ("company", "period", "group", "subgroup", "code")
ROOTS = ("sections", "tabs", "docs")
CHILDREN = {"tabs": ("sections",), "sections": ("pillars", "items"), "pillars": ("children",)}
TEXT = {
    "tabs": ("label", "overview"),
    "sections": ("label", "kind", "overview"),
    "pillars": ("title", "num", "goal", "cue", "body", "mode"),
    "items": ("title", "num", "cue", "body", "mode"),
    "children": ("title", "num", "cue", "body", "mode"),
    "docs": ("title", "body", "file"),
    "faqs": ("title", "category", "cue", "body"),
    "followups": ("q", "at", "a", "gap"),
}
EXTRAS = {
    "children": ("hints", "refs", "sources"),
    "items": ("hints", "refs", "sources"),
    "pillars": ("hints", "refs", "sources"),
    "faqs": ("refs",),
    "followups": ("refs",),
    "docs": ("table",),
}
ID = re.compile(r"[a-z0-9][a-z0-9_-]{0,79}")
HINT = re.compile(r"\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]")


def check(ok, message):
    if not ok:
        raise ValueError(message)


def fields(kind):
    return TEXT[kind] + EXTRAS.get(kind, ())


def validate_value(kind, key, value):
    if key in TEXT[kind]:
        check(isinstance(value, str), f"{key} 应为文字。")
    elif key == "hints":
        check(
            isinstance(value, dict)
            and all(isinstance(v, str) and v.strip() for v in value.values()),
            "hints 应为词条和对应的解释。",
        )
    elif key == "table":
        check(
            isinstance(value, list)
            and value
            and isinstance(value[0], list)
            and value[0]
            and all(
                isinstance(row, list)
                and len(row) == len(value[0])
                and all(isinstance(x, str) for x in row)
                for row in value
            ),
            "表格请按等长的行填写，各格为文字，第一行为表头。",
        )
    else:
        check(
            isinstance(value, list) and all(isinstance(x, str) and x for x in value),
            f"{key} 需要一组编号。",
        )


def keyed(rows, kind):
    check(isinstance(rows, list), kind + " 应为列表。")
    result = {}
    for r in rows:
        check(
            isinstance(r, dict) and isinstance(r.get("id"), str) and ID.fullmatch(r["id"]),
            kind + " 需要稳定的英文小写编号 id，可含数字和短横线。",
        )
        key = r["id"]
        check(key not in result, kind + " 重复编号 " + key)
        result[key] = r
    return result


def validate_node(r, kind):
    names = set(fields(kind))
    check(
        set(r) <= names | set(CHILDREN.get(kind, ())) | {"id", "pending", "protected"},
        kind + " 包含未知字段。",
    )
    for k in names & r.keys():
        validate_value(kind, k, r[k])
    pending = r.get("pending", {})
    check(isinstance(pending, dict) and set(pending) <= names, "无效的待审变更。")
    for k, v in pending.items():
        validate_value(kind, k, v)
    check(
        isinstance(r.get("protected", []), list)
        and all(k in names for k in r.get("protected", [])),
        "保护字段无效。",
    )
    label = "q" if kind == "followups" else "label" if kind in ("tabs", "sections") else "title"
    check(r.get(label, "").strip(), f"{r['id']} 缺少 {label}。")
    if kind == "sections":
        check(not (r.get("pillars") and r.get("items")), "一个章节请选择 pillars 或 items。")
        check(r.get("overview") or r.get("pillars") or r.get("items"), "空章节请暂缓写入。")
    if kind == "tabs":
        check(r.get("sections"), "阶段页缺少章节。")
    if kind in ("items", "children", "pillars"):
        check(
            r.get("body") or r.get("children") or r.get("refs"),
            f"{r['id']} 需要展开正文、引用或子项。",
        )
        if r.get("children"):
            check(
                not any(r.get(k) for k in ["body", "cue", "hints", "sources", "refs"]),
                "有子项的工作主干请只写 title、num、goal 和 children。",
            )
        else:
            check(not r.get("goal"), "没有子项的主干请使用 cue 和 body。")
        tags = {(m[1] or m[0]).strip().strip("*") for m in HINT.findall(r.get("body", ""))}
        check(
            tags == set(r.get("hints", {})), f"{r['id']} 正文的 [[词|键]] 和 hints 需要逐一对应。"
        )
    if kind == "docs":
        check(r.get("body") or r.get("table") or r.get("file"), "底稿缺少原文、表格或原件编号。")
        if r.get("file"):
            check(re.fullmatch("[a-f0-9]{24}", r["file"]), "原件请用材料箱编号。")
    if kind == "faqs":
        check(r.get("body") or r.get("refs"), "常见问题需要答法或原文引用。")


def walk(obj, kinds=ROOTS):
    for kind in kinds:
        for row in keyed(obj.get(kind, []), kind).values():
            validate_node(row, kind)
            yield kind, row
            yield from walk(row, CHILDREN.get(kind, ()))


def validate(d):
    known = set()
    links = []
    for p in d["projects"]:
        for k in META:
            check(isinstance(p.get(k, ""), str), f"{k} 请用文字。")
        docs = keyed(p.get("docs", []), "docs")
        for kind, r in walk(p):
            path = p["id"] + "/" + r["id"]
            check(path not in known, "项目内编号重复 " + path)
            known.add(path)
            for doc in r.get("sources", []):
                check(doc in docs, "找不到底稿 " + doc)
            for ref in r.get("refs", []):
                address = ref if "/" in ref else p["id"] + "/" + ref
                check(address != path, "不能引用自身。")
                links.append(address)
    for s in d["sessions"]:
        for entry in s["entries"]:
            for _, q in walk(entry, ("followups",)):
                check(
                    q.get("at") and entry["id"] + "/" + q["at"] in known,
                    "追问须指向本项目的实际段落。",
                )
                links.extend(v if "/" in v else entry["id"] + "/" + v for v in q.get("refs", []))
    for _, r in walk(d, ("faqs",)):
        links.extend(r.get("refs", []))
    for ref in links:
        check(ref in known, "引用的原文不存在：" + ref)


def merge(obj, patch, kinds=ROOTS):
    """Patch by ID. Never remove siblings or replace an existing nonempty field."""
    changes, pending = [], []
    for kind in kinds:
        if kind not in patch:
            continue
        new = keyed(patch[kind], kind)
        old = keyed(obj.setdefault(kind, []), kind)
        for key, node in new.items():
            check(
                set(node) <= set(fields(kind)) | set(CHILDREN.get(kind, ())) | {"id"},
                "不接受未定义字段或直接修改保护信息。",
            )
            if key not in old:
                old[key] = {"id": key}
                obj[kind].append(old[key])
            row = old[key]
            for k in fields(kind):
                if k not in node or node[k] == row.get(k):
                    continue
                validate_value(kind, k, node[k])
                value = node[k]
                if not value:
                    continue
                if row.get(k) or k in row.get("protected", []):
                    proposals = row.setdefault("pending", {})
                    check(
                        k not in proposals or proposals[k] == value,
                        "同一位置已有修改建议，请先在工作台处理。",
                    )
                    proposals[k] = value
                    pending.append(key + "." + k)
                else:
                    row[k] = value
                    changes.append(key + "." + k)
            nested, waiting = merge(row, node, CHILDREN.get(kind, ()))
            changes.extend(nested)
            pending.extend(waiting)
    return changes, pending


def faq(d, patch):
    r = dict(patch)
    if not r.get("id"):
        existing = next((f for f in d.get("faqs", []) if f.get("title") == r.get("title")), None)
        r["id"] = existing["id"] if existing else secrets.token_hex(8)
    changes, waiting = merge(d, {"faqs": [r]}, ("faqs",))
    return dict(faq=r["id"], changed=changes, pending=waiting)
