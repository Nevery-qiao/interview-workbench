"""Ship one self-contained demo and the exact installer, runtime and skills from source."""

import subprocess
import sys
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from notes import RUNTIME, SKILLS, source_for

for script, args in [("build", ["--check"]), ("check_demo", [])]:
    subprocess.run([sys.executable, str(root / f"scripts/{script}.py"), *args], check=True)
target = root / "interview-notes.zip"
files = {
    "README.md": root / "README.md",
    "README.en.md": root / "README.en.md",
    **{
        name: root / name
        for name in ("CONTRIBUTING.md", "SECURITY.md", "CHANGELOG.md", "CODE_OF_CONDUCT.md")
    },
    "START.txt": root / "docs/start.txt",
    "AGENTS.md": root / "AGENTS.md",
    "showcase/mark.svg": root / "showcase/mark.svg",
}
for name in RUNTIME:
    path = source_for(name)
    files[path.relative_to(root).as_posix()] = path
for name in SKILLS:
    folder = root / ".agents/skills" / name
    for item in [
        folder / "SKILL.md",
        folder / "agents/openai.yaml",
        *(folder / "references").glob("*.md"),
        *(folder / "references").glob("*.json"),
    ]:
        files[item.relative_to(root).as_posix()] = item
for name in (
    "prd.md",
    "journey.md",
    "new-session.md",
    "cover.png",
    "cover-small.png",
    "journey/preview.png",
    "journey/project.png",
    "journey/first.png",
    "journey/second.png",
    "journey/trial.png",
    "practice.md",
    "project.md",
    "project-review.pdf",
    "project-review-en.pdf",
    "media/growth-zh.png",
    "media/systems-last-copy-zh.png",
    "media/operations-deadline-zh.png",
    "media/campus-no-metrics-zh.png",
    "install.md",
    "develop.md",
    "guide.md",
    "tour.md",
    "project.png",
    "question.png",
    "empty.png",
    "prompts.png",
    "ledger.png",
    "draft.png",
    "review.png",
    "inbox.png",
    "flow.png",
    "method.png",
    "materials.png",
    "in-session.png",
    "source.png",
    "tour.gif",
    "paragraph.png",
    "session.png",
    "resume.png",
    "table.png",
):
    files["docs/" + name] = root / "docs" / name
with zipfile.ZipFile(target, "w") as z:
    for name, source in sorted(files.items()):
        assert source.is_file() and not source.is_symlink()
        info = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
        info.external_attr = 0o100644 << 16
        z.writestr(info, source.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
print(target.name, len(files))
