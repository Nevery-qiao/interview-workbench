"""Native workbench. Separate discussion, exact manual drafts, review packets and publication."""

from __future__ import annotations

import json
import re
import secrets
from copy import deepcopy
from datetime import datetime, timezone
from pathlib import Path

from . import library as L
from . import lint_card as lint
from .store import connection, require

RULES = lint.load_banned_rules()
STEPS = ("业务和岗位", "需要证明的能力", "经历与证据", "首问和追问", "本场优先级")
digest = lint.compute_card_sha256


def stamp():
    return datetime.now(timezone.utc).isoformat()


def dump(obj):
    return json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(",", ":"))


def new_vault(lib):
    return dict(
        format=4,
        revision=0,
        library=lib,
        drafts={},
        ledgers={},
        outlines={},
        proposals={},
        locks={},
        frozen={},
        history=[],
        unpublished={},
    )


def upgrade(old):
    lib = L.migrate(old)
    L.compile_library(lib)
    v = new_vault(lib)
    if (
        old["projects"]
        or old["sessions"]
        or old.get("faqs")
        or any(old.get("draft", {}).values())
        or old.get("pending")
    ):
        v["legacy"] = old
    for session in old["sessions"]:
        sid = session["id"]
        v["ledgers"][sid] = dict(
            title=session["title"],
            jd=session.get("jd", ""),
            resume=session.get("resume", ""),
            steps=[],
            modules={},
            practice=[entry for x in session["entries"] for entry in x.get("history", [])],
            feedback=session.get("recap", ""),
            legacy=session,
        )
        for e in session["entries"]:
            note = "\n".join(
                filter(
                    None,
                    [
                        session.get("focus", ""),
                        e.get("current", ""),
                        e.get("answer", ""),
                        e.get("gap", ""),
                        *e.get("questions", []),
                    ],
                )
            )
            if note:
                v["ledgers"][sid]["modules"][e["id"]] = {"status": "旧版记录", "note": note}
    for p in old["projects"]:
        for f in p.get("protected", []):
            if f in ("role", "goal", "decision", "result"):
                k = p["id"] + "::root::" + f + "::overview::overview"
                lock(v, k, optional=True)
            elif f == "title":
                lock(v, p["id"] + "::root::_header::title::title", optional=True)
    return v


def init(home):
    with connection(home) as db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("CREATE TABLE IF NOT EXISTS workbench(id INTEGER PRIMARY KEY, data TEXT)")
        db.execute(
            "CREATE TABLE IF NOT EXISTS snapshots(id INTEGER PRIMARY KEY, time TEXT, data TEXT)"
        )
        if not db.execute("SELECT 1 FROM workbench").fetchone():
            old = json.loads(db.execute("SELECT body FROM notebook WHERE id=1").fetchone()[0])
            vault = upgrade(old)
            db.execute("INSERT INTO workbench VALUES (1,?)", (dump(vault),))


def read(home):
    with connection(home) as db:
        return json.loads(db.execute("SELECT data FROM workbench WHERE id=1").fetchone()[0])


def transaction(home, operation):
    with connection(home) as db:
        db.execute("BEGIN IMMEDIATE")
        raw = db.execute("SELECT data FROM workbench WHERE id=1").fetchone()[0]
        v = json.loads(raw)
        before = v["revision"]
        result = operation(v)
        if before != v["revision"]:
            db.execute("INSERT INTO snapshots(time,data) VALUES(?,?)", (stamp(), raw))
        db.execute("UPDATE workbench SET data=? WHERE id=1", (dump(v),))
        for item in result.pop("_consume", []):
            require(
                db.execute("UPDATE materials SET done=1 WHERE id=?", (item,)).rowcount == 1,
                "找不到对应的材料编号。",
            )
        return result


def record(v, action, who, **kw):
    v["history"].append(dict(time=stamp(), action=action, actor=who, **kw))


def owner(text):
    require(
        isinstance(text, str) and len(text.strip()) >= 2, "请提供本轮用户原话，不能代替本人授权。"
    )
    return text.strip()


def mapping(lib):
    return {c["card_id"]: c for c in lib["cards"]}


def public_read(v):
    return dict(
        revision=v["revision"],
        **{
            k: [
                {"id": L.key(c), "title": c.get("title") or c.get("label")} for c in v["library"][k]
            ]
            for k in L.KINDS.values()
        },
        sessions=[
            dict(
                id=plan["id"],
                group=group["id"],
                name=plan["name"],
                role=plan["role"],
                round=plan.get("round", ""),
                has_ledger=plan["id"] in v["ledgers"],
            )
            for group in v["library"]["groups"]
            if (plan := group.get("prep_plan"))
        ],
        ledgers=list(v["ledgers"]),
        drafts=list(v["drafts"]),
        frozen=list(v["frozen"]),
        proposals={
            k: t["status"]
            for k, t in v["proposals"].items()
            if t["status"] not in ("published", "discarded")
        },
    )


