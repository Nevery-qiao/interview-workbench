"""Build a stand-alone set of printable, bilingual practice materials."""

import json
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from build_pages import ROOT, WEB, cardname


def generate():
    cases = json.loads((WEB / "rounds.json").read_text(encoding="utf8"))
    target = ROOT / "interview-practice.zip"
    cards = [
        cardname(case, lang, index) for case in cases for lang in ["zh", "en"] for index in range(3)
    ]
    files = {f"docs/media/{name}": ROOT / "docs/media" / name for name in cards}
    for name in ["practice.md", "project.md", "project-review.pdf", "project-review-en.pdf"]:
        files["docs/" + name] = ROOT / "docs" / name
    files["LICENSE"] = ROOT / "LICENSE"
    files["START.txt"] = ROOT / "docs/practice-start.txt"
    with ZipFile(target, "w") as z:
        for name, src in sorted(files.items()):
            if not src.is_file() or src.is_symlink():
                raise ValueError("Missing practice asset: " + name)
            info = ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            info.external_attr = 0o100644 << 16
            z.writestr(info, src.read_bytes(), compress_type=ZIP_DEFLATED)
    print(target.name, len(files))


if __name__ == "__main__":
    generate()
