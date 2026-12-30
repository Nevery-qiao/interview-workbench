"""Loopback-only companion. No file browsing, external listeners or agent execution."""

import http.client
import json
import os
import secrets
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from . import materials, platforms, review
from . import workflow as wf
from .store import LIMIT, Conflict, require

ROOT = Path(__file__).resolve().parents[1]
RUNTIME = "running.json"


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, data, code=200):
        is_page = isinstance(data, bytes)
        raw = data if is_page else json.dumps(data, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header(
            "Content-Type", ("text/html" if is_page else "application/json") + "; charset=utf-8"
        )
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def original(self, key):
        files = materials.listing(self.server.home, agent=True, done=True)
        selected = next((row for row in files if row["id"] == key), None)
        require(selected, "原件副本不存在，仍可查看记录的摘要。")
        path = Path(selected["path"])
        require(not path.is_symlink() and path.is_file(), "没有找到原始材料。")
        raw = path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "application/octet-stream")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Disposition", "attachment")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def handle_request(self):
        app = self.server
        host = "127.0.0.1:" + str(app.server_port)
        if (
            self.headers.get("Host") != host
            or self.headers.get("Origin", "http://" + host) != "http://" + host
        ):
            return self.send({}, 403)
        url = urlsplit(self.path)
        query = parse_qs(url.query)
        if self.command == "GET" and url.path == "/":
            return self.send(app.page)
        if not secrets.compare_digest(
            self.headers.get("X-Notes-Key", "").encode(), app.key.encode()
        ):
            return self.send({}, 403)
        try:
            if self.command == "GET":
                if url.path == "/original":
                    return self.original(query.get("id", [""])[0])
                if url.path.startswith("/api/"):
                    if url.path == "/api/agents":
                        info = platforms.report(app.home)
                        info["chat"] = str(app.home / "chat") if info["chat_ready"] else None
                        return self.send(info)
                    v = wf.read(app.home)
                    if url.path == "/api/health":
                        pending = sum(
                            item["status"] not in ("published", "discarded")
                            for item in v["proposals"].values()
                        )
                        health = dict(
                            built_at=str(v["revision"]), status="ok",
                            pending=pending, ledgers=len(v["ledgers"]),
                        )
                        if "preview" in query:
                            ticket = query["preview"][0]
                            item = v["proposals"].get(ticket)
                            if item:
                                details = review.display(v, ticket)
                                health["preview"] = dict(step=details["step"], route=details["route"])
                            else:
                                health["preview"] = dict(step="closed")
                        return self.send(health)
                    if url.path == "/api/workbench":
                        return self.send(wf.client_payload(v, query.get("preview", [None])[0]))
                    if url.path == "/api/doc":
                        doc = wf.L.find(v["library"]["docs"], query.get("id", [""])[0])
                        require(doc, "底稿不存在。")
                        return self.send(
                            dict(
                                doc,
                                html=doc.get("body_html", "") + doc.get("table_html", ""),
                                rel_path="本机资料库",
                                updated_at=doc.get("date", ""),
                            )
                        )
                    if url.path == "/api/search":
                        term = query.get("q", [""])[0].lower()
                        hits = []
                        for c in v["library"]["cards"]:
                            if term in wf.dump(c).lower():
                                hits.append(
                                    dict(
                                        card_id=c["card_id"],
                                        title=c["title"],
                                        snippet=c.get("lead", ""),
                                    )
                                )
                        return self.send(
                            dict(
                                cards=hits,
                                details=[],
                                docs=[],
                                resume=[],
                                faq=[],
                                draft_hits=wf.L.document_hits(v["library"], term),
                            )
                        )
                    if url.path == "/api/drafts":
                        return self.send(
                            dict(
                                edits=v["drafts"],
                                count=len(v["drafts"]),
                                token=wf.digest(v["drafts"]),
                            )
                        )
                    if url.path == "/api/backup":
                        return self.send(v)
                    if url.path == "/api/review-task":
                        ticket = query.get("ticket", [""])[0]
                        panel = query.get("panel", [""])[0]
                        return self.send({"text": review.handoff(v, ticket, panel)})
                    if url.path == "/api/progress":
                        reader = query.get("view") == ["reader"]
                        report = wf.reader_report if reader else wf.report
                        info = dict(
                            ledgers={k: report(ledger) for k, ledger in v["ledgers"].items()},
                            locks=list(v["locks"]),
                            frozen=list(v["frozen"]),
                            drafts=len(v["drafts"]),
                            proposals=wf.public_read(v)["proposals"],
                        )
                        if reader:
                            info["scopes"] = {
                                k: v["proposals"][k]["scope"] for k in info["proposals"]
                            }
                            # Only show progress, never packets, reviewer identities or notes.
                            info["checks"] = {
                                k: wf.reader_checks(v["proposals"][k]) for k in info["proposals"]
                            }
                            info["pending"] = {
                                k: review.display(v, k) for k in info["proposals"]
                            }
                        return self.send(info)

                if url.path == "/materials":
                    return self.send({"files": materials.listing(app.home)})
                if url.path == "/health":
                    return self.send({"ready": True})
            elif self.command == "DELETE" and url.path == "/api/drafts":
                return self.send(wf.transaction(app.home, lambda v: wf.discard_drafts(v, query)))
            elif self.command == "POST":
                if url.path == "/stop":
                    self.send({"stopped": True})
                    threading.Thread(target=app.shutdown, daemon=True).start()
                    return
                size = int(self.headers.get("Content-Length", "0"))
                require(
                    0 < size <= (materials.MAX_FILE if url.path == "/materials" else LIMIT + 1024),
                    "文件为空或过大，本次未写入。",
                )
                raw = self.rfile.read(size)
                if url.path == "/api/drafts":
                    entry = json.loads(raw)
                    require(isinstance(entry, dict), "草稿格式错误。")
                    return self.send(wf.transaction(app.home, lambda v: wf.save_draft(v, entry)))
                if url.path == "/api/restore":
                    source = json.loads(raw)
                    require(isinstance(source, dict), "备份格式错误。")
                    return self.send(
                        wf.transaction(app.home, lambda v: wf.restore_empty(v, source))
                    )
                if url.path == "/materials":
                    return self.send(
                        materials.put(
                            app.home,
                            query.get("name", [""])[0],
                            query.get("kind", ["auto"])[0],
                            raw,
                        )
                    )
                if url.path == "/remove":
                    return self.send(materials.remove(app.home, raw.decode("utf8")))
            self.send({}, 404)
        except Conflict as exc:
            self.send({"error": str(exc)}, 409)
        except ValueError as exc:
            self.send({"error": str(exc)}, 400)
        except (TypeError, KeyError, IndexError, AttributeError, OSError):
            self.send({"error": "无法读取当前资料。请检查文件、格式或可用空间后重试。"}, 400)

    do_POST = do_GET = do_DELETE = handle_request