def target(lib, key):
    """Resolve the original stable editable-path contract without interpreting a filesystem path."""
    cid, tid, sid, slot = key.split("::")
    if cid == "faq":
        group = L.find(lib["groups"], tid)
        require(group and slot.startswith("q:"), "找不到对应专题。")
        name, _, child = slot[2:].partition(":c:")
        row = L.find(group["items"], name)
        require(row, "找不到问题。")
        if child:
            row = L.find(row["children"], child)
    else:
        card = mapping(lib).get(cid)
        require(card, "项目不存在。")
        tab = card if tid == "root" else L.find(card.get("tabs", []), tid)
        require(tab, "项目页签不存在。")
        if sid in ("_tab", "_header"):
            row = tab
            if slot.startswith("role_point:"):
                row = tab["role_points"][int(slot.split(":")[1])]
        else:
            sec = next((s for s in L.contract._sections(tab) if s["id"] == sid), None)
            require(sec, "找不到项目章节。")
            row = sec
            if slot != "overview":
                fields = slot.split(":")
                for f, idx in zip(fields[::2], fields[1::2]):
                    row = row[{"item": "items", "pillar": "pillars", "child": "children"}[f]][
                        int(idx)
                    ]
    require(row is not None, "草稿关联的原文已改变。")
    return row


def location(lib, path):
    parts = path.split("::")
    row = target(lib, "::".join(parts[:4]))
    if len(parts) == 7 and parts[4] == "hint":
        row = row["hints"][parts[5]]
    else:
        require(len(parts) == 5, "字段路径格式不正确。")
    require(
        parts[-1]
        in ("title", "lead", "period", "overview", "cue", "goal", "text", "body_html", "intro"),
        "字段不可锁定。",
    )
    return row, parts[-1]


def lock(v, k, optional=False):
    try:
        row, field = location(v["library"], k)
        require(field in row, "字段不存在。")
    except (ValueError, IndexError, KeyError):
        if optional:
            return
        raise
    v["locks"][k] = dict(card_id=k.split("::")[0], locked_value=row[field], when=stamp())


def protected(v, lib):
    for key, meta in v["locks"].items():
        row, name = location(lib, key)
        require(
            name in row and row[name] == meta["locked_value"],
            "定稿原句已上锁，需本人明确授权解锁：" + key,
        )
    for key, meta in v["frozen"].items():
        obj = next((x for x in lib[meta["collection"]] if L.key(x) == key), None)
        require(obj and digest(obj) == meta["hash"], "已冻结，须先由维护者按用户授权解冻：" + key)


def save_draft(v, entry):
    key = entry["key"]
    require(len(key) < 250, "草稿编号过长。")
    require(
        entry.get("revision") == v["revision"], "当前页面已过期，请保存输入后重新打开对应原文。"
    )
    require(
        entry.get("base") == v["drafts"].get(key, {}).get("token"),
        "另一个窗口已更新此草稿。请保留当前输入并重新核对。",
    )
    row = target(v["library"], key)
    fields = {}
    for k, pair in entry.get("fields", {}).items():
        before, after = pair.get("before", ""), pair.get("after", "")
        require(
            isinstance(after, str) and isinstance(before, str), "草稿须逐字提供原文和改后文字。"
        )
        if before == after:
            continue
        name = k.split("::")[-1]
        require(
            name in ("title", "cue", "goal", "lead", "body_text", "overview"), "不支持的草稿字段。"
        )
        require(
            "::" not in k
            or (k.startswith("hint::") and k.count("::") == 2 and name in ("title", "body_text")),
            "草稿字段格式不正确。",
        )
        if name in ("cue", "title", "goal", "overview") and "::" not in k and k in row:
            require(before == row[k], "原文已更新，重新核对后再保存。")
        fields[k] = {"before": before, "after": after}
    if not fields and not entry.get("note"):
        v["drafts"].pop(key, None)
        return {"edit": None}
    clean = {
        k: entry.get(k, "")
        for k in (
            "card_id",
            "tab_id",
            "section_id",
            "key",
            "card_title",
            "tab_label",
            "section_label",
            "target_label",
            "target_type",
            "note",
        )
    }
    clean.update(
        fields=fields, token=secrets.token_hex(8), source_hash=digest(row), updated_at=stamp()
    )
    v["drafts"][key] = clean
    return {"edit": clean}


def apply_draft(v, lib, k):
    draft = v["drafts"].get(k)
    require(draft and draft["fields"], "草稿不存在或只有批注。")
    row = target(lib, k)
    require(digest(row) == draft["source_hash"], "草稿对应原文已变，先与当前原文核对。")
    locks = []
    for key, pair in draft["fields"].items():
        dest = row
        if key.startswith("hint::"):
            _, word, name = key.split("::")
            dest = row.setdefault("hints", {}).setdefault(word, {"title": word})
        else:
            name = key
        if name == "body_text":
            name = "body_html"
        if name == "cue" and "intro" in dest and "cue" not in dest:
            name = "intro"
        dest[name] = L.body(pair["after"]) if name == "body_html" else pair["after"]
        locks.append(
            k + "::" + key.replace("body_text", "body_html") if name != "intro" else k + "::intro"
        )
    return locks


