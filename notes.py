#!/usr/bin/env python3
"""Install and use the Interview Notes companion with a local Agent."""

import argparse
import json
import os
import shlex
import shutil
import sqlite3
import subprocess
import sys
import time
from pathlib import Path

from companion import VERSION, materials, server, store
from companion import library as lib
from companion import workflow as flow

ROOT = Path(__file__).resolve().parent
DEFAULT = ROOT if (ROOT / ".notes-app").exists() else Path.home() / ".interview-notes"
SKILLS = ("notes-project-review", "notes-interview-prep")
RUNTIME = (
    "notes.py",
    "index.html",
    "companion/workflow.py",
    "companion/voice_style_guide.md",
    "companion/user_edits_corpus.md",
    "companion/library.py",
    "companion/lint_card.py",
    "companion/study_contract.py",
    "companion/banned_patterns.json",
    "LICENSE",
    "companion/__init__.py",
    "companion/store.py",
    "companion/book.py",
    "companion/server.py",
    "companion/materials.py",
)


def emit(obj):
    print(json.dumps(obj, ensure_ascii=False, indent=2))


def command(home):
    parts = [sys.executable, str(home / "notes.py")]
    return subprocess.list2cmdline(parts) if os.name == "nt" else shlex.join(parts)


def source_for(name):
    if name.endswith(("voice_style_guide.md", "user_edits_corpus.md")):
        return ROOT / ".agents/skills/notes-project-review/references" / Path(name).name
    return ROOT / name


def install(home, args):
    # The installation never moves or replaces a user's existing notebook.
    store.require(home != ROOT and ROOT not in home.parents, "请把资料库放在源码目录以外。")
    store.require(
        not home.exists() or (home / ".notes-app").is_file() or not any(home.iterdir()),
        "安装目录已有其他文件，请选一个空目录。",
    )
    base = (
        args.skills_dir
        or Path.home() / (".agents" if args.agent == "codex" else ".claude") / "skills"
    )
    targets = (
        [] if args.agent == "manual" else [base.expanduser().resolve() / name for name in SKILLS]
    )
    for path in targets:
        store.require(not (path / ".notes-owner").is_symlink(), "已有技能目录指向其他位置。")
        marker = path / ".notes-owner"
        store.require(
            not path.is_symlink()
            and (
                not path.exists()
                or (marker.is_file() and marker.read_text(encoding="utf8") == str(home))
            ),
            f"已存在同名技能 {path}，没有覆盖。请核对安装位置。",
        )
        for item in ("SKILL.md", ".notes-owner", "agents", "agents/openai.yaml", "references"):
            store.require(not (path / item).is_symlink(), "技能目录含链接，请检查目标。")
        original = ROOT / ".agents/skills" / path.name
        for src in (original / "references").glob("*.*"):
            store.require(
                not (path / "references" / src.name).is_symlink(),
                "技能附录已链接到其他位置，请核对。",
            )
    for filename in (".notes-app", "notes.sqlite3", "inbox", server.RUNTIME, "service.log"):
        store.require(not (home / filename).is_symlink(), "已有应用文件指向其他位置，未覆盖。")
    store.require(not (home / "companion").is_symlink(), "应用目录已链接到其他位置。")
    for name in RUNTIME:
        store.require(
            source_for(name).is_file() and not (home / name).is_symlink(),
            "安装包文件缺失或目标是符号链接。",
        )
    for name in SKILLS:
        store.require(
            (ROOT / ".agents/skills" / name / "SKILL.md").is_file(), "请从完整源码目录安装。"
        )
    home.mkdir(mode=0o700, parents=True, exist_ok=True)
    # Validate the previous schema before replacing installed runtime files.
    if (home / "notes.sqlite3").exists():
        with store.connection(home) as db:
            exists = db.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='workbench'"
            ).fetchone()
            if exists:
                prior = json.loads(
                    db.execute("SELECT data FROM workbench WHERE id=1").fetchone()[0]
                )
                store.require(prior.get("format") == 4, "已有资料库版本不兼容，未覆盖。")
                lib.compile_library(prior["library"])
            else:
                flow.upgrade(
                    json.loads(db.execute("SELECT body FROM notebook WHERE id=1").fetchone()[0])
                )
    # Reinstalling the same release is safe. Stop only this instance on update.
    if server.running(home, True):
        for _ in range(50):
            if not (home / server.RUNTIME).exists():
                break
            time.sleep(0.05)
    for name in RUNTIME:
        target = home / name
        target.parent.mkdir(exist_ok=True)
        shutil.copyfile(source_for(name), target)
    (home / ".notes-app").write_text(VERSION, encoding="utf8")
    store.initialize(home)
    flow.init(home)
    for path in targets:
        original = ROOT / ".agents/skills" / path.name
        path.mkdir(parents=True, exist_ok=True)
        text = (original / "SKILL.md").read_text(encoding="utf8")
        text = text.replace(
            "<!-- notes-command -->",
            "本机已连接，以下命令中的 NOTES 请原样替换为 `" + command(home) + "`。",
        )
        (path / "SKILL.md").write_text(text, encoding="utf8")
        if (original / "references").exists():
            (path / "references").mkdir(exist_ok=True)
            for src in (original / "references").glob("*.*"):
                target = path / "references" / src.name
                shutil.copyfile(src, target)
        (path / ".notes-owner").write_text(str(home), encoding="utf8")
        if args.agent == "codex":
            (path / "agents").mkdir(exist_ok=True)
            shutil.copyfile(original / "agents/openai.yaml", path / "agents/openai.yaml")
    return {
        "version": VERSION,
        "command": command(home),
        "skills": [str(p) for p in targets],
        "database": str(home / "notes.sqlite3"),
    }


