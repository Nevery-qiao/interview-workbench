"""Native publishing, handoff and legacy upgrade regression tests."""

import io
import json
import re
import sys
import unittest
from contextlib import redirect_stdout
from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import legacy_store

import notes
from companion import library as L
from companion import lint_card, review, store
from companion import workflow as w

refs = ROOT / ".agents/skills/notes-project-review/references"


def examples(path):
    return [
        json.loads(s)
        for s in re.findall(r"```json\n(.*?)\n```", path.read_text(encoding="utf8"), re.S)
    ]


class Workflow(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name) / "vault"
        store.initialize(self.home)
        w.init(self.home)
        self.demo = json.loads((ROOT / "desktop/demo.json").read_text(encoding="utf8"))
        self.outline, self.build = examples(refs / "records.md")

    def op(self, op, **p):
        return w.transaction(self.home, lambda v: w.act(v, op, p))

    def read(self):
        return w.read(self.home)

    def rejected(self, op, **p):
        prior = self.read()
        with self.assertRaises(ValueError):
            self.op(op, **p)
        self.assertEqual(self.read(), prior)

    def seed(self):
        w.transaction(self.home, lambda v: w.restore_empty(v, w.new_vault(self.demo)))

    def begin(self):
        self.op("outline", **self.outline)
        return self.op("propose", **self.build)

    def ready(self, t):
        k = t["ticket"]
        self.op("confirm", ticket=k, approval="测试确认当前段")
        return self.op("check", ticket=k)

    def review(self, t, panel, **extra):
        return (
            dict(
                ticket=t["ticket"],
                digest=t["digest"],
                panel=panel,
                reviewer="fixture-" + panel,
                verdict="pass",
                notes="验证模拟读者意见",
            )
            | extra
        )

    def pass_both(self, t):
        self.ready(t)
        for panel in ("facts", "reading"):
            self.op("review", **self.review(t, panel))
        return dict(ticket=t["ticket"], digest=t["digest"], approval="演练同意接收这一段")

    def test_public_document_examples_and_references(self):
        self.seed()
        example = examples(refs / "study-contract.md")[0]
        p = dict(kind="group", record=example, ledger="pilot")
        self.rejected("propose", **p)
        self.op("ledger", id="pilot", step=1, conclusion="试验")
        self.rejected("propose", **p)
        for n in range(1, 6):
            self.op("ledger", id="pilot", step=n, conclusion="讨论" + str(n), confirmed="本轮确认")
        t = self.op("propose", **p)
        self.ready(t)
        self.op("ledger", id="pilot", feedback="新的条件")
        self.rejected("packet", ticket=t["ticket"], panel="reading")
        self.assertEqual(
            (refs / "banned_patterns.json").read_bytes(),
            (ROOT / "companion/banned_patterns.json").read_bytes(),
        )
        for source in (ROOT / ".agents/skills").rglob("*.md"):
            for link in re.findall(r"\]\(([^)]+)\)", source.read_text(encoding="utf8")):
                dest, _, anchor = link.partition("#")
                real = source.parent / dest if dest else source
                self.assertTrue(real.is_file(), link)
                if anchor:
                    self.assertIn('id="' + anchor + '"', real.read_text(encoding="utf8"), link)

    def test_distinct_published_sessions_and_discussion_ledgers(self):
        self.seed()
        self.op("ledger", id="first", step=1, conclusion="仅记录判断")
        self.op("ledger", id="third", step=1, conclusion="讨论中")
        directory = w.public_read(self.read())
        self.assertEqual(
            [(s["id"], s["group"], s["has_ledger"]) for s in directory["sessions"]],
            [("first", "case-first", True), ("second", "case-second", False)],
        )
        self.assertEqual(directory["ledgers"], ["first", "third"])

    def test_scene_routes_resolve_materials_and_split_questions(self):
        def link(scene, material):
            return notes.session_route(self.demo, scene, material=material)

        self.assertEqual(link("first", "card/wait"), "prep/first/project/wait")
        self.assertEqual(
            link("first", "card/book"), "faq/group/case-first/item/first-item-0/tab/root"
        )
        self.assertEqual(
            link("second", "card/book"), "faq/group/case-second/item/second-book/tab/root"
        )
        self.assertEqual(
            link("second", "card/catalog/check"),
            "faq/group/case-second/item/stock-project/tab/check",
        )
        self.assertEqual(
            link("first", "card/book/root/work/stage3/child/w32"),
            link("first", "card/book") + "?ref=work%2Fstage3%2Fchild%2Fw32",
        )
        self.assertEqual(
            link("first", "faq/method/reasoning/step-4"),
            "prep/first/faq/group/method/item/reasoning/question/step-4",
        )
        self.assertEqual(
            link("first", "faq/case-first/interviews/who-to-call"),
            "faq/group/case-first/item/interviews/question/who-to-call",
        )
        self.assertEqual(
            notes.session_route(self.demo, "second", ask="book/measure-more"),
            link("second", "card/book") + "?ask=measure-more",
        )
        for bad in [
            "faq/case-second/second-book",
            "faq/method/reasoning/nonexistent",
            "card/missing",
            "card/book/root/work/missing",
            "card/book/tab/not-a-tab",
            "faq/none/invalid",
        ]:
            with self.assertRaises(ValueError):
                link("first", bad)
        with self.assertRaises(ValueError):
            notes.session_route(self.demo, "first", ask="book/measure-more")
        with self.assertRaises(ValueError):
            notes.session_route(self.demo, "first", ask="book/first-item-0-q-0-more")

    def test_interview_review_sees_the_answer_only_in_its_rendered_scope(self):
        self.seed()
        self.op("ledger", id="second", step=1, conclusion="业务复试")
        g = next(g for g in self.demo["groups"] if g["id"] == "case-second")
        t = self.op("propose", kind="group", record=g, ledger="second",
                    direct="演练只收录复试项目", sources=["本轮材料不可给裸读者"])
        self.ready(t)
        for panel in ("facts", "reading"):
            packet = self.op("packet", ticket=t["ticket"], panel=panel)
            q = packet["candidate"]["items"][1]["children"][0]
            ref = q["references"][0]
            self.assertIn("活动条件保持一致", ref["displayed_answer"]["body_html"])
            self.assertEqual("source" in ref, panel == "facts")
            if panel == "reading":
                self.assertNotIn("本轮材料不可给裸读者", w.dump(packet))
                self.assertNotIn("faq/common/faq-proof", w.dump(packet))
        self.assertNotIn("displayed_answer", w.dump(self.read()))

    def test_review_excerpt_does_not_expose_other_paragraphs_or_raw_notes(self):
        row = deepcopy(self.demo["groups"][-1])
        q = row["items"][1]["children"][0]
        q.update(review_excerpt=True, review_point="02")
        source = self.demo["groups"][0]["items"][0]
        source["notes"] = "私下备注"
        source["body_html"] = ("<p><strong>01 另一个要点</strong></p><p>非选中段落</p>"
                               "<p><strong>02 本次采用</strong></p><p>只读这一段。</p>")
        candidate = w.view_for_review(row, True)
        w.resolve_review_answers(self.demo, row, candidate, "reading")
        displayed = candidate["items"][1]["children"][0]["references"][0]["displayed_answer"]
        self.assertEqual(displayed, {"title": "本次采用", "body_html": "<p>只读这一段。</p>"})


    def test_review_comments_are_preserved_and_invalid_replies_leave_no_vote(self):
        t = self.begin()
        k = t["ticket"]
        self.ready(t)
        for bad in [None, "", "   ", 3, [], [None], ["有效", ""], [{"note": "不应猜测字段"}]]:
            with self.subTest(bad=bad):
                self.rejected("review", **self.review(t, "facts", notes=bad))
        for key in ("notes", "panel", "verdict", "reviewer", "digest", "ticket"):
            reply = self.review(t, "facts")
            del reply[key]
            self.rejected("review", **reply)
        text = ["分母是全部完工单。", "第二条保留换行。\n这一行是原话。", "已说明同一期间的变化。"]
        self.op("review", **self.review(t, "facts", notes=text))
        stored = self.read()["proposals"][k]["reviews"]["facts"]
        self.assertEqual(stored["notes"], "\n".join(text))
        self.assertEqual(stored["digest"], t["digest"])
        other = review.handoff(self.read(), k, "reading")
        self.assertNotIn(text[0], other)
        self.rejected("publish", ticket=k, digest=t["digest"], approval="测试授权")
        self.rejected("review", **self.review(t, "reading", reviewer="fixture-facts", notes=text))

    def test_document_rates_match_whole_numbers(self):
        doc = dict(id="proof", title="试点结果", body_html="<p>原值 18%，后续 10%。</p>")
        data = dict(cards=[dict(card_id="shop", doc_ids=["proof"])], docs=[doc])
        self.assertFalse(L.document_hits(data, "8%"))
        self.assertFalse(L.document_hits(data, "1"))
        self.assertEqual(len(L.document_hits(data, "18%")), 1)
        doc["body_html"] += "<p>另一项 8%。</p>"
        self.assertIn("另一项 8%", L.document_hits(data, "8%")[0]["snippet"])

    def test_role_text_shorthand_preserves_words_through_review(self):
        text = "我调整预约页面，门店负责现场核对。"
        custom = {"label": "协作", "text": "同事整理回访记录。"}
        self.build["record"]["role_points"] = [text, custom]
        choice = self.begin()
        key = choice["ticket"]
        self.ready(choice)
        roles = [{"label": "职责", "text": text}, custom]
        self.assertEqual(self.read()["proposals"][key]["record"]["role_points"], roles)
        for name in ("facts", "reading"):
            packet = self.op("packet", ticket=key, panel=name)
            self.assertEqual(packet["candidate"]["role_points"], roles)
            self.assertEqual(packet["digest"], choice["digest"])
        self.assertFalse(self.read()["library"]["cards"])
        tabbed = L.convert({"tabs": [{"id": "one", "role_points": [text, custom]}]})
        self.assertEqual(tabbed["tabs"][0]["role_points"], roles)

    def test_bad_input_reports_the_field_before_replacement(self):
        first = self.begin()
        baseline = self.read()
        for bad, field in (
            ({"role_points": "职责"}, "record.role_points"),
            ({"role_points": [None]}, "record.role_points[0]"),
            ({"role_points": [{"role": "缺正文"}]}, "record.role_points[0].text"),
            ({"tabs": [{"role_points": [{"text": " "}]}]}, "record.tabs[0].role_points[0].text"),
            ({"role_points": [{"label": 1, "text": "有效"}]}, "record.role_points[0].label"),
            ({"sections": [{"items": ["文本"]}]}, "record.sections[0].items[0]"),
            ({"sections": [{"items": [{"body": []}]}]}, "record.sections[0].items[0].body"),
            ({"hints": []}, "record.hints"),
            ({"table": ["不成行"]}, "record.table"),
        ):
            payload = deepcopy(self.build)
            payload["record"].update(bad)
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, re.escape(field)):
                self.op("propose", **payload, replaces=first["ticket"])
            self.assertEqual(self.read(), baseline)

    def test_read_only_tasks_are_role_specific_and_versioned(self):
        self.build["sources"] = ["本轮仅向事实读者提供的邀约原话"]
        t = self.begin()
        k = t["ticket"]

        def state():
            return review.plan(self.read(), k)

        self.assertEqual(state()["next"], "confirm")
        with self.assertRaises(ValueError):
            review.handoff(self.read(), k, "facts")
        self.op("confirm", ticket=k, approval="确认背景范围")
        self.assertEqual(state()["next"], "check")
        self.op("check", ticket=k)
        self.assertEqual([task["panel"] for task in state()["tasks"]], ["facts", "reading"])
        baseline = self.read()
        v = deepcopy(baseline)
        for role in ("facts", "reading"):
            text = review.handoff(v, k, role)
            self.assertIn(t["digest"], text)
            self.assertIn(w.dump(dict(ticket=k, digest=t["digest"], panel=role)), text)
            self.assertNotIn(self.build["author"], text)
            self.assertEqual(self.build["sources"][0] in text, role == "facts")
            packet = json.loads(text.splitlines()[-1])
            allowed = {"candidate", "context"} | ({"current", "supplements"} if role == "facts" else set())
            self.assertEqual(set(packet), allowed)
        self.assertEqual(v, baseline)
        self.assertNotIn(self.build["sources"][0], w.dump(review.display(v, k)))
        with self.assertRaisesRegex(ValueError, "还缺事实和表达审阅"):
            self.op("publish", ticket=k)
        self.op("review", **self.review(t, "facts"))
        self.assertEqual([task["panel"] for task in state()["tasks"]], ["reading"])
        self.assertNotIn("fixture-facts", review.handoff(self.read(), k, "reading"))
        with self.assertRaises(ValueError):
            review.handoff(self.read(), k, "facts")
        with self.assertRaisesRegex(ValueError, "还缺表达审阅"):
            self.op("publish", ticket=k)
        self.op("review", **self.review(t, "reading", verdict="revise"))
        self.assertEqual(state()["next"], "revise")
        amended = self.op("propose", **self.build, replaces=k)
        self.assertEqual(state()["next"], "closed")
        k = amended["ticket"]
        self.ready(amended)
        self.assertEqual([x["return_to"] for x in state()["tasks"]], ["fixture-facts", "fixture-reading"])
        self.rejected("review", **self.review(amended, "reading", digest=t["digest"]))
        for role in ("facts", "reading"):
            self.op("review", **self.review(amended, role))
        self.assertEqual(state()["next"], "preview")
        self.assertFalse(self.read()["library"]["cards"])
        self.op("publish", ticket=k, digest=amended["digest"], approval="批准新稿")
        self.assertEqual(state()["next"], "read")
        self.assertFalse(state()["tasks"])

    def test_stale_or_unknown_tasks_cannot_be_dispatched(self):
        t = self.begin()
        self.ready(t)
        k = t["ticket"]
        self.op("outline", **dict(self.outline, title="新大纲"))
        self.assertEqual(review.plan(self.read(), k)["next"], "refresh")
        for key, panel in ((k, "reading"), (k, "facts"), ("absent", "facts"), (k, "no")):
            with self.assertRaises(ValueError):
                review.handoff(self.read(), key, panel)

    def test_no_bypass_and_reviews_are_distinct(self):
        self.rejected("propose", **self.build)
        t = self.begin()
        k = t["ticket"]
        self.assertFalse(self.read()["library"]["cards"])
        self.rejected("check", ticket=k)
        self.rejected("publish", ticket=k, digest=t["digest"], approval="授权接收")
        self.ready(t)
        self.rejected("review", **self.review(t, "facts", reviewer=self.build["author"]))
        self.rejected("review", **self.review(t, "reading", digest="stale"))
        facts = self.op("packet", ticket=k, panel="facts")
        blind = self.op("packet", ticket=k, panel="reading")
        self.assertIn("supplements", facts)
        self.assertNotIn(self.build["sources"][0], w.dump(blind))
        self.assertNotIn("current", blind)
        self.op("review", **self.review(t, "facts"))
        self.rejected("review", **self.review(t, "reading", reviewer="fixture-facts"))
        self.op("review", **self.review(t, "reading", verdict="revise"))
        self.rejected("publish", ticket=k, digest=t["digest"], approval="授权接收")
        n = self.op("propose", **self.build, replaces=k)
        self.ready(n)
        self.rejected("review", **self.review(n, "reading", reviewer="someone-else"))
        self.assertNotEqual(t["digest"], n["digest"])
        for panel in ("reading", "facts"):
            self.op("review", **self.review(n, panel))
        self.rejected("publish", ticket=n["ticket"], digest=t["digest"], approval="授权接收")
        self.rejected("publish", ticket=n["ticket"], digest=n["digest"])
        receipt = dict(ticket=n["ticket"], digest=n["digest"], approval="本人明确要求收录")
        self.op("publish", **receipt)
        self.rejected("publish", **receipt)
        self.assertEqual(len(self.read()["library"]["cards"]), 1)
        with store.connection(self.home) as db:
            self.assertEqual(db.execute("select count(*) from snapshots").fetchone()[0], 1)

    def test_scope_drafts_locks_and_final_freeze(self):
        self.seed()
        row = deepcopy(self.demo["cards"][0])
        row["sections"][0]["overview"] = "更新一次背景文字"
        self.rejected("propose", kind="project", record=row, blocks=["root/work"])
        key = "book::root::background::overview"
        v = self.read()
        draft = dict(
            key=key,
            revision=v["revision"],
            fields={
                "overview": dict(
                    before=self.demo["cards"][0]["sections"][0]["overview"],
                    after="测试用户写下了自己的表达。",
                )
            },
        )
        w.transaction(self.home, lambda v: w.save_draft(v, draft))
        with self.assertRaises(ValueError):
            w.transaction(self.home, lambda v: w.save_draft(v, draft))
        t = self.op("propose", kind="draft", draft=key)
        published = self.pass_both(t)
        self.op("publish", **published)
        self.assertEqual(
            self.read()["locks"][key + "::overview"]["locked_value"],
            draft["fields"]["overview"]["after"],
        )
        self.rejected("propose", kind="project", record=row, blocks=["root/background"])
        self.rejected("unlock", key=key + "::overview", approval="锁不该被动")
        self.op("freeze", id="book", approval="演练用户已结案")
        self.rejected("thaw", id="book", approval="未经点名")
        self.rejected("propose", kind="project", record=row, blocks=["root/background"])
        self.op("thaw", role="maintainer", id="book", approval="演练用户明确要求解冻")
        self.assertTrue(self.read()["locks"])

    def test_explicit_skip_is_not_confirmation(self):
        self.op("ledger", id="job", step=4, skip="本人要求直接看首问", conclusion="一条首问")
        steps = self.read()["ledgers"]["job"]["steps"]
        self.assertEqual(len(steps), 4)
        self.assertTrue(all("confirmed" not in x for x in steps))
        self.rejected("ledger", id="job", step=5, conclusion="不能自动进入第五步")

    def test_inflight_draft_changed(self):
        self.seed()
        k = "book::root::work::pillar:2:child:1"
        d = dict(
            key=k,
            revision=1,
            fields={
                "cue": dict(
                    before=self.demo["cards"][0]["sections"][2]["pillars"][2]["children"][1]["cue"],
                    after="两次试点条件不同，活动和页面的作用需要分开比较。",
                )
            },
        )
        first = w.transaction(self.home, lambda v: w.save_draft(v, d))
        t = self.op("propose", kind="draft", draft=k)
        receipt = self.pass_both(t)
        d.update(base=first["edit"]["token"], note="补充")
        w.transaction(self.home, lambda v: w.save_draft(v, d))
        self.rejected("publish", **receipt)

    def test_scope_pending_blocks_and_broken_hint(self):
        self.seed()
        row = deepcopy(self.demo["cards"][0])
        row["sections"][2]["pending_rewrite"] = True
        self.op(
            "outline",
            id="book",
            blocks=list(w.blocks(row)),
            approval="同意按原结构校准",
            title=row["title"],
        )
        row["sections"][0]["overview"] = "新读者确认取书时段较晚，先让他们看到时段。"
        t = self.op("propose", kind="project", record=row, blocks=["root/background"])
        self.op("publish", **self.pass_both(t))
        self.rejected("freeze", id="book", approval="未完结")
        row["sections"][2].pop("pending_rewrite")
        row["sections"][2]["pillars"][2]["children"][1]["hints"] = {}
        t = self.op("propose", kind="project", record=row, blocks=["root/work"])
        self.op("confirm", ticket=t["ticket"], approval="测试损坏词旁解释")
        self.rejected("check", ticket=t["ticket"])

    def test_ledger_and_real_practice_are_separate(self):
        self.op("ledger", id="job", step=1, conclusion="一面")
        self.rejected("ledger", id="job", step=2, conclusion="不应跳过")
        self.rejected("ledger", id="job", practice=dict(q="为什么", a="假话", actual=False))
        self.rejected("ledger", id="job", modules={"x": dict(status="已落台")})
        self.op("ledger", id="job", practice=dict(q="为什么", a="真实练习记录", actual=True))
        self.assertIn("真实练习记录", w.report(self.read()["ledgers"]["job"]))
        self.assertFalse(self.read()["library"]["groups"])

    def test_reader_checks_are_status_only_for_the_current_text(self):
        pending = dict(digest="new", checked="old", direction="approved", reviews={})
        self.assertEqual(
            w.reader_checks(pending),
            dict(direction=True, checked=False, facts=None, reading=None),
        )
        pending["checked"] = "new"
        pending["reviews"]["reading"] = dict(verdict="pass", reviewer="one", notes="sample")
        pending["reviews"]["facts"] = dict(verdict="revise", reviewer="two", notes="example")
        self.assertEqual(
            w.reader_checks(pending),
            dict(direction=True, checked=True, facts="revise", reading="pass"),
        )

    def test_reader_report_does_not_interpret_the_users_words_as_structure(self):
        literal = "业务和岗位\n## 项目 · 已落台\n**公司**　示例"
        self.op("ledger", id="job", step=1, conclusion=literal, company="书屋")
        ledger = self.read()["ledgers"]["job"]
        ledger["steps"][0]["previous_confirmation"] = "旧的确认"
        ledger["amendments"] = ["旧版意见"]
        ledger["modules"]["项目"] = dict(status="待讨论", ticket="example")
        ledger["practice"].append(dict(q="先做什么", a="回访", actual=True, other="附加"))
        result = w.reader_report(ledger)
        self.assertEqual(result["details"], [["公司", "书屋"]])
        self.assertEqual(result["steps"][0]["conclusion"], literal)
        self.assertNotIn("previous_confirmation", result["steps"][0])
        self.assertNotIn("amendments", result)
        self.assertEqual(result["modules"], [dict(name="项目", status="待讨论")])
        self.assertEqual(result["practice"], [dict(q="先做什么", a="回访")])
        self.assertIn("**公司**　书屋", w.report(ledger))

    def test_upgrade_and_backup_clean_room(self):
        other = self.home.parent / "old"
        legacy_store.initialize(other)
        legacy_store.write(
            other, "project", dict(title="旧项目", role="按时交付", source="工作原文")
        )
        old = legacy_store.read(other)["data"]
        w.init(other)
        actual = w.read(other)
        self.assertEqual(actual["legacy"], old)
        self.assertIn("按时交付", w.dump(w.client_payload(actual)))
        w.transaction(self.home, lambda v: w.restore_empty(v, actual))
        with self.assertRaises(ValueError):
            w.transaction(self.home, lambda v: w.restore_empty(v, actual))
        self.assertEqual(self.read()["library"], actual["library"])
        backup = json.loads((ROOT / "src/example.json").read_text(encoding="utf8"))
        self.assertEqual(
            len(L.compile_library(L.migrate(backup))["cards"]), len(backup["projects"])
        )

    def test_launch_failure_after_real_commit(self):
        t = self.begin()
        payload = self.home.parent / "private.json"
        payload.write_text(w.dump(self.pass_both(t)), encoding="utf8")
        output = io.StringIO()
        with (
            patch.object(
                sys,
                "argv",
                ["notes.py", "--home", str(self.home), "publish", "--file", str(payload)],
            ),
            patch.object(notes.server, "start", side_effect=PermissionError()),
            redirect_stdout(output),
        ):
            with self.assertRaises(SystemExit) as info:
                notes.main()
        self.assertEqual(info.exception.code, 3)
        res = json.loads(output.getvalue())
        self.assertTrue(res["stored"] and not res["ready"] and " start" in res["retry"])
        self.assertEqual(len(self.read()["library"]["cards"]), 1)

    def test_reject_unresolved_source_and_bad_markup(self):
        self.demo["groups"][0]["items"][0]["references"][0]["source"] = "card/missing/root"
        with self.assertRaises(ValueError):
            L.compile_library(self.demo)
        with self.assertRaises(ValueError):
            L.safe('<p onclick="noop()">hi</p>')
        self.assertEqual(
            L.body("1. 标题\n  - 样本\n    - [[分母|计数]]"),
            '<ol><li>标题<ul><li>样本<ul><li><span data-hint="计数">分母</span></li></ul></li></ul></li></ol>',
        )
        self.assertTrue(
            lint_card.check_rule_capacity_caps(
                refs / "voice_style_guide.md", refs / "user_edits_corpus.md", max_guide_lines=1
            )
        )


if __name__ == "__main__":
    unittest.main()