def work(v, p):
    sid = p["id"]
    require(L.ID.fullmatch(sid), "请用稳定的场次编号。")
    ledger = v["ledgers"].setdefault(
        sid, dict(title=p.get("title", sid), steps=[], modules={}, practice=[], feedback="")
    )
    for name in ("company", "role", "round", "title", "resume", "interviewer", "time_budget", "jd"):
        if name in p:
            ledger[name] = p[name]
    if "step" in p:
        n = p["step"]
        require(type(n) is int and 1 <= n <= 5, "步骤编号应为 1 至 5。")
        steps = ledger["steps"]
        if p.get("skip"):
            quoted = owner(p["skip"])
            while len(steps) < n - 1:
                steps.append(
                    dict(label=STEPS[len(steps)], conclusion="依本人要求跳过", skip=quoted)
                )
            if n > 1 and not steps[n - 2].get("confirmed"):
                steps[n - 2]["skip"] = quoted
        require(n <= len(steps) + 1, "请先记录上一项，已获准跳步时写明原话。")
        require(
            n == 1 or steps[n - 2].get("confirmed") or p.get("skip"),
            "上一项尚未确认，先听本人的意见。",
        )
        value = {
            "label": STEPS[n - 1],
            "conclusion": p["conclusion"],
            "open": p.get("open", ""),
            "evidence": p.get("evidence", []),
        }
        if p.get("confirmed"):
            value["confirmed"] = owner(p["confirmed"])
        if p.get("skip"):
            value["proceeded_by"] = owner(p["skip"])
        if n <= len(steps):
            if steps[n - 1] != value:
                if any(
                    steps[n - 1].get(k) != value.get(k) for k in ("conclusion", "evidence", "open")
                ):
                    for later in steps[n:]:
                        if later.get("confirmed"):
                            later["previous_confirmation"] = later.pop("confirmed")
                ledger.setdefault("amendments", []).append(
                    dict(step=n, previous=steps[n - 1], time=stamp())
                )
            steps[n - 1] = value
        else:
            steps.append(value)
    for key, item in p.get("modules", {}).items():
        require(item["status"] in ("待讨论", "已聊透", "已落台"), "模块状态不正确。")
        require(item["status"] != "已落台", "落台由发布结果记录。")
        if item["status"] == "已聊透":
            owner(item.get("confirmed"))
        ledger["modules"].setdefault(key, {}).update(item)
    if "practice" in p:
        a = p["practice"]
        require(
            a.get("q", "").strip() and a.get("a", "").strip() and a.get("actual") is True,
            "试讲须有本人实际作答。",
        )
        if a not in ledger["practice"]:
            ledger["practice"].append(a)
    if "feedback" in p:
        ledger["feedback"] = p["feedback"]
    report(ledger)
    ledger["updated"] = stamp()
    return ledger


def blocks(card):
    out = {}
    for t in card.get("tabs") or [card]:
        tid = t.get("id", "root")
        for sec in L.contract._sections(t):
            out[tid + "/" + sec["id"]] = sec
    return out


def shape(card):
    return [
        (
            k,
            [
                (
                    L.contract._row_id(item),
                    [L.contract._row_id(child) for child in item.get("children", [])],
                )
                for item in [*s.get("items", []), *s.get("pillars", [])]
            ],
        )
        for k, s in blocks(card).items()
    ]


def select_blocks(v, c):
    if c["kind"] != "project":
        return None
    old = mapping(v["library"]).get(c["target"])
    new = c["record"]
    if c.get("manual"):
        return [next(iter(c["drafts"])).split("::")[1:3]]
    outline = v["outlines"].get(c["target"])
    original = blocks(old or {})
    planned = blocks(new)
    if not old or shape(old) != shape(new):
        require(
            outline and outline["title"] == new["title"],
            "先与本人定下项目结构，用 outline 保存标题及板块。",
        )
        require(set(planned) <= set(outline["blocks"]), "大纲里没有这些板块，请核对页签及章节。")
    keys = c.get("blocks", [])
    require(
        isinstance(keys, list) and keys and len(set(keys)) == len(keys),
        "用 blocks 指定本次获准的板块，如 root/background。",
    )
    changed = {k for k in set(planned) | set(original) if planned.get(k) != original.get(k)}
    for k in changed - set(keys):
        require(
            k in planned
            and k in original
            and planned[k] == dict(original[k], pending_rewrite=True)
            and outline
            and k in outline["blocks"],
            "越过本次板块范围：" + k,
        )
    if old:

        def shell(card):
            return {
                k: ([shell(t) for t in val] if k == "tabs" else val)
                for k, val in card.items()
                if k not in ("sections", "pillars", "outcomes", "tradeoffs")
            }

        require(
            shell(new) == shell(old) or "_header" in keys,
            "修改项目标题或导语需在范围中明确包含 _header。",
        )

        def ordered(seq):
            return [k for k in seq if k not in keys]

        require(ordered(original) == ordered(planned), "不能移动其他已确认板块。")
    require(all(k == "_header" or k in planned or k in original for k in keys), "板块编号不存在。")
    if len([k for k in keys if k != "_header"]) > 1:
        owner(c.get("combine"))
    return [k.split("/") if k != "_header" else ["_header", "_header"] for k in keys]


