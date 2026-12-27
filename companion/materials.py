"""Hand the original bytes to an authorized local Agent. No OCR or cloud API."""

import secrets
from pathlib import Path

from .store import check_id, connection, require

MAX_FILE = 32 * 1024 * 1024
TYPES = {
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".heic",
    ".tif",
    ".tiff",
    ".pdf",
    ".txt",
    ".md",
    ".csv",
    ".docx",
    ".pptx",
    ".xlsx",
    ".doc",
    ".ppt",
    ".xls",
    ".rtf",
    ".pages",
    ".odt",
}


def put(home, name, kind, body):
    ext = Path(name).suffix.lower()
    require(ext in TYPES and len(name) <= 255, "请选择图片、PDF、办公文档或文本。")
    require(kind in ("auto", "job", "project"), "未知的材料类别。")
    require(0 < len(body) <= MAX_FILE, "单个文件上限 32 MB，不能是空文件。")
    key = secrets.token_hex(12)
    folder = home / "inbox"
    folder.mkdir(exist_ok=True, mode=0o700)
    dest = folder / (key + ext)
    with dest.open("xb") as out:
        out.write(body)
    try:
        with connection(home) as db:
            db.execute("INSERT INTO materials VALUES(?,?,?,?,0)", (key, name, ext, kind))
    except Exception:
        dest.unlink(missing_ok=True)
        raise
    return {"id": key, "name": name}


def listing(home, agent=False, done=False):
    with connection(home) as db:
        rows = db.execute("SELECT id,name,ext,kind,done FROM materials ORDER BY rowid").fetchall()
    items = []
    for key, name, ext, kind, processed in rows:
        if agent and processed and not done:
            continue
        item = dict(id=key, name=name, kind=kind, processed=bool(processed))
        if agent:
            item["path"] = str(home / "inbox" / (key + ext))
        items.append(item)
    return items


def remove(home, key):
    check_id(key)
    with connection(home) as db:
        row = db.execute("SELECT ext FROM materials WHERE id=?", (key,)).fetchone()
        require(row and row[0] in TYPES, "材料不存在。")
        (home / "inbox" / (key + row[0])).unlink(missing_ok=True)
        db.execute("DELETE FROM materials WHERE id=?", (key,))
    return {"removed": key}
