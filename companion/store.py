"""Transactional shared notebook. Neither browser nor agent edits the database file directly."""

import json
import re
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import date

from . import book

FIELDS = ("title", "source", "goal", "role", "decision", "result", "gap")
SESSION = ("title", "jd", "resume", "focus", "recap")
LIMIT = 8 * 1024 * 1024


class Conflict(ValueError):
    pass


def blank():
    return dict(
        version=1,
        projects=[],
        sessions=[],
        active="",
        draft=dict(title="", jd="", resume="", selected=[]),
    )


def require(ok, msg="资料格式不完整，未写入。"):
    if not ok:
        raise ValueError(msg)


def lookup(items, key):
    return next((x for x in items if x["id"] == key), None)


def check_id(value):
    require(isinstance(value, str) and re.fullmatch("[a-z0-9-]{1,80}", value), "编号不合法。")
    return value


def strings(obj, keys):
    require(isinstance(obj, dict) and all(isinstance(obj.get(k), str) for k in keys))


def string_list(value):
    require(isinstance(value, list) and all(isinstance(x, str) for x in value))


def unique_ids(items):
    require(isinstance(items, list))
    require(all(isinstance(x, dict) for x in items))
    ids = {check_id(x.get("id")) for x in items}
    require(len(ids) == len(items), "重复的编号。")
    return ids