def view_for_review(row, fields=False):
    if isinstance(row, list):
        return [view_for_review(x, fields) for x in row]
    if isinstance(row, dict):
        omit = {
            "sources",
            "doc_ids",
            "source",
            "attachments",
            "notes",
            "note",
            "keywords",
            "owner",
            "raw",
            "history",
            "pending",
            "consume",
            "author",
            "date",
            "material_id",
            "file_id",
            "original",
            "evidence",
            "attachment",
            "rationale",
            "rel_path",
            "path",
        }
        if fields:
            return {
                k: view_for_review(a)
                for k, a in row.items()
                if k
                in (
                    "title",
                    "label",
                    "period",
                    "kicker",
                    "company",
                    "lead",
                    "overview",
                    "goal",
                    "cue",
                    "num",
                    "body",
                    "body_html",
                    "table_html",
                    "intro",
                    "role_points",
                    "text",
                    "hints",
                    "sections",
                    "items",
                    "children",
                    "pillars",
                    "tabs",
                    "short",
                    "id",
                    "tradeoffs",
                    "outcomes",
                    "review_points",
                    "review_part",
                    "tag",
                    "src",
                    "alt",
                    "name",
                    "role",
                    "round",
                    "prep_plan",
                    "brief",
                    "project_label",
                    "review_tab",
                    "review_section",
                    "review_source_only",
                    "review_card",
                    "review_pages",
                    "review_answer_ref",
                    "discussion",
                    "references",
                    "preamble_intro",
                    "explanation",
                    "images",
                    "description",
                    "status",
                )
            }
        return {k: view_for_review(a) for k, a in row.items() if k not in omit}
    return row


def current_part(row, c):
    if not row:
        return None
    if c["kind"] != "project":
        return view_for_review(row, True)
    selected = set(c.get("blocks", []))
    if c["manual"]:
        parts = next(iter(c["drafts"])).split("::")
        selected = {parts[1] + "/" + parts[2]}
    visible = deepcopy(row)
    for tab in visible.get("tabs") or [visible]:
        children = []
        for section in L.contract._sections(tab):
            if tab.get("id", "root") + "/" + section["id"] in selected:
                children.append(section)
        tab["sections"] = children
        for name in ("pillars", "outcomes", "tradeoffs"):
            tab.pop(name, None)
    return view_for_review(visible, True)


def context_tree(node):
    if isinstance(node, list):
        return [context_tree(x) for x in node]
    if isinstance(node, dict):
        return {
            k: context_tree(x)
            for k, x in node.items()
            if k
            in (
                "title",
                "label",
                "goal",
                "cue",
                "num",
                "tabs",
                "sections",
                "items",
                "pillars",
                "children",
                "short",
                "tradeoffs",
                "outcomes",
            )
        }
    return node


