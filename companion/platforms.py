"""Local platform signals, explicit installation targets, and read-only binding checks."""

import os
import shlex
import shutil
import subprocess
import sys
from pathlib import Path

from .store import require

SKILLS = ("notes-project-review", "notes-interview-prep")
SHARED = ".agents/skills"


def command(home, *args):
    parts = [sys.executable, str(home / "notes.py"), "--home", str(home), *args]
    return subprocess.list2cmdline(parts) if os.name == "nt" else shlex.join(parts)

# A desktop application is evidence of installation, never permission to alter it.
# The first directory is the platform's normal destination. Detect competing copies, too.
PLATFORMS = {
    "codex": ("Codex", ("codex",), ("Codex",), (SHARED, ".codex/skills")),
    "claude": ("Claude Code", ("claude",), ("Claude Code",), (".claude/skills",)),
    "antigravity": (
        "Antigravity", ("agy", "antigravity", "antigravity-ide"),
        ("Antigravity", "Antigravity IDE"),
        (".gemini/config/skills", SHARED, ".gemini/antigravity/skills"),
    ),
    "gemini": ("Gemini CLI", ("gemini",), (), (SHARED, ".gemini/skills")),
    "cursor": ("Cursor", ("cursor", "cursor-agent"), ("Cursor",), (".cursor/skills", SHARED)),
    "doubao": ("豆包工作", ("doubaowork", "doubao-work"), ("豆包工作", "DoubaoWork", "Doubao Work"), ()),
}

LINKS = {
    "linked": "两份技能已指向当前库，是否自动调用需在新会话实测",
    "partial": "两份技能不完整或命令已失效，请检查原安装",
    "conflict": "有同名技能或另一份资料库，保留原样",
    "missing": "未在常用位置找到绑定",
    "manual": "仅识别应用，未确认可直接安装技能的本机目录",
}


def roots(agent, user):
    paths = [user / part for part in PLATFORMS[agent][3]]
    if agent == "claude" and os.environ.get("CLAUDE_CONFIG_DIR"):
        paths = [Path(os.environ["CLAUDE_CONFIG_DIR"]).expanduser() / "skills"]
    if agent == "codex" and os.environ.get("CODEX_HOME"):
        paths[-1] = Path(os.environ["CODEX_HOME"]).expanduser() / "skills"
    return list(dict.fromkeys(path.resolve() for path in paths))


def active_hosts(env):
    """Use only affirmative runtime signals. A preferences folder is not a running agent."""
    return [name for name, present in [
        ("codex", env.get("CODEX_THREAD_ID") or env.get("CODEX_SESSION_ID")),
        ("claude", env.get("CLAUDECODE") == "1"),
        ("antigravity", env.get("ANTIGRAVITY_AGENT") == "1"),
        ("gemini", env.get("GEMINI_CLI") in ("1", "true")),
        ("cursor", env.get("CURSOR_AGENT") == "1"),
    ] if present]


def desktop_signals(user):
    """Probe specific known names only. Never launch a detected binary or traverse a home."""
    if sys.platform == "darwin":
        for base in (Path("/Applications"), user / "Applications"):
            for name, (_, _, labels, _) in PLATFORMS.items():
                for label in labels:
                    if (base / (label + ".app") / "Contents/Info.plist").is_file():
                        yield name, label
            cli = base / "ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex"
            if cli.is_file():
                yield "codex", "ChatGPT 内置 Codex"
    elif os.name == "nt":
        for key in ("LOCALAPPDATA", "ProgramFiles", "ProgramFiles(x86)"):
            base = os.environ.get(key)
            if not base:
                continue
            for name, (_, _, labels, _) in PLATFORMS.items():
                for label in labels:
                    for parent in (Path(base), Path(base) / "Programs"):
                        if any((parent / label / folder / (label + ".exe")).is_file()
                               for folder in ("", "Application")):
                            yield name, label


def signals(user):
    found = {agent: [] for agent in PLATFORMS}
    for agent in active_hosts(os.environ):
        found[agent].append("当前会话")
    for agent, label in desktop_signals(user):
        found[agent].append("应用 " + label)
    for name, (_, tools, _, _) in PLATFORMS.items():
        for tool in tools:
            if shutil.which(tool):
                found[name].append("命令 " + tool)
                continue
            for folder in (user / ".local/bin", user / ".npm-global/bin", user / ".cursor/bin"):
                executable = folder / (tool + (".exe" if os.name == "nt" else ""))
                if executable.is_file() and os.access(executable, os.X_OK):
                    found[name].append("命令 " + tool)
                    break
    return {key: list(dict.fromkeys(value)) for key, value in found.items()}


def occupied(base):
    return any((base / name).exists() or (base / name).is_symlink() for name in SKILLS)


