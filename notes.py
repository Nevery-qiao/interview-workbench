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

ROOT = Path(__file__).resolve().parent
DEFAULT = ROOT if (ROOT / ".notes-app").exists() else Path.home() / ".interview-notes"
SKILLS = ("notes-project-review", "notes-interview-prep")
RUNTIME = (
    "notes.py",
    "index.html",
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
        for src in (original / "references").glob("*.md"):
            store.require(
                not (path / "references" / src.name).is_symlink(),
                "技能附录已链接到其他位置，请核对。",
            )
    store.require(not (home / "companion").is_symlink(), "应用目录已链接到其他位置。")
    for name in RUNTIME:
        store.require(
            (ROOT / name).is_file() and not (home / name).is_symlink(),
            "安装包文件缺失或目标是符号链接。",
        )
    for name in SKILLS:
        store.require(
            (ROOT / ".agents/skills" / name / "SKILL.md").is_file(), "请从完整源码目录安装。"
        )
    home.mkdir(mode=0o700, parents=True, exist_ok=True)
    # Reinstalling the same release is safe. Stop only this instance on update.
    if server.running(home, True):
        for _ in range(50):
            if not (home / server.RUNTIME).exists():
                break
            time.sleep(0.05)
    for name in RUNTIME:
        target = home / name
        target.parent.mkdir(exist_ok=True)
        shutil.copyfile(ROOT / name, target)
    (home / ".notes-app").write_text(VERSION, encoding="utf8")
    store.initialize(home)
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
            for src in (original / "references").glob("*.md"):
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
    sub.choices["start"].add_argument("--ref", help="Open a project paragraph")
    sub.choices["start"].add_argument("--ask", help="Open a session follow-up by project/question")
    sub.add_parser("get").add_argument("id")
    queue = sub.add_parser("inbox")
    queue.add_argument("--all", action="store_true")
    queue.add_argument("--wait", type=int, default=0)
    for act in ("project", "session", "faq"):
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
        if a == "start":
            target = ""
            for kind in ("project", "session", "faq"):
                key = getattr(args, kind)
                if key:
                    store.require(
                        store.lookup(store.read(home)["data"].get(kind + "s", []), key),
                        "找不到对应记录。",
                    )
                    target = "&" + kind + "=" + key
            if args.ref:
                store.require(args.project, "请与 --project 一起指定 --ref。")
                p = store.lookup(store.read(home)["data"]["projects"], args.project)
                store.require(
                    any(r["id"] == args.ref for _, r in store.book.walk(p)), "找不到项目段落。"
                )
                target += "&ref=" + args.ref
            if args.ask:
                store.require(
                    args.session and args.ask.count("/") == 1,
                    "请用 --session 场次编号 --ask 项目编号/追问编号。",
                )
                project_id, question_id = args.ask.split("/")
                session = store.lookup(store.read(home)["data"]["sessions"], args.session)
                entry = store.lookup(session["entries"], project_id)
                store.require(
                    entry and store.lookup(entry.get("followups", []), question_id),
                    "找不到本场的这道追问。",
                )
                target += "&ask=" + args.ask
            return emit({"ready": True, "url": server.start(home) + target})
        if a in ("project", "session", "faq"):
            raw = (
                args.file.read_text(encoding="utf-8-sig")
                if args.file
                else sys.stdin.buffer.read().decode("utf-8-sig")
            )
            result = store.write(home, a, json.loads(raw))
        else:
            state = store.read(home)
            d = state["data"]
            if a == "status":
                return emit(
                    dict(
                        version=VERSION,
                        revision=state["revision"],
                        url=server.running(home),
                        projects=len(d["projects"]),
                        sessions=len(d["sessions"]),
                        inbox=len(materials.listing(home, agent=True)),
                    )
                )
            if a == "inbox":
                end = time.monotonic() + min(180, args.wait)
                while True:
                    items = materials.listing(home, agent=True, done=args.all)
                    if items or time.monotonic() >= end:
                        return emit(items)
                    time.sleep(1.5)
            if a == "list":
                return emit(
                    {
                        k: [{"id": x["id"], "title": x["title"]} for x in d[k]]
                        for k in (
                            ("projects", "sessions", "faqs")
                            if d.get("faqs")
                            else ("projects", "sessions")
                        )
                    }
                    | {"inbox": len(materials.listing(home, agent=True))}
                )
            if a == "get":
                obj = store.lookup(d["projects"] + d["sessions"] + d.get("faqs", []), args.id)
                store.require(obj, "找不到这条记录。")
                return emit(obj)
    if not args.no_start:
        try:
            url = server.start(home)
            result["ready"] = True
            result["url"] = url + (
                "&" + a + "=" + result[a] if a in ("project", "session", "faq") else ""
            )
        except (OSError, ValueError) as exc:
            # The database transaction already committed. A retry should only start the UI.
            suffix = "" if a == "install" else " --" + a + " " + result[a]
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
    except (ValueError, OSError, TypeError, sqlite3.Error) as error:
        emit({"error": str(error)})
        sys.exit(1)