def proposal(v, p):
    kind = p["kind"]
    lib = deepcopy(v["library"])
    manual = []
    saved = {}
    if kind == "draft":
        draft = p["draft"]
        manual = apply_draft(v, lib, draft)
        saved[draft] = v["drafts"][draft]["token"]
        parts = draft.split("::")
        cid = parts[1] if parts[0] == "faq" else parts[0]
        kind = "group" if parts[0] == "faq" else "project"
        row = L.find(lib[L.KINDS[kind]], cid)
    elif kind == "links":
        cid = "links"
        row = p["record"]
        require(
            set(row) <= set(("inline_references", "lookup_terms", "preferences")),
            "不支持的绑定设置。",
        )
        lib.update(row)
    else:
        require(
            kind in L.KINDS,
            "类型应为 project、group、resume、doc、detail、visual、links 或 draft。",
        )
        rows = lib[L.KINDS[kind]]
        row = deepcopy(p["record"]) if kind == "resume" else L.convert(deepcopy(p["record"]))
        cid = L.key(row)
        require(
            isinstance(cid, str) and L.ID.fullmatch(cid),
            "必须有稳定编号。项目用 card_id，其余用 id。",
        )
        before = L.find(rows, cid)
        if before:
            rows[rows.index(before)] = row
        else:
            rows.append(row)
    require(cid not in v["frozen"], "定稿已冻结，先按职责申请解冻。")
    protected(v, lib)
    if kind == "project":
        for k in p.get("locks", []):
            require(k.startswith(cid + "::"), "只能锁定本项目字段。")
    elif kind == "group":
        for k in p.get("locks", []):
            require(k.startswith("faq::" + cid + "::"), "只能锁定本组字段。")
    else:
        require(not p.get("locks"), "此类型没有可锁字段。")
    prior = p.get("replaces")
    previous = v["proposals"].get(prior)
    if prior:
        require(
            previous
            and previous["target"] == cid
            and previous["kind"] == kind
            and previous["status"] not in ("published", "discarded"),
            "没有对应的上一版。",
        )
        previous["status"] = "discarded"
    require(
        not any(
            t["kind"] == kind
            and t["target"] == cid
            and t["status"] not in ("discarded", "published")
            for t in v["proposals"].values()
        ),
        "已有未完成的候选。先接收、放弃或用 replaces 返修。",
    )
    ticket = secrets.token_hex(7)
    block = p.get("scope", "整份候选")
    who = p.get("author", "author")
    c = dict(
        ticket=ticket,
        kind=kind,
        target=cid,
        scope=block,
        base=v["revision"],
        record=row,
        author=who,
        status="candidate",
        sources=p.get("sources", []),
        manual=manual,
        drafts=saved,
        consume=p.get("consume", []),
        created=stamp(),
        locks=p.get("locks", []),
        reviews={},
        ledger=p.get("ledger"),
        module=p.get("module"),
        reviewers=previous["reviewers"] if previous else {},
    )
    c.update(blocks=p.get("blocks", []), combine=p.get("combine", ""))
    require(
        isinstance(who, str) and who.strip() and isinstance(c["sources"], list),
        "给出本轮作者与来源列表。",
    )
    if kind == "group" and row.get("prep_plan") and not manual:
        sid = row["prep_plan"]["id"]
        require(
            c["ledger"] == sid and sid in v["ledgers"],
            "本场先建立对应总账，ledger 与 prep_plan.id 须一致。",
        )
        ledger = v["ledgers"][sid]
        require(
            (
                len(ledger["steps"]) == 5
                and all(x.get("confirmed") or x.get("skip") for x in ledger["steps"])
            )
            or p.get("direct"),
            "本场范围待讨论。若本人明确只做一项，使用 direct 记录原话。",
        )
        if p.get("direct"):
            c["direct"] = owner(p["direct"])
    if c["ledger"]:
        require(c["ledger"] in v["ledgers"], "对应总账不存在。")
        c["agenda_version"] = digest(v["ledgers"][c["ledger"]])
    if kind == "project" and not manual and cid in v["outlines"]:
        c["outline"] = digest(v["outlines"][cid])
    select_blocks(v, c)
    c["digest"] = digest(c)
    v["proposals"][ticket] = c
    record(v, "candidate", who, ticket=ticket)
    return {k: c[k] for k in ("ticket", "target", "scope", "status", "digest")}


def candidate(v, c):
    require(c["base"] == v["revision"], "正式库已更新。重新读取并按最新原文生成候选。")
    if "outline" in c:
        require(
            digest(v["outlines"].get(c["target"])) == c["outline"], "大纲已修改，请重新核对候选。"
        )
    if "agenda_version" in c:
        require(
            digest(v["ledgers"][c["ledger"]]) == c["agenda_version"], "本场总账有变化，请重新核对。"
        )
    lib = deepcopy(v["library"])
    if c["kind"] == "links":
        lib.update(c["record"])
    else:
        rows = lib[L.KINDS[c["kind"]]]
        old = L.find(rows, c["target"])
        if old:
            rows[rows.index(old)] = c["record"]
        else:
            rows.append(c["record"])
    for k, token in c["drafts"].items():
        require(v["drafts"].get(k, {}).get("token") == token, "待接收的手改草稿已经变化。")
    for k, d in v["drafts"].items():
        if k not in c["drafts"]:
            require(d["source_hash"] == digest(target(lib, k)), "此处有未接收的手改，不能覆盖。")
    protected(v, lib)
    return lib


def checks(v, c):
    lib = candidate(v, c)
    L.compile_library(lib)
    locks = v["locks"]
    cards = mapping(lib)
    if c["kind"] == "project":
        prior = mapping(v["library"]).get(c["target"])
        target_blocks = select_blocks(v, c) if c.get("ticket") else None
        issues = []
        if target_blocks:
            for tid, sec in target_blocks:
                issues.extend(
                    lint.lint_card(
                        c["record"],
                        RULES,
                        prior,
                        locks,
                        only_sections={sec},
                        only_tabs={tid},
                        all_cards_by_id=cards,
                    )
                )
            if not prior or any(t == "_header" for t, _ in target_blocks):
                issues.extend(
                    lint.lint_card(
                        c["record"],
                        RULES,
                        prior,
                        locks,
                        only_sections={"_header"},
                        all_cards_by_id=cards,
                    )
                )
        else:
            issues = lint.lint_card(c["record"], RULES, prior, locks, all_cards_by_id=cards)
    elif c["kind"] in ("group", "links"):
        issues = lint.lint_faq_layer(
            L.faq_layer(lib),
            RULES,
            cards,
            locks,
            {r["id"] for r in lib["resumes"] if r.get("status", "active") == "active"},
        )
    else:
        issues = []
    folder = Path(__file__).resolve().parent
    if not (folder / "voice_style_guide.md").is_file():
        folder = folder.parent / ".agents/skills/notes-project-review/references"
    guide, examples = folder / "voice_style_guide.md", folder / "user_edits_corpus.md"
    require(guide.is_file() and examples.is_file(), "写作规则不全，请重新安装。")
    issues.extend(lint.check_rule_capacity_caps(guide, examples))
    require(not issues, "\n".join(issues))
    return lib


