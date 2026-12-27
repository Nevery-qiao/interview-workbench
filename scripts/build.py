"""Build a self-contained offline page, including both conversational skills."""

import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
src = root / "src"


def read(path):
    return path.read_text(encoding="utf-8").strip()


def skill(name):
    raw = read(root / ".agents/skills" / name / "SKILL.md")
    assert raw.count("<!-- prompt -->") == raw.count("<!-- /prompt -->") == 1
    return raw.split("<!-- prompt -->")[1].split("<!-- /prompt -->")[0].strip()


def build():
    result = read(src / "template.html")
    for marker, filename in [
        ("/*CSS*/", "style.css"),
        ("/*WBSTYLE*/", "workbench.css"),
        ("/*READERSTYLE*/", "reader.css"),
        ("<!--SIDEBAR-->", "sidebar.html"),
        ("/*BOOK*/", "book.js"),
        ("/*WORKBENCH*/", "workbench.js"),
        ("/*READER*/", "reader.js"),
        ("<!--ART-->", "art.svg"),
        ("/*CORE*/", "core.js"),
        ("/*COACH*/", "coach.js"),
        ("/*SHARED*/", "shared.js"),
        ("/*OPENERS*/", "openers.js"),
        ("/*APP*/", "app.js"),
    ]:
        assert result.count(marker) == 1
        result = result.replace(marker, read(src / filename))
    result = result.replace(
        "/*DEMO*/",
        json.dumps(json.loads(read(src / "example.json")), ensure_ascii=False).replace(
            "<", r"\u003c"
        ),
    )
    data = {k: skill(k) for k in ["notes-project-review", "notes-interview-prep"]}
    return (
        result.replace("/*SKILLS*/", json.dumps(data, ensure_ascii=False).replace("<", r"\u003c"))
        + "\n"
    )


output = root / "index.html"
if "--check" in sys.argv:
    if output.read_text(encoding="utf-8") != build():
        sys.exit("Run python3 scripts/build.py to refresh index.html")
else:
    output.write_bytes(build().encode("utf-8"))
