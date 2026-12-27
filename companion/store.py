"""Transactional shared notebook. Neither browser nor agent edits the database file directly."""

import json
import re
import sqlite3
from contextlib import contextmanager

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