def resolve_review_answers(lib, row, candidate, panel):
    """Supply the text that the reader sees in place of a linked interview answer.

    Use the validated reference index. Do not follow arbitrary paths, copy a
    whole card, or expose a source key or attachments to the blind reader.
    """
    sources = L.contract._sources(mapping(lib), {g["id"]: g for g in lib["groups"]})
    for item, visible in zip(row.get("items", []), candidate.get("items", [])):
        for q, shown in zip(item.get("children", []), visible.get("children", [])):
            for i, ref in enumerate(q.get("references", [])):
                if not isinstance(ref, dict):
                    continue
                key = ref.get("source")
                target = sources.get(key)
                if not isinstance(target, dict):
                    continue
                link = shown["references"][i]
                if panel == "facts":
                    link["source"] = key
                if not (q.get("review_source_only") or i == q.get("review_answer_ref")):
                    continue
                answer = {k: target[k] for k in ("title", "cue", "body_html") if k in target}
                if q.get("review_excerpt"):
                    # The contract validates numbered paragraphs and review_point.
                    chunks = re.split(r'<p><strong>(\d{2})\s+([^<]+)</strong></p>', target["body_html"])
                    for n, label, html in zip(chunks[1::3], chunks[2::3], chunks[3::3]):
                        if n == q["review_point"]:
                            answer = {"title": label, "body_html": html}
                            break
                    else:
                        raise ValueError("原答的选中部分无法读出。")
                if q.get("review_source_only"):
                    tab = sources["/".join(key.split("/")[:3])]
                    section = next(s for s in L.contract._sections(tab) if s["id"] == key.split("/")[3])
                    if section.get("overview"):
                        answer["overview"] = section["overview"]
                link["displayed_answer"] = answer



def review_packet(v, c, panel):
    require(panel in ("facts", "reading"), "请选择 facts 或 reading。")
    require(c.get("direction"), "请先记录本人对当前块的确认。")
    lib = checks(v, c)
    out = dict(
        ticket=c["ticket"],
        digest=c["digest"],
        panel=panel,
        candidate=current_part(c["record"], c),
        context=context_tree(c["record"]),
    )
    if c["kind"] == "group" and c["record"].get("prep_plan"):
        resolve_review_answers(lib, c["record"], out["candidate"], panel)
    if panel == "facts":
        out["supplements"] = c["sources"]
        out["current"] = current_part(
            L.find(v["library"].get(L.KINDS.get(c["kind"]), []), c["target"]), c
        )
    return out