def validate(d):
    require(isinstance(d, dict) and d.get("version") == 1)
    projects = unique_ids(d.get("projects"))
    sessions = unique_ids(d.get("sessions"))
    require(d.get("active") in (sessions or {""}))
    strings(d.get("draft"), ("title", "jd", "resume"))
    string_list(d["draft"].get("selected"))
    for p in d["projects"]:
        strings(p, FIELDS[:-1])
        require(isinstance(p.get("gap", ""), str))
        string_list(p.get("protected", []))
        pending = p.get("pending", {})
        require(isinstance(pending, dict) and set(pending) <= set(FIELDS + book.META))
        strings(pending, pending)
    for s in d["sessions"]:
        strings(s, (*SESSION, "date"))
        require(unique_ids(s.get("entries")) <= projects, "面试关联的项目不存在。")
        require(not s["entries"] or any(e.get("main") for e in s["entries"]))
        for e in s["entries"]:
            strings(e, ("current", "answer", "gap"))
            require(type(e.get("main")) is bool and type(e.get("step")) is int and e["step"] >= 0)
            string_list(e.get("questions"))
            require(isinstance(e.get("history"), list))
            for item in e["history"]:
                strings(item, ("q", "a"))
    book.validate(d)
    payload = json.dumps(d, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    require(len(payload.encode()) <= LIMIT, "资料库超过 8 MB，请先备份并精简材料。")
    return payload


@contextmanager
def connection(home):
    db = sqlite3.connect(home / "notes.sqlite3", timeout=8)
    try:
        with db:
            yield db
    finally:
        db.close()


def initialize(home):
    home.mkdir(mode=0o700, parents=True, exist_ok=True)
    with connection(home) as db:
        db.execute(
            "CREATE TABLE IF NOT EXISTS materials(id TEXT PRIMARY KEY, name TEXT, ext TEXT, kind TEXT, done INTEGER)"
        )
        db.execute(
            "CREATE TABLE IF NOT EXISTS notebook(id INTEGER PRIMARY KEY, rev INTEGER, body TEXT)"
        )
        db.execute("INSERT OR IGNORE INTO notebook VALUES (1,0,?)", (validate(blank()),))


def read(home, since=None):
    with connection(home) as db:
        version, raw = db.execute("SELECT rev,body FROM notebook WHERE id=1").fetchone()
    return {"revision": version, "data": json.loads(raw) if version != since else None}


def transact(home, fn, expected=None, consumed=()):
    with connection(home) as db:
        db.execute("BEGIN IMMEDIATE")
        version, raw = db.execute("SELECT rev,body FROM notebook WHERE id=1").fetchone()
        if expected is not None and version != expected:
            raise Conflict("有更新的版本，请保留当前草稿，再读取最新记录。")
        data = json.loads(raw)
        result = fn(data)
        for key in consumed:
            check_id(key)
            require(
                db.execute("UPDATE materials SET done=1 WHERE id=?", (key,)).rowcount == 1,
                "材料编号不存在，未写入。",
            )
        updated = validate(data)
        if updated != raw:
            version += 1
            db.execute("UPDATE notebook SET rev=?,body=? WHERE id=1", (version, updated))
        return dict(revision=version, **result)


def replace(home, request):
    require(type(request.get("revision")) is int)

    def change(d):
        require(isinstance(request.get("data"), dict))
        d.clear()
        d.update(request["data"])
        return {}

    return transact(home, change, request["revision"])


def project(d, patch):
    require(
        set(patch) <= set(FIELDS + book.META + book.ROOTS) | {"id"},
        "项目包含未知字段，请按技能接入说明检查。",
    )
    strings(patch, set(patch) - set(book.ROOTS))
    key = patch.get("id")
    origin = patch.get("source", "").strip()
    p = (
        lookup(d["projects"], key)
        if key
        else next((x for x in d["projects"] if x["source"].strip() == origin), None)
    )
    require(not key or p, "项目编号不存在，请先用 list 确认。")
    created = not p
    if created:
        require(origin, "新经历需要一段原话或有依据的项目描述 source。")
        p = dict.fromkeys(FIELDS, "")
        p["id"] = secrets.token_hex(8)
        d["projects"].insert(0, p)
    changes = []
    for k in FIELDS + book.META:
        text = patch.get(k, "").strip()
        if not text or p.get(k) == text:
            continue
        if p.get(k, "").strip() or k in p.get("protected", []):
            old = p.setdefault("pending", {}).get(k)
            require(not old or old == text, "此处已有不同的修改建议，请先保留本人原句。")
            p["pending"][k] = text
        else:
            p[k] = text
            changes.append(k)
    if created and not p["title"]:
        p["title"] = origin.splitlines()[0][:36]
    nested, waiting = book.merge(p, patch)
    return dict(
        project=p["id"],
        title=p["title"],
        created=created,
        changed=changes + nested,
        pending=list(p.get("pending", {})) + waiting,
    )


def job_title(jd):
    for line in jd.splitlines():
        match = re.match(
            r"^\s*(?:(?:招聘|目标|应聘)?(?:岗位|职位|职务)(?:名称)?|job title|position)\s*[:：]\s*(.+)",
            line,
            re.I,
        )
        if match:
            return match[1][:60].strip()
    for line in jd.splitlines():
        if (
            re.search(
                "经理|总监|专员|工程师|设计师|分析师|负责人|实习生|开发|运营|顾问|编辑|研究员|engineer|manager|designer",
                line,
                re.I,
            )
            and len(line) < 40
        ):
            return line.strip()
    return "待确认岗位"


def entry(key):
    return dict(id=key, main=False, questions=[], history=[], current="", answer="", step=0, gap="")


def session(d, patch):
    require(
        isinstance(patch, dict) and set(patch) <= set(SESSION) | {"entries", "id"},
        "面试字段请使用 title/jd/entries/focus/resume/recap。",
    )
    strings(patch, set(patch) - {"entries"})
    key = patch.get("id")
    s = lookup(d["sessions"], key)
    require(not key or s, "场次不存在。")
    jd = patch.get("jd", "").strip()
    title = patch.get("title", "").strip() or job_title(jd)
    if not key:
        require(jd or patch.get("title", "").strip(), "请提供 JD 或岗位。")
        s = next((x for x in d["sessions"] if x["title"] == title and x["jd"] == jd), None)
    created = not s
    if not s:
        s = dict(
            id=secrets.token_hex(8),
            title=title,
            jd=jd,
            resume="",
            focus="",
            recap="",
            entries=[],
            date=date.today().isoformat(),
        )
        d["sessions"].insert(0, s)

    def append(obj, k, v):
        if v.strip() and v.strip() not in obj[k]:
            obj[k] = (obj[k] + "\n" + v.strip()).strip()

    for k in SESSION:
        v = patch.get(k, "")
        if k in ("recap", "focus"):
            append(s, k, v)
        elif v.strip():
            require(
                not s[k] or s[k] == v.strip(), "保留已有岗位和投递材料。新轮次请使用不同场次名。"
            )
            s[k] = v.strip()
    items = patch.get("entries", [])
    require(unique_ids(items) <= {p["id"] for p in d["projects"]}, "未找到对应项目，请先 list。")
    for item in items:
        require(
            set(item) <= {"id", "questions", "gap", "main", "history", "followups"},
            "面试项目请使用 id/main/questions/gap/history/followups。",
        )
        e = lookup(s["entries"], item["id"])
        if not e:
            e = entry(item["id"])
            e["main"] = item.get("main", False)
            s["entries"].append(e)
        book.merge(e, item, ("followups",))
        questions = item.get("questions", [])
        string_list(questions)
        e["questions"] = list(dict.fromkeys(e["questions"] + [q for q in questions if q.strip()]))
        strings(item, set(item) & {"gap"})
        append(e, "gap", item.get("gap", ""))
        history = item.get("history", [])
        require(isinstance(history, list))
        for h in history:
            strings(h, ("q", "a"))
            require(h["q"].strip() and h["a"].strip())
            if h not in e["history"]:
                e["history"].append(h)
    if s["entries"] and not any(e["main"] for e in s["entries"]):
        s["entries"][0]["main"] = True
    d["active"] = s["id"]
    return dict(
        session=s["id"], title=s["title"], created=created, projects=[x["id"] for x in s["entries"]]
    )


def write(home, kind, patch):
    require(isinstance(patch, dict))
    patch = patch.copy()
    consumed = patch.pop("consume", [])
    string_list(consumed)

    def change(d):
        result = {"project": project, "session": session, "faq": book.faq}[kind](d, patch)
        return result

    return transact(home, change, consumed=consumed)