def route_for(kind, target, record=None):
    if kind == "group" and record and record.get("prep_plan"):
        return "prep/" + record["prep_plan"]["id"]
    return {"project": target, "group": "faq/group/" + target, "resume": "resume/" + target}.get(
        kind, "library"
    )


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--home", type=Path, default=Path(os.environ.get("INTERVIEW_NOTES_HOME", DEFAULT))
    )
    sub = parser.add_subparsers(dest="action", required=True)
    add = sub.add_parser("install")
    add.add_argument("--agent", choices=["codex", "claude", "manual"], required=True)
    add.add_argument("--skills-dir", type=Path)
    add.add_argument("--no-start", action="store_true")
    for act in ("list", "status", "stop", "serve"):
        sub.add_parser(act)
    reopen = sub.add_parser("start").add_mutually_exclusive_group()
    reopen.add_argument("--project")
    reopen.add_argument("--session")
    reopen.add_argument("--faq")
    reopen.add_argument("--resume")
    reopen.add_argument("--preview")
    sub.choices["start"].add_argument("--ref", help="Open a project paragraph")
    sub.choices["start"].add_argument("--ask", help="Open a session follow-up by project/question")
    sub.add_parser("get").add_argument("id")
    queue = sub.add_parser("inbox")
    queue.add_argument("--all", action="store_true")
    queue.add_argument("--wait", type=int, default=0)
    for action in ("drafts", "locks", "history", "backup", "snapshots", "agendas", "library"):
        sub.add_parser(action)
    for action in (
        "inspect",
        "sources",
        "outline-show",
        "ledger-show",
        "revision",
        "ticket",
        "plan-text",
    ):
        sub.add_parser(action).add_argument("id")
    for act in (
        "project",
        "session",
        "faq",
        "outline",
        "ledger",
        "propose",
        "confirm",
        "check",
        "packet",
        "review",
        "publish",
        "discard",
        "lock",
        "unlock",
        "freeze",
        "thaw",
        "restore",
    ):
        save = sub.add_parser(act)
        save.add_argument("--file", type=Path, help="UTF-8 JSON. Default reads stdin.")
        save.add_argument("--no-start", action="store_true")
    args = parser.parse_args()
    home = args.home.expanduser().resolve()
    a = args.action
    if a == "install":
        result = install(home, args)
    else:
        store.require(
            (home / "notes.sqlite3").is_file(), "未安装。请从下载的完整源码运行 notes.py install。"
        )
        if a == "serve":
            return server.serve(home)
        if a == "stop":
            return emit({"stopped": bool(server.running(home, True))})
        v = flow.read(home)
        library = v["library"]
        if a == "start":
            from urllib.parse import quote

            route = ""
            if args.preview:
                result = flow.client_payload(v, args.preview)
                record = v["proposals"][args.preview]
                route = route_for(record["kind"], record["target"], record["record"])
            elif args.project:
                row = lib.find(library["cards"], args.project)
                store.require(row, "项目不存在。")
                route = args.project
                if args.ref:
                    found = next(
                        (
                            (tid, sec, r, parent)
                            for tid, sec, r, parent in lib.rows(row)
                            if r.get("id") == args.ref or r.get("ref_id") == args.ref
                        ),
                        None,
                    )
                    store.require(found, "找不到该段落。")
                    tid, sec, r, parent = found
                    route += (
                        ("" if tid == "root" else "/tab/" + tid)
                        + "?ref="
                        + quote(
                            "/".join(lib.path(args.project, tid, sec, r, parent).split("/")[3:]),
                            safe="",
                        )
                    )
            elif args.session:
                group = next(
                    (
                        g
                        for g in library["groups"]
                        if g.get("prep_plan", {}).get("id") == args.session
                    ),
                    None,
                )
                store.require(group, "场次未发布，讨论进度请看总账。")
                route = "prep/" + args.session
                if args.ask:
                    iid, qid = args.ask.split("/")
                    item = lib.find(group["items"], iid) or next(
                        (x for x in group["items"] if x.get("review_card") == iid), None
                    )
                    q = lib.find(item.get("children", []), qid) if item else None
                    store.require(q, "没有该项目追问。")
                    route = (
                        "faq/group/"
                        + group["id"]
                        + "/item/"
                        + item["id"]
                        + "/tab/"
                        + q["review_tab"]
                        + "?ask="
                        + qid
                    )
            elif args.resume:
                store.require(lib.find(library["resumes"], args.resume), "简历版本不存在。")
                route = "resume/" + args.resume
            elif args.faq:
                store.require(lib.find(library["groups"], args.faq), "问题分组不存在。")
                route = "faq/group/" + args.faq
            return emit(
                {
                    "ready": True,
                    "url": server.start(home)
                    + "&to="
                    + quote(route, safe="")
                    + ("&preview=" + args.preview if args.preview else ""),
                }
            )
        if a == "status":
            return emit(
                dict(
                    version=VERSION,
                    revision=v["revision"],
                    url=server.running(home),
                    projects=len(library["cards"]),
                    sessions=sum(bool(x.get("prep_plan")) for x in library["groups"]),
                    inbox=len(materials.listing(home, agent=True)),
                )
            )
        if a == "list":
            return emit(flow.public_read(v))
        if a == "sources":
            paths = lib.contract._sources(
                flow.mapping(library), {g["id"]: g for g in library["groups"]}
            )
            return emit(
                {
                    k: o.get("title", o.get("label", ""))
                    for k, o in paths.items()
                    if k.split("/")[1] == args.id
                }
            )
        if a == "inspect":
            ticket = v["proposals"][args.id]
            result = flow.candidate(v, ticket)
            plan = lib.compile_library(result)["study"]
            groups = {g["id"]: g for g in result["groups"]}
            for scene in plan["sessions"]:
                print(scene["name"])
                lib.contract.organization_review(plan, groups, scene)
            return emit(
                dict(target=ticket["target"], blocks=ticket["blocks"], scope=ticket["scope"])
            )
        if a == "get":
            matches = [x for k in lib.KINDS.values() for x in library[k] if lib.key(x) == args.id]
            store.require(len(matches) == 1, "请检查编号。当前正式库中没有唯一记录。")
            return emit(matches[0])
        if a == "agendas":
            return emit(v["ledgers"])
        if a == "backup":
            return emit(v)
        if a == "snapshots":
            with store.connection(home) as db:
                return emit([list(r) for r in db.execute("SELECT id,time FROM snapshots")])
        if a == "revision":
            with store.connection(home) as db:
                row = db.execute(
                    "SELECT data FROM snapshots WHERE id=?", (int(args.id),)
                ).fetchone()
                store.require(row, "快照不存在。")
                return emit(json.loads(row[0]))
        if a == "locks":
            return emit({k: v[k] for k in ("frozen", "locks")})
        if a in ("drafts", "history", "library"):
            return emit(v[a])
        if a == "plan-text":
            print(flow.report(v["ledgers"][args.id]))
            return
        if a in ("outline-show", "ledger-show", "ticket"):
            return emit(
                v[{"outline-show": "outlines", "ledger-show": "ledgers", "ticket": "proposals"}[a]][
                    args.id
                ]
            )
        if a == "inbox":
            end = time.monotonic() + min(180, args.wait)
            while True:
                items = materials.listing(home, agent=True, done=args.all)
                if items or time.monotonic() >= end:
                    return emit(items)
                time.sleep(1.5)
        raw = (
            args.file.read_text(encoding="utf-8-sig")
            if args.file
            else sys.stdin.buffer.read().decode("utf-8-sig")
        )
        payload = json.loads(raw)
        store.require(isinstance(payload, dict), "输入应为一个 JSON 对象。")
        if a == "restore":
            return emit(flow.transaction(home, lambda v: flow.restore_empty(v, payload)))
        if a in ("project", "faq", "session"):
            store.require(
                "kind" in payload and "record" in payload,
                "旧版直接写入已关闭。请先讨论，用 propose 创建候选；场次进度用 ledger。",
            )
            a = "propose"
        result = flow.transaction(home, lambda v: flow.act(v, a, payload))
        if a != "publish":
            return emit(result)
    if not args.no_start:
        try:
            url = server.start(home)
            result["ready"] = True
            from urllib.parse import quote

            result["url"] = url + (
                "&to="
                + quote(
                    route_for(
                        result["kind"],
                        result["target"],
                        v["proposals"][payload["ticket"]]["record"],
                    ),
                    safe="",
                )
                if a == "publish"
                else ""
            )
        except (OSError, ValueError) as exc:
            # The database transaction already committed. A retry should only start the UI.
            suffix = ""
            if a == "publish":
                flag = {"project": "--project", "resume": "--resume", "group": "--faq"}.get(
                    result["kind"]
                )
                if flag:
                    suffix = " " + flag + " " + result["target"]
            result.update(
                stored=True,
                ready=False,
                retry=command(home) + " start" + suffix,
                notice="已保存，尚未确认工作台可用。仅运行 retry 启动，不要重复写入或重装。"
                + str(exc),
            )
            emit(result)
            sys.exit(3)
    emit(result)


if __name__ == "__main__":
    try:
        if hasattr(sys.stdout, "reconfigure"):
            sys.stdout.reconfigure(encoding="utf-8")
        main()
    except (
        ValueError,
        OSError,
        TypeError,
        KeyError,
        IndexError,
        AttributeError,
        sqlite3.Error,
    ) as error:
        emit({"error": str(error)})
        sys.exit(1)