def act(v, op, p):
    if op == "ledger":
        return work(v, p)
    if op == "outline":
        require(
            L.ID.fullmatch(p["id"])
            and isinstance(p["blocks"], list)
            and p["blocks"]
            and all(isinstance(x, str) and len(x.split("/")) == 2 for x in p["blocks"]),
            "按页签/板块列出大纲。",
        )
        prior = v["outlines"].get(p["id"])
        if prior:
            record(v, "outline-edited", "author", before=prior)
        v["outlines"][p["id"]] = dict(
            title=p["title"],
            blocks=p["blocks"],
            approved=owner(p["approval"]),
            plan=p.get("plan", {}),
            baseline=deepcopy(mapping(v["library"]).get(p["id"])),
        )
        return v["outlines"][p["id"]]
    if op == "propose":
        return proposal(v, p)
    if op in ("freeze", "thaw", "unlock", "lock"):
        reason = owner(p.get("approval"))
        actor = p.get("actor", "maintainer")
        if op in ("thaw", "unlock"):
            require(p.get("role") == "maintainer", "需经本人点名，交维护角色操作。")
        if op == "lock":
            lock(v, p["key"])
        if op == "unlock":
            require(p["key"] in v["locks"], "未找到字段锁。")
            del v["locks"][p["key"]]
        if op == "freeze":
            group = L.KINDS.get(p.get("kind", "project"))
            row = L.find(v["library"][group], p["id"])
            require(row, "记录不存在。")
            require(
                not any(
                    t["target"] == p["id"] and t["status"] not in ("published", "discarded")
                    for t in v["proposals"].values()
                ),
                "先处理未结束的候选。",
            )
            require(
                not any(
                    k.startswith(p["id"] + "::") or k.startswith("faq::" + p["id"] + "::")
                    for k in v["drafts"]
                ),
                "先处理本卡草稿。",
            )
            checks(
                v,
                dict(
                    kind=p.get("kind", "project"),
                    target=p["id"],
                    record=row,
                    base=v["revision"],
                    drafts={},
                ),
            )
            v["frozen"][p["id"]] = dict(hash=digest(row), collection=group, time=stamp())
        if op == "thaw":
            require(p["id"] in v["frozen"], "未冻结。")
            del v["frozen"][p["id"]]
        record(v, op, actor, approval=reason, target=p.get("key", p.get("id")))
        return dict(action=op, success=True)
    require(isinstance(p.get("ticket"), str), "ticket 需要填写候选稿编号。")
    c = v["proposals"].get(p["ticket"])
    require(c, "找不到这份候选。请用 list 查看待处理编号，原项目用 get 查看。")
    require(c["status"] not in ("published", "discarded"), "本稿已结束，不能重复发布。")
    if op == "discard":
        c["status"] = "discarded"
        return {"discarded": c["ticket"]}
    if op == "confirm":
        require(c["status"] == "candidate", "审阅开始后不能改方向。")
        c["direction"] = owner(p.get("approval"))
        return dict(ticket=c["ticket"], direction=c["direction"])
    if op == "check":
        require(c.get("direction"), "请先确认本块方向。")
        checks(v, c)
        c["checked"] = c["digest"]
        return dict(ticket=c["ticket"], passed=True, digest=c["digest"])
    if op == "publish":
        require(c.get("direction"), "还需确认本段范围。请按本人的实际回复记录确认。")
    require(c.get("checked") == c["digest"], "尚未通过本版机检。")
    if op == "packet":
        return review_packet(v, c, p["panel"])
    if op == "review":
        panel = p.get("panel")
        review_packet(v, c, panel)
        require(p.get("digest") == c["digest"], "digest 与本版不一致，请核对原审阅任务。")
        require(p.get("verdict") in ("pass", "revise"), "verdict 请填写 pass 或 revise。")
        who = p.get("reviewer")
        require(
            isinstance(who, str)
            and who.strip()
            and who == who.strip()
            and who != c["author"].strip(),
            "reviewer 需要填写实际的独立审阅者标识，不能由执笔者兼任。",
        )
        comments = p.get("notes")
        lines = comments if isinstance(comments, list) else [comments]
        require(
            lines and all(isinstance(line, str) and line.strip() for line in lines),
            "notes 请保留审阅者的具体意见。可用一段文字或多条文字组成的数组，每条都不能为空。",
        )
        other = "reading" if panel == "facts" else "facts"
        require(who != c["reviewers"].get(other), "事实和裸读应由不同审阅者独立完成。")
        require(c["reviewers"].get(panel, who) == who, "返修请交原审阅者复核。")
        require(
            c["status"] != "revise" or panel not in c["reviews"],
            "此稿需返修，请创建新候选并引用上一版。",
        )
        require(panel not in c["reviews"], "本轮意见已登记，请保留原记录。")
        c["reviewers"][panel] = who
        c["reviews"][panel] = dict(
            reviewer=who, notes="\n".join(lines), verdict=p["verdict"], time=stamp(), digest=c["digest"]
        )
        c["status"] = (
            "revise"
            if c["status"] == "revise" or p["verdict"] == "revise"
            else "reviewed"
            if len(c["reviews"]) == 2
            else "reviewing"
        )
        return dict(ticket=c["ticket"], status=c["status"])
    require(op == "publish", "不支持该操作。")
    require(c["status"] != "revise", "审阅者提出了修改意见。请按意见返修并交回原审阅者。")
    if c["status"] != "reviewed":
        missing = "和".join(
            label for role, label in (("facts", "事实"), ("reading", "表达"))
            if role not in c["reviews"]
        )
        raise ValueError(f"还缺{missing}审阅。请用 review-plan {c['ticket']} 查看待分派的任务。")
    require(
        all(
            c["reviews"][name]["verdict"] == "pass" and c["reviews"][name]["digest"] == c["digest"]
            for name in ("facts", "reading")
        ),
        "审阅未通过。",
    )
    authorization = owner(p.get("approval"))
    require(p.get("digest") == c["digest"], "发布版本不一致。")
    v["library"] = checks(v, c)
    for k in c["manual"] + c["locks"]:
        lock(v, k)
    for k in c["drafts"]:
        del v["drafts"][k]
    v["revision"] += 1
    c["status"] = "published"
    if c["ledger"]:
        ledger = v["ledgers"][c["ledger"]]
        ledger["modules"].setdefault(c["module"] or c["target"], {}).update(
            status="已落台", ticket=c["ticket"], revision=v["revision"]
        )
    record(
        v,
        "published",
        c["author"],
        target=c["target"],
        ticket=c["ticket"],
        approval=authorization,
        revision=v["revision"],
    )
    return dict(
        ticket=c["ticket"],
        kind=c["kind"],
        target=c["target"],
        revision=v["revision"],
        _consume=c["consume"],
    )


