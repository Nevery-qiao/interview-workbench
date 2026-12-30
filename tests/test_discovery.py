"""Offline tests of app signals, isolated installs and independent session bindings."""
import json
import os
import shlex
import shutil
import subprocess
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from companion import platforms as p


class Discovery(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = Path(tmp.name).resolve()
        self.user = self.base / "test user"
        self.user.mkdir()
        self.home = self.base / "saved notes"
        self.codex = self.user / ".agents/skills"
        self.claude = self.user / ".claude/skills"
        self.env = dict(os.environ, HOME=str(self.user), USERPROFILE=str(self.user),
                        CODEX_HOME=str(self.user / ".codex"), CLAUDE_CONFIG_DIR=str(self.claude.parent))
        for key in ("CODEX_SESSION_ID", "CODEX_THREAD_ID", "CLAUDECODE", "CURSOR_AGENT",
                    "GEMINI_CLI", "ANTIGRAVITY_AGENT", "INTERVIEW_NOTES_HOME"):
            self.env.pop(key, None)

    def run_cli(self, *parts, fail=False, home=None, env=None, root=ROOT, data=None):
        args = [sys.executable, str(root / "notes.py"), "--home", str(home or self.home)]
        out = subprocess.run(args + list(map(str, parts)), env=env or self.env, cwd=self.base,
                             input=json.dumps(data, ensure_ascii=False), text=True,
                             capture_output=True, timeout=20)
        self.assertEqual(bool(out.returncode), fail, out.stderr or out.stdout[:250])
        return json.loads(out.stdout)

    def install(self):
        return self.run_cli("install", "--agent", "codex", "--skills-dir", self.codex, "--no-start")

    def test_detection_never_runs_a_binary_or_treats_a_directory_as_an_app(self):
        (self.user / ".claude").mkdir()
        fake = self.base / "bin"
        fake.mkdir()
        sentinel = self.base / "started"
        tool = fake / "codex"
        tool.write_text(f'#!/bin/sh\ntouch "{sentinel}"\n', encoding="utf8")
        tool.chmod(0o755)
        env = {"PATH": str(fake)}
        with patch.dict(os.environ, env, clear=True), patch.object(p, "desktop_signals", return_value=[]):
            found = p.signals(self.user)
        self.assertFalse(sentinel.exists())
        self.assertFalse(found["claude"])
        if os.name != "nt":
            self.assertEqual(found["codex"], ["命令 codex"])
        self.assertFalse(self.home.exists())

    def test_current_agent_takes_precedence_and_ambiguous_cases_stop(self):
        found = {"claude": ["app"], "codex": ["command"]}
        self.assertRaises(ValueError, p.resolve, [], [], user=self.user, found=found, active=[])
        self.assertRaises(ValueError, p.resolve, ["auto"], [], user=self.user, found={}, active=[])
        self.assertRaises(ValueError, p.resolve, ["auto"], [], user=self.user, found=found,
                          active=["codex", "claude"])
        selected, _ = p.resolve([], [], user=self.user, found=found, active=["claude"])
        self.assertEqual(selected, ["claude"])
        self.assertEqual(p.resolve([], [], user=self.user, found={"cursor": ["app"]}, active=[])[0],
                         ["cursor"])
        self.assertFalse(self.home.exists())

    def test_desktop_names_require_real_markers(self):
        applications = self.user / "Applications"
        for product in ("豆包", "豆包工作", "Antigravity IDE", "Claude", "ChatGPT"):
            info = applications / (product + ".app") / "Contents/Info.plist"
            info.parent.mkdir(parents=True)
            info.touch()
        with patch.object(p.sys, "platform", "darwin"), patch.object(p, "Path", wraps=Path) as paths:
            paths.side_effect = lambda s: self.base / "not-found" if s == "/Applications" else Path(s)
            actors = set(p.desktop_signals(self.user))
            self.assertEqual(actors, {("doubao", "豆包工作"), ("antigravity", "Antigravity IDE")})
            (applications / "豆包工作.app/Contents/Info.plist").unlink()
            self.assertNotIn("doubao", dict(p.desktop_signals(self.user)))

    def test_no_guess_for_doubao_or_manual_install(self):
        reply = self.run_cli("install", "--agent", "doubao", "--skills-dir", self.codex, "--no-start", fail=True)
        self.assertIn("manual", reply["error"])
        self.assertFalse(self.home.exists())
        manual = self.run_cli("install", "--agent", "manual", "--no-start")
        self.assertFalse(manual["skills"])
        self.assertIsNone(manual["chat"])
        self.assertFalse(self.codex.exists())

    def test_directory_and_binding_survive_new_process_and_different_default(self):
        result = self.run_cli("install", "--agent", "auto", "--skills-dir", self.codex, "--no-start",
                              env=dict(self.env, CODEX_THREAD_ID="example"))
        self.assertEqual(result["platforms"], ["codex"])
        self.assertTrue((Path(result["chat"]) / "AGENTS.md").is_file())
        self.assertFalse((self.user / "AGENTS.md").exists())
        self.assertFalse(self.claude.exists())
        self.run_cli("ledger", data=dict(id="north", title="北区复试", company="虚构企业", role="运营",
                                         round="复试", step=1, conclusion="测试讨论内容"))
        other = self.base / "empty"
        other.mkdir()
        if os.name != "nt":
            for folder in result["skills"]:
                skill = (Path(folder) / "SKILL.md").read_text(encoding="utf8")
                self.assertIn(result["command"] + " list", skill)
                cmd = shlex.split(result["command"]) + ["list"]
                got = json.loads(subprocess.check_output(cmd, cwd=other, text=True,
                                 env=dict(self.env, INTERVIEW_NOTES_HOME=str(other))))
                self.assertEqual(got["ledger_index"][0]["title"], "北区复试")
                self.assertNotIn("测试讨论内容", str(got))
            self.assertFalse(any(other.iterdir()))
        report = self.run_cli("agents", root=self.home)
        self.assertNotIn(str(self.base), str(report))
        self.assertTrue(report["chat_ready"])
        self.assertEqual(next(a for a in report["agents"] if a["id"] == "codex")["binding"], "linked")

    def test_add_agent_without_restart_or_data_copy(self):
        receipt = self.install()
        self.run_cli("ledger", data=dict(id="test", title="样例复试", step=1, conclusion="复习范围"))
        db = self.home / "notes.sqlite3"
        before = db.read_bytes()
        reader = self.home / "notes.py"
        original = reader.stat().st_mtime_ns
        new = self.run_cli("connect", "--agent", "claude", "--skills-dir", self.claude)
        self.assertEqual(new["database"], receipt["database"])
        self.assertEqual(new["command"], receipt["command"])
        self.assertEqual(original, reader.stat().st_mtime_ns)
        self.assertEqual(before, db.read_bytes())
        self.assertTrue((self.home / "chat/CLAUDE.md").is_file())
        ambient = self.claude / p.SKILLS[0] / "references/records.md"
        ambient.write_text("local edit", encoding="utf8")
        self.run_cli("connect", "--agent", "claude", "--skills-dir", self.claude)
        self.assertEqual(ambient.read_text(encoding="utf8"), "local edit")
        self.assertEqual(self.run_cli("list")["ledgers"], ["test"])

    def test_multi_platform_conflict_never_writes_the_first_target(self):
        conflict = self.claude / p.SKILLS[1]
        conflict.mkdir(parents=True)
        (conflict / "SKILL.md").write_text("unrelated", encoding="utf8")
        self.run_cli("install", "--agent", "codex", "--agent", "claude", "--skills-dir",
                     self.codex, "--skills-dir", self.claude, "--no-start", fail=True)
        self.assertFalse(self.home.exists())
        self.assertFalse(self.codex.exists())
        self.assertEqual((conflict / "SKILL.md").read_text(encoding="utf8"), "unrelated")

    def test_other_vault_and_user_owned_chat_are_preserved(self):
        self.install()
        other = self.base / "another"
        self.run_cli("install", "--agent", "codex", "--skills-dir", self.codex, "--no-start",
                     home=other, fail=True)
        self.assertFalse(other.exists())
        (other / "chat").mkdir(parents=True)
        (other / ".notes-app").touch()
        doc = other / "chat/AGENTS.md"
        doc.write_text("personal project", encoding="utf8")
        self.run_cli("install", "--agent", "claude", "--skills-dir", self.claude, "--no-start",
                     home=other, fail=True)
        self.assertEqual(doc.read_text(encoding="utf8"), "personal project")
        self.assertFalse(self.claude.exists())

    def test_shared_directory_is_written_once(self):
        result = self.run_cli("install", "--agent", "codex", "--agent", "antigravity",
                              "--skills-dir", self.codex, "--skills-dir", self.codex, "--no-start")
        self.assertEqual(len(result["skills"]), 2)
        self.assertTrue((self.home / "chat/GEMINI.md").is_file())
        self.assertTrue((self.home / "chat/AGENTS.md").is_file())
        agents = {a["id"]: a for a in self.run_cli("agents")["agents"]}
        self.assertEqual(agents["antigravity"]["binding"], "linked")
        self.assertFalse(agents["gemini"]["registered"])
        self.assertEqual(agents["gemini"]["binding"], "linked")

    def test_reinstall_keeps_local_content_and_updates_untouched_templates(self):
        self.install()
        guide = self.codex / p.SKILLS[0] / "references/voice_style_guide.md"
        system_guide = self.home / "companion/voice_style_guide.md"
        custom = self.codex / p.SKILLS[1] / "references/delivery.md"
        for path in (guide, system_guide, custom):
            path.write_text("保留我的原句。", encoding="utf8")
        for _ in range(2):
            info = self.install()
            for path in (guide, system_guide, custom):
                self.assertIn(str(path), info["local_edits_kept"])
                self.assertEqual(path.read_text(encoding="utf8"), "保留我的原句。")
        from companion.installation import Templates
        stock = self.codex / p.SKILLS[0] / "references/records.md"
        manager = Templates(self.home)
        manager.update(stock, b"Next shipped version")
        self.assertEqual(stock.read_bytes(), b"Next shipped version")

    def test_legacy_edits_and_chat_follow_a_moved_skill_location(self):
        self.install()
        (self.home / ".notes-templates.json").unlink()
        (self.home / ".notes-app").write_text("0.8.0", encoding="utf8")
        guide = self.codex / p.SKILLS[0] / "references/user_edits_corpus.md"
        guide.write_text("用户自己的写作例子。", encoding="utf8")
        self.install()
        self.assertEqual(guide.read_text(encoding="utf8"), "用户自己的写作例子。")
        file = self.home / "chat/AGENTS.md"
        with file.open("a", encoding="utf8") as fp:
            fp.write("我习惯从工作中的一个选择聊起。")
        new = self.user / "other skills"
        self.codex.rename(new)
        self.run_cli("install", "--agent", "codex", "--skills-dir", new, "--no-start")
        text = file.read_text(encoding="utf8")
        for name in p.SKILLS:
            self.assertIn(str(new / name / "SKILL.md"), text)
        self.assertNotIn(str(self.codex), text)
        self.assertTrue(text.endswith("我习惯从工作中的一个选择聊起。"))
        self.assertFalse(self.codex.exists())

    def test_incomplete_download_stops_before_installing(self):
        source = self.base / "unpacked"
        for name in ("companion", ".agents"):
            shutil.copytree(ROOT / name, source / name)
        for name in ("notes.py", "LICENSE", "index.html"):
            shutil.copyfile(ROOT / name, source / name)
        (source / ".agents/skills" / p.SKILLS[0] / "references/review.md").unlink()
        reply = self.run_cli("install", "--agent", "codex", "--skills-dir", self.codex,
                             "--no-start", root=source, fail=True)
        self.assertIn("review.md", reply["error"])
        self.assertFalse(self.home.exists())
        self.assertFalse(self.codex.exists())

    def test_running_reader_and_link_survive_same_version_install(self):
        first = self.install()
        try:
            address = self.run_cli("start", root=self.home)["url"]
            self.run_cli("ledger", data=dict(id="one", title="一面", step=1, conclusion="只讨论范围"))
            self.install()
            self.assertEqual(first["database"], str(self.home / "notes.sqlite3"))
            self.assertEqual(self.run_cli("start", root=self.home)["url"], address)
            self.assertEqual(self.run_cli("list", root=self.home)["ledgers"], ["one"])
        finally:
            self.run_cli("stop", root=self.home)


if __name__ == "__main__":
    unittest.main()