def serve(home, port=0):
    require(not running(home), "工作台已在运行，使用 status 取得链接。")
    filename = home / RUNTIME
    app = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    app.home = home
    app.key = secrets.token_urlsafe(32)
    html = (ROOT / "index.html").read_text(encoding="utf8")
    app.page = (
        html.replace("connect-src 'none'", "connect-src 'self'")
        .replace('<html lang="zh-CN">', '<html lang="zh-CN" data-shared="true">')
        .encode()
    )
    info = {"port": app.server_port, "key": app.key}
    tmp = home / (RUNTIME + "." + str(os.getpid()))
    tmp.write_text(json.dumps(info), encoding="utf8")
    tmp.replace(filename)
    try:
        app.serve_forever(poll_interval=0.15)
    finally:
        app.server_close()
        if filename.exists() and json.loads(filename.read_text()) == info:
            filename.unlink()


def running(home, stop=False):
    try:
        info = json.loads((home / RUNTIME).read_text(encoding="utf8"))
        port = int(info["port"])
        conn = http.client.HTTPConnection("127.0.0.1", port, timeout=2)
        try:
            conn.request(
                "POST" if stop else "GET",
                "/stop" if stop else "/health",
                headers={"X-Notes-Key": info["key"]},
            )
            resp = conn.getresponse()
            if resp.status == 200 and json.loads(resp.read()).get("stopped" if stop else "ready"):
                return f"http://127.0.0.1:{port}/#key={info['key']}"
        finally:
            conn.close()
    except PermissionError:
        raise ValueError("当前环境无法访问本机端口，请在允许回环连接的环境运行。") from None
    except (OSError, KeyError, ValueError, TypeError, http.client.HTTPException):
        return None


def start(home):
    from .store import connection

    # Serialize simultaneous launches. The child can serve health checks before reading data.
    with connection(home) as lock:
        lock.execute("BEGIN IMMEDIATE")
        url = running(home)
        if url:
            return url
        kwargs = (
            {"start_new_session": True}
            if os.name != "nt"
            else {
                "creationflags": subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.DETACHED_PROCESS
            }
        )
        # Keep serving the installed version even if the download is moved or removed.
        installed = home / "notes.py"
        script = installed if (home / ".notes-app").is_file() and installed.is_file() else ROOT / "notes.py"
        cmd = [sys.executable, str(script), "--home", str(home), "serve"]
        with (home / "service.log").open("ab") as log:
            child = subprocess.Popen(
                cmd,
                stdin=subprocess.DEVNULL,
                stdout=log,
                stderr=log,
                cwd=home,
                close_fds=True,
                **kwargs,
            )
        for _ in range(80):
            time.sleep(0.06)
            url = running(home)
            if url:
                return url
            if child.poll() is not None:
                break
    raise ValueError(f"检查本机回环端口权限和 {home / 'service.log'}。")