def binding(paths, home, command):
    if not paths:
        return "manual"
    used = [base for base in paths if occupied(base)]
    if not used:
        return "missing"
    if len(used) != 1:
        return "conflict"
    ready = all((home / name).is_file() for name in (".notes-app", "notes.py", "notes.sqlite3"))
    for name in SKILLS:
        folder = used[0] / name
        if not folder.exists() and not folder.is_symlink():
            ready = False
            continue
        marker, skill = folder / ".notes-owner", folder / "SKILL.md"
        try:
            if (any(p.is_symlink() for p in (folder, marker, skill)) or not marker.is_file()
                    or marker.read_text(encoding="utf8") != str(home)):
                return "conflict"
            if not skill.is_file():
                ready = False
                continue
            text = skill.read_text(encoding="utf8")
            if ("name: " + name) not in text or command not in text or not (folder / "references/records.md").is_file():
                ready = False
        except (OSError, UnicodeError):
            return "conflict"
    return "linked" if ready else "partial"


def report(home, *, user=None, found=None):
    user = user or Path.home()
    found = signals(user) if found is None else found
    agents = []
    saved = saved_locations(home)
    for name, (label, _, _, _) in PLATFORMS.items():
        paths = roots(name, user)
        custom = name in saved and Path(saved[name]) not in paths
        if custom:
            paths.append(Path(saved[name]))
        status = binding(paths, home, command(home))
        evidence = found.get(name, [])
        message = LINKS[status]
        if status == "linked" and custom:
            message = "两份技能已写入自选目录，需确认平台能加载该位置"
        elif status == "linked" and name not in saved:
            message = "发现共享目录中的技能，实际加载取决于平台和版本"
        if not evidence and status == "manual":
            message = "未发现明确的安装信号，也未确认自动安装目录"
        agents.append(dict(
            id=name, name=label, detected=bool(evidence), evidence=evidence,
            binding=status, message=message, registered=name in saved,
            custom=custom, supports_install=bool(PLATFORMS[name][3]),
        ))
    return dict(
        agents=agents,
        active=active_hosts(os.environ),
        chat_ready=(home / "chat" / ".notes-owner").is_file(),
        notice="只查本机应用、命令和常用技能目录。未检测到不等于未安装。绑定成功不代表新会话已经调用。",
    )


def resolve(requests, directories, *, user=None, found=None, active=None):
    """Resolve every destination before writing. Never install to every discovered app implicitly."""
    user = user or Path.home()
    selected = requests or ["auto"]
    if "auto" in selected:
        require(len(selected) == 1, "auto 不能与指定平台混用。")
        active = active_hosts(os.environ) if active is None else active
        found = signals(user) if found is None else found
        candidates = active or [name for name in PLATFORMS if found.get(name)]
        require(len(candidates) == 1,
                "无法唯一确定当前助手。请先运行 agents，再用 --agent 指定要连接的平台。没有写入。")
        selected = candidates
    require(len(set(selected)) == len(selected), "同一平台只需指定一次。")
    if "manual" in selected:
        require(len(selected) == 1, "manual 只装工作台，不能与其他平台混用。")
        return selected, {}
    require(not directories or len(directories) == len(selected),
            "自选位置时，每个 --agent 需要一个对应的 --skills-dir。")
    locations = {}
    for index, agent in enumerate(selected):
        require(PLATFORMS[agent][3],
                PLATFORMS[agent][0] + " 尚无已验证的自动安装目录。可用 --agent manual 单独安装工作台。")
        if directories:
            base = directories[index].expanduser().resolve()
        else:
            choices = roots(agent, user)
            existing = [path for path in choices if occupied(path)]
            require(len(existing) <= 1, PLATFORMS[agent][0] + " 的多个目录有同名技能，请先核对原安装。")
            base = existing[0] if existing else choices[0]
            if not existing and SHARED in PLATFORMS[agent][3] and any(
                    peer in selected for peer in ("codex", "gemini")):
                base = (user / SHARED).resolve()
        locations.setdefault(base, []).append(agent)
    return selected, locations

REGISTRY = ".notes-connections.json"


def saved_locations(home):
    """Private installation metadata. Never use these paths as write destinations."""
    import json

    path = home / REGISTRY
    require(not path.is_symlink(), "安装位置清单是链接，请核对原安装。")
    if not path.exists():
        return {}
    data = json.loads(path.read_text(encoding="utf8"))
    require(isinstance(data, dict) and data.get("format") == 1 and isinstance(data.get("agents"), dict),
            "安装位置清单格式不符，请核对原安装。")
    for name, value in data["agents"].items():
        require(name in PLATFORMS and isinstance(value, str) and Path(value).is_absolute(),
                "平台的技能位置记录无效。")
    return data["agents"]


def remember(home, locations):
    import json
    from tempfile import NamedTemporaryFile

    agents = saved_locations(home)
    agents.update({name: str(base) for base, names in locations.items() for name in names})
    with NamedTemporaryFile(dir=home, mode="w", encoding="utf8", delete=False) as tmp:
        json.dump(dict(format=1, agents=agents), tmp, ensure_ascii=False)
    Path(tmp.name).replace(home / REGISTRY)