LEDGER_FIELDS = (
    ("company", "公司"),
    ("role", "岗位"),
    ("round", "轮次"),
    ("interviewer", "面试官"),
    ("resume", "投递版或参考版"),
    ("time_budget", "剩余时间"),
    ("jd", "岗位要求"),
)


def reader_checks(proposal):
    """Describe the checks on this version. The publication rules stay in the transaction."""
    reviews = proposal.get("reviews", {})
    return dict(
        direction=bool(proposal.get("direction")),
        checked=bool(proposal.get("checked")) and proposal["checked"] == proposal["digest"],
        facts=reviews.get("facts", {}).get("verdict"),
        reading=reviews.get("reading", {}).get("verdict"),
    )


def reader_report(ledger):
    """Only display fields of the report. Never parse user content as a status or heading."""
    def fields(item, keys):
        return {key: item[key] for key in keys if key in item}

    return dict(
        title=ledger.get("title", "面试备战"),
        details=[[label, ledger[key]] for key, label in LEDGER_FIELDS if ledger.get(key)],
        steps=[
            fields(item, ("label", "conclusion", "open", "evidence", "confirmed", "skip"))
            for item in ledger["steps"]
        ],
        modules=[
            dict(name=name, **fields(item, ("status", "note")))
            for name, item in ledger["modules"].items()
        ],
        practice=[fields(item, ("q", "a", "feedback")) for item in ledger["practice"]],
        feedback=ledger["feedback"],
    )


def report(ledger):
    title = ledger.get("title", "面试备战")
    lines = ["# " + title, ""]
    for name, label in LEDGER_FIELDS:
        if ledger.get(name):
            lines.extend([f"**{label}**　{ledger[name]}", ""])
    for step in ledger["steps"]:
        lines.extend(["## " + step["label"], step["conclusion"], ""])
        if step.get("evidence"):
            lines.append("依据　" + "、".join(step["evidence"]))
        if step.get("open"):
            lines.append("待讨论　" + step["open"])
        lines.extend(
            [
                "本人确认　" + step["confirmed"]
                if step.get("confirmed")
                else ("本人指定跳过　" + step["skip"] if step.get("skip") else "等待反馈"),
                "",
            ]
        )
    for key, item in ledger["modules"].items():
        lines.extend(["## " + key + " · " + item["status"], item.get("note", ""), ""])
    if ledger["practice"]:
        lines.append("## 实际试讲")
        for a in ledger["practice"]:
            lines.extend([a["q"], a["a"], "", a.get("feedback", "")])
    if ledger["feedback"]:
        lines.extend(["## 面后反馈", ledger["feedback"]])
    return "\n".join(lines)


def discard_drafts(v, params):
    key = params.get("key", [""])[0]
    if params.get("all") == ["1"]:
        require(params.get("at") == [digest(v["drafts"])], "草稿已有变动，先重新打开。")
        v["drafts"].clear()
    else:
        require(
            key and v["drafts"].get(key, {}).get("token") == params.get("base", [""])[0],
            "草稿版本已变化。",
        )
        v["drafts"].pop(key)
    return {"count": len(v["drafts"])}


def client_payload(v, preview=None):
    if preview:
        item = v["proposals"][preview]
        require(
            item["status"] not in ("discarded", "published"),
            "这版候选已结束，重新打开正式资料或最新候选。",
        )
        lib = candidate(v, item)
    else:
        lib = v["library"]
    d = L.compile_library(lib, v["revision"])
    d["frozen"] = list(v["frozen"])
    d["ledgers"] = {i: report(x) for i, x in v["ledgers"].items()}
    d["agenda"] = [
        dict(ticket=i, status=c["status"], target=c["target"], scope=c["scope"])
        for i, c in v["proposals"].items()
        if c["status"] not in ("published", "discarded")
    ]
    return d


def restore_empty(v, source):
    require(
        not any(v["library"][name] for name in L.KINDS.values())
        and not any(
            v[k]
            for k in [
                "revision",
                "drafts",
                "locks",
                "frozen",
                "outlines",
                "proposals",
                "ledgers",
                "history",
            ]
        ),
        "恢复只支持空白资料库，请保留原库。",
    )
    if source.get("format") == 4:
        safe_import = deepcopy(source)
        protected(safe_import, safe_import["library"])
        # Review authorizations are not transferable from a backup.
        for item in safe_import["proposals"].values():
            if item["status"] not in ("published", "discarded"):
                item["status"] = "candidate"
                item.pop("direction", None)
                item.pop("checked", None)
                item["reviews"] = {}
                item["base"] = -1
        L.compile_library(safe_import["library"])
        v.update(safe_import)
    else:
        from .store import validate

        validate(source)
        v.update(upgrade(source))
    v["revision"] += 1
    record(v, "restore", "user")
    return public_read(v)
