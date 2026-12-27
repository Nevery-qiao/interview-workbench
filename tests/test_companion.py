"""Regression tests using a temporary installation only."""

import json
import subprocess
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from companion import materials, store  # noqa: E402


class SharedNotebook(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name) / "空白资料库"
        store.initialize(self.home)

    def write(self, **values):
        return store.write(self.home, "project", values)

    def read(self):
        return store.read(self.home)

    def test_shared_example_and_section_references(self):
        example = json.loads((ROOT / "src/example.json").read_text(encoding="utf8"))
        store.replace(self.home, {"revision": 0, "data": example})
        p = self.read()["data"]["projects"][0]
        self.assertEqual("book", p["id"])
        sec = next(x for x in p["sections"] if x["id"] == "work")
        original = sec["pillars"][2]["children"][1]
        self.assertEqual("w32", original["id"])
        patch = [
            {
                "id": "work",
                "pillars": [{"id": "stage3", "children": [{"id": "w32", "cue": "候选提词"}]}],
            }
        ]
        receipt = self.write(id="book", sections=patch)
        self.assertIn("w32.cue", receipt["pending"])
        data = self.read()["data"]
        new = data["projects"][0]["sections"][2]["pillars"][2]["children"][1]
        self.assertEqual(original["cue"], new["cue"])
        self.assertEqual("候选提词", new["pending"]["cue"])
        self.assertEqual(data["faqs"], example["faqs"])
        self.assertEqual(data["sessions"], example["sessions"])
        self.assertEqual(data["projects"][1:], example["projects"][1:])
        self.assertEqual(receipt["revision"], self.write(id="book", sections=patch)["revision"])

    def test_invalid_links_do_not_poison_database(self):
        p = self.write(
            source="项目", sections=[{"id": "main", "label": "背景", "overview": "原文"}]
        )["project"]
        before = self.read()
        for row in [
            {"id": "point", "title": "问题", "refs": ["missing"]},
            {"id": "point", "title": "问题", "body": "[[缺解释]]"},
            {"id": "point", "title": "问题", "body": "原答", "sources": ["missing"]},
            {"id": "main", "title": "重复编号", "body": "重复"},
        ]:
            with self.assertRaises(ValueError):
                self.write(id=p, sections=[{"id": "main", "items": [row]}])
        with self.assertRaises(ValueError):
            store.write(
                self.home,
                "session",
                {
                    "title": "虚构岗位",
                    "entries": [
                        {"id": p, "followups": [{"id": "q", "at": "unknown", "q": "哪个项目？"}]}
                    ],
                },
            )
        with self.assertRaises(ValueError):
            store.write(self.home, "faq", {"title": "取舍", "refs": [p + "/gone"]})
        self.assertEqual(before, self.read())

    def test_published_skill_examples_and_partial_updates(self):
        import re

        files = list((ROOT / ".agents/skills").glob("*/references/records.md"))
        self.assertEqual(2, len(files))
        self.assertEqual(files[0].read_bytes(), files[1].read_bytes())
        cases = re.findall(r"```json\n(.*?)\n```", files[0].read_text(encoding="utf8"), re.S)
        self.assertEqual(3, len(cases))
        p = self.write(**json.loads(cases[0]))["project"]
        for kind, raw in zip(["faq", "session"], cases[1:]):
            store.write(self.home, kind, json.loads(raw.replace("PROJECT", p)))
        self.write(
            id=p,
            sections=[
                {
                    "id": "work",
                    "pillars": [
                        {
                            "id": "path",
                            "children": [{"id": "new", "title": "第二步", "body": "核对库存"}],
                        }
                    ],
                }
            ],
        )
        data = self.read()["data"]
        self.assertEqual(2, len(data["projects"][0]["sections"][2]["pillars"][0]["children"]))
        self.assertEqual(data["faqs"][0]["refs"], [p + "/timing"])
        self.assertEqual(data["sessions"][0]["entries"][0]["followups"][0]["at"], "timing")

    def test_existing_short_record_can_grow_tabs_without_losing_edits(self):
        key = self.write(source="一个真实动作", role="我负责回访")["project"]
        self.write(
            id=key,
            company="学校",
            tabs=[
                {
                    "id": "pilot",
                    "label": "试点",
                    "sections": [
                        {
                            "id": "work",
                            "label": "主要工作",
                            "items": [
                                {"id": "visit", "title": "回访", "cue": "原提词", "body": "原文"}
                            ],
                        }
                    ],
                }
            ],
        )
        self.assertEqual(self.read()["data"]["projects"][0]["role"], "我负责回访")
        rec = self.write(
            id=key,
            tabs=[
                {
                    "id": "pilot",
                    "sections": [{"id": "work", "items": [{"id": "visit", "body": "新提议"}]}],
                }
            ],
        )
        self.assertIn("visit.body", rec["pending"])

    def test_project_before_any_job_and_retry(self):
        item = self.write(source="我做过一轮访谈。", role="访谈")
        self.assertFalse(self.write(source="我做过一轮访谈。", role="访谈")["created"])
        self.assertEqual(item["revision"], self.read()["revision"])
        self.assertEqual([], self.read()["data"]["sessions"])

    def test_manual_fields_including_intentional_blanks_are_kept(self):
        item = self.write(source="口述", role="我设计了界面")
        old = self.read()
        p = old["data"]["projects"][0]
        p.update(protected=["role"], role="")
        store.replace(self.home, old)
        response = self.write(id=item["project"], role="我负责全链路", decision="先做原型")
        self.assertEqual(["role"], response["pending"])
        self.assertEqual(["decision"], response["changed"])
        self.assertEqual("", self.read()["data"]["projects"][0]["role"])
        with self.assertRaises(store.Conflict):
            store.replace(self.home, old)
        self.assertEqual("先做原型", self.read()["data"]["projects"][0]["decision"])

    def test_failure_does_not_mark_file_done_or_change_records(self):
        m = materials.put(self.home, "测试原件.pdf", "project", b"unmodified")
        before = self.read()
        with self.assertRaises(ValueError):
            self.write(source="错误编号", consume=[m["id"], "missing"])
        self.assertEqual(before, self.read())
        path = Path(materials.listing(self.home, True)[0]["path"])
        self.assertEqual(b"unmodified", path.read_bytes())
        self.write(source="来自原件", consume=[m["id"]])
        self.assertEqual([], materials.listing(self.home, True))
        self.assertTrue(materials.listing(self.home)[0]["processed"])
        materials.remove(self.home, m["id"])
        self.assertFalse(path.exists())
        self.assertEqual(1, len(self.read()["data"]["projects"]))

    def test_two_rounds_share_only_the_project(self):
        p = self.write(source="校园项目")["project"]
        entry = {
            "id": p,
            "questions": ["谁提出的？"],
            "history": [{"q": "谁提出的？", "a": "我提出的"}],
        }
        first = {"title": "甲 · 一面", "entries": [entry]}
        for _ in range(2):
            store.write(self.home, "session", first)
        store.write(self.home, "session", {"title": "甲 · 二面", "entries": [{"id": p}]})
        one, two = reversed(self.read()["data"]["sessions"])
        self.assertEqual(1, len(one["entries"][0]["history"]))
        self.assertEqual([], two["entries"][0]["history"])
        self.assertEqual([], two["entries"][0]["questions"])

    def test_jd_only_and_attach_later(self):
        row = store.write(self.home, "session", {"jd": "今天发布\n岗位名称：前端工程师"})
        self.assertEqual("前端工程师", row["title"])
        self.assertFalse(row["projects"])
        key = self.write(source="课程作业")["project"]
        store.write(self.home, "session", {"id": row["session"], "entries": [{"id": key}]})
        self.assertTrue(self.read()["data"]["sessions"][0]["entries"][0]["main"])

    def test_old_backup_and_invalid_links(self):
        p = self.write(source="项目")["project"]
        store.write(self.home, "session", {"title": "测试", "entries": [{"id": p}]})
        before = self.read()
        old = json.loads(json.dumps(before))
        del old["data"]["projects"][0]["gap"]
        store.replace(self.home, old)
        before = self.read()
        with self.assertRaises(ValueError):
            store.write(self.home, "session", {"title": "新岗位", "entries": [{"id": "unknown"}]})
        self.assertEqual(before, self.read())

    def test_failed_launch_reports_saved_record_and_exact_recovery(self):
        import contextlib
        import io
        from unittest.mock import patch

        import notes

        payload = self.home.parent / "request.json"
        payload.write_text(json.dumps({"source": "校园借阅"}), encoding="utf8")
        output = io.StringIO()
        with (
            patch.object(
                sys,
                "argv",
                ["notes.py", "--home", str(self.home), "project", "--file", str(payload)],
            ),
            patch.object(notes.server, "start", side_effect=PermissionError()),
            contextlib.redirect_stdout(output),
        ):
            with self.assertRaises(SystemExit) as exit_info:
                notes.main()
        receipt = json.loads(output.getvalue())
        self.assertEqual(3, exit_info.exception.code)
        self.assertTrue(receipt["stored"])
        self.assertFalse(receipt["ready"])
        self.assertIn(" start --project " + receipt["project"], receipt["retry"])
        self.assertEqual([receipt["project"]], [x["id"] for x in self.read()["data"]["projects"]])

    def test_existing_unrelated_skills_prevent_any_install_writes(self):
        home = self.home.parent / "other"
        base = self.home.parent / "skills"
        skill = base / "notes-project-review" / "SKILL.md"
        skill.parent.mkdir(parents=True)
        skill.write_text("unrelated local skill", encoding="utf8")
        cmd = [
            sys.executable,
            str(ROOT / "notes.py"),
            "--home",
            str(home),
            "install",
            "--agent",
            "codex",
            "--skills-dir",
            str(base),
            "--no-start",
        ]
        result = subprocess.run(cmd, capture_output=True)
        self.assertNotEqual(0, result.returncode)
        self.assertFalse(home.exists())
        self.assertEqual("unrelated local skill", skill.read_text(encoding="utf8"))
        self.assertFalse((base / "notes-interview-prep").exists())


if __name__ == "__main__":
    unittest.main()
