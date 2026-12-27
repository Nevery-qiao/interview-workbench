"""Build the small end-user archive from an explicit list of public files."""
from pathlib import Path
import subprocess
import sys
import zipfile

root = Path(__file__).resolve().parents[1]
subprocess.run([sys.executable, str(root / "scripts/build.py"), "--check"], check=True)
target = root / "interview-notes.zip"
with zipfile.ZipFile(target, "w") as package:
    for name, source in [
        ("index.html", "index.html"),
        ("START.txt", "docs/start.txt"),
        ("LICENSE", "LICENSE"),
    ]:
        info = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
        info.external_attr = 0o100644 << 16
        package.writestr(info, (root / source).read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
print(target.name)
