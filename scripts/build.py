"""Package the full native workbench and an isolated, entirely fictional sample."""

import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from companion.library import compile_library


def generate():
    web = root / "desktop"

    def source(name):
        return (web / name).read_text(encoding="utf-8")

    demo = compile_library(json.loads(source("demo.json")))
    text = source("template.html")
    for key, value in [
        ("STYLE", source("app.css") + "\n" + source("host.css") + "\n" + source("workflow.css") + "\n" + source("reader.css")),
        ("DEMO", json.dumps(demo, ensure_ascii=False).replace("<", r"\u003c")),
        ("HOST", source("host.js")),
        ("CLIENT", source("workflow.js") + "\n" + source("app.js")),
    ]:
        assert "</script" not in value.lower()
        text = text.replace("/*" + key + "*/", value)
    return text.rstrip() + "\n"


if __name__ == "__main__":
    dest = root / "index.html"
    if "--check" in sys.argv:
        assert dest.read_text(encoding="utf8") == generate()
    else:
        dest.write_bytes(generate().encode())
