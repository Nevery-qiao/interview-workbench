"""Track shipped templates so upgrades leave personal writing rules intact."""

import hashlib
import json
from pathlib import Path
from tempfile import NamedTemporaryFile

from .store import require

MANIFEST = ".notes-templates.json"
RULES = {"voice_style_guide.md", "user_edits_corpus.md", "banned_patterns.json"}


def replace_bytes(path, data):
    """Keep the previous file usable if writing its replacement fails."""
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        staged = Path(tmp.name)
        try:
            tmp.write(data)
            tmp.flush()
        except OSError:
            tmp.close()
            staged.unlink(missing_ok=True)
            raise
    try:
        staged.replace(path)
    finally:
        staged.unlink(missing_ok=True)


class Templates:
    """A local index of factory versions. Never use any stored key as a write path."""

    def __init__(self, home):
        self.file = home / MANIFEST
        self.kept = []
        require(not self.file.is_symlink(), "模板记录指向其他位置，未覆盖。")
        self.stamps = {}
        if self.file.exists():
            record = json.loads(self.file.read_text(encoding="utf8"))
            require(isinstance(record, dict) and record.get("format") == 1
                    and isinstance(record.get("files"), dict), "安装模板记录损坏，原文件未改动。")
            self.stamps = record["files"]
        version = home / ".notes-app"
        self.previous = version.read_text(encoding="utf8").strip() if version.is_file() else ""

    def update(self, path, data):
        """Change only unedited templates. Track the shipped, never the edited, content."""
        key = str(path)
        proposed = hashlib.sha256(data).hexdigest()
        previous = self.stamps.get(key)
        self.stamps[key] = proposed
        if path.exists():
            current = path.read_bytes()
            if current == data:
                return
            # v0.8.0 shipped these same skill templates, without a manifest.
            # Older versions used a different binding. Keep their local rule files.
            edited = (hashlib.sha256(current).hexdigest() != previous if previous else
                      self.previous == "0.8.0" or path.name in RULES or not self.previous)
            if edited:
                self.kept.append(key)
                return
        replace_bytes(path, data)

    def save(self):
        data = json.dumps(dict(format=1, files=self.stamps), ensure_ascii=False, sort_keys=True)
        if not self.file.exists() or self.file.read_bytes() != data.encode("utf8"):
            replace_bytes(self.file, data.encode("utf8"))
