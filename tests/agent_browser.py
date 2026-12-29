"""Isolated end-to-end workflow. Synthetic test approvals never leave the test directory."""

import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from companion import workflow as w


def run(folder, channel, shots):
    home = folder / "my library"
    skills = folder / "user" / "skills"

    def call(*parts, data=None, install=False, failed=False):
        src = (root if install else home) / "notes.py"
        r = subprocess.run(
            [sys.executable, str(src), *parts],
            input=json.dumps(data, ensure_ascii=False).encode(),
            capture_output=True,
        )
        if bool(r.returncode) != failed:
            raise AssertionError((parts, r.stdout.decode()[:300], r.stderr.decode()[:180]))
        return json.loads(r.stdout)

    def setup():
        receipt = call(
            "--home",
            str(home),
            "install",
            "--agent",
            "codex",
            "--skills-dir",
            str(skills),
            install=True,
        )
        assert len(receipt["skills"]) == 2
        for path in receipt["skills"]:
            assert receipt["command"] in (Path(path) / "SKILL.md").read_text(encoding="utf8")
            for ref in (root / ".agents/skills" / Path(path).name / "references").glob("*.*"):
                assert (Path(path) / "references" / ref.name).read_bytes() == ref.read_bytes()
        return receipt["url"]

    def candidate(payload):
        n = call("propose", data=payload)
        arg = {"ticket": n["ticket"]}
        call("confirm", data=dict(**arg, approval="测试用户认可这一个区块。"))
        call("check", data=arg)
        for panel in ["facts", "reading"]:
            packet = call("packet", data=dict(**arg, panel=panel))
            assert ("supplements" in packet) == (panel == "facts")
            call(
                "review",
                data=dict(
                    **arg,
                    panel=panel,
                    verdict="pass",
                    digest=n["digest"],
                    reviewer="mock-" + panel,
                    notes="自动化流程测试的模拟意见，仅验证记录关联",
                ),
            )
        return dict(**arg, digest=n["digest"], approval="测试用户授权接收这一个区块。")

    def test(browser):
        url = setup()
        assert urlsplit(url).hostname == "127.0.0.1"
        p = browser.new_page(viewport={"width": 1350, "height": 840})
        errors = []
        p.on("pageerror", lambda e: errors.append(e.stack[:270]))
        p.set_default_timeout(2900)

        def shot(name):
            if shots:
                shots.mkdir(parents=True, exist_ok=True)
                p.screenshot(path=shots / (name + ".png"))

        app = p.locator("#app")

        def visit(link, phrase):
            p.goto("about:blank")
            p.goto(link)
            expect(app).to_contain_text(phrase, timeout=3700)
            assert "#key=" not in p.url and not errors, errors

        try:
            visit(url, "从一段经历开始")
            shot("empty")
            p.locator('[data-go="prep"]').click()
            expect(app).to_contain_text("还没有收录面试")
            p.locator('#app [data-go="library"]').click()
            expect(app).to_contain_text("从一段经历开始")
            assert not call("list")["cards"]
            for endpoint in [
                "api/backup",
                "api/drafts",
                "api/workbench",
                "materials",
                "api/progress",
            ]:
                assert p.request.get(url.split("#")[0] + endpoint).status == 403
            p.locator("[data-materials]").first.click()
            pdf = b"%PDF-1.4 fake transport test"
            p.locator("#local-files").set_input_files(
                [
                    dict(name="简历.pdf", mimeType="application/pdf", buffer=pdf),
                    dict(name="JD.txt", mimeType="text/plain", buffer="岗位：运营实习生".encode()),
                ]
            )
            expect(p.locator("#notes-dialog")).to_contain_text("JD.txt")
            pending = call("inbox")
            assert len(pending) == 2 and Path(pending[0]["path"]).read_bytes() == pdf
            p.locator("#dismiss-notes").click()
            lib = json.loads((root / "desktop/demo.json").read_text(encoding="utf8"))
            session = lib["groups"].pop(1)
            lib["groups"].pop()
            call("restore", data=w.new_vault(lib))
            visit(call("start", "--project", "book", "--ref", "w32")["url"], "新读者首次借阅优化")
            expect(p.locator('[data-hint-key="首借"]:visible').first).to_be_visible()
            p.locator(".utility-menu > summary").first.click()
            p.locator("#btn-toggle-edit").click()
            key = "book::root::work::pillar:2:child:1"
            p.locator('[data-start-edit="' + key + '"]').first.click()
            sentence = "活动与新版同时上线，门店的变化不能单独算作新版的效果。"
            p.locator('textarea[name="cue"],input[name="cue"]').first.fill(sentence)
            dialogs = []

            def preserve(dialog):
                dialogs.append(dialog.type)
                dialog.dismiss()

            p.on("dialog", preserve)
            for dest in ("#mode-faq", '[data-go="prep"]'):
                p.locator(dest).click()
                expect(p.locator('[name="cue"]').first).to_have_value(sentence)
                assert not call("drafts")
            assert dialogs == ["confirm", "confirm"], dialogs
            p.remove_listener("dialog", preserve)
            with p.expect_response(
                lambda r: "/api/drafts" in r.url and r.request.method == "POST"
            ) as response:
                p.locator("[data-de-save]").first.click()
            assert response.value.ok, response.value.text()[:200]
            entry = call("drafts")[key]
            assert entry["fields"]["cue"]["after"] == sentence

            def row():
                return call("get", "book")["sections"][2]["pillars"][2]["children"][1]

            before = row()
            assert before["cue"] != sentence
            receipt = candidate(
                dict(kind="draft", draft=key, scope="本人修改的简介", author="fixture")
            )
            visit(call("start", "--preview", receipt["ticket"])["url"], sentence)
            assert row() == before
            p.reload()
            expect(app).to_contain_text(sentence)
            expect(p.locator(".local-tools")).to_contain_text("候选预览")
            assert row() == before
            delivery = call("publish", data=receipt)
            visit(delivery["url"], sentence)
            assert row() == dict(before, cue=sentence)
            assert (
                not call("drafts")
                and call("locks")["locks"][key + "::cue"]["locked_value"] == sentence
            )
            call("publish", data=receipt, failed=True)
            for step in range(1, 6):
                call(
                    "ledger",
                    data=dict(
                        id="first",
                        title=session["title"],
                        step=step,
                        conclusion="模拟判断" + str(step),
                        confirmed="演练用户确认第" + str(step) + "步",
                    ),
                )
            assert call("list")["ledgers"] == ["first"] and call("status")["sessions"] == 0
            new = candidate(
                dict(
                    kind="group",
                    record=session,
                    scope="一面复习目录",
                    ledger="first",
                    module="本场",
                    consume=[i["id"] for i in pending],
                )
            )
            call("publish", data=new)
            visit(
                call("start", "--session", "first", "--ask", "book/first-item-0-q-0")["url"],
                "两批读者的活动条件不同",
            )
            assert call("ledger-show", "first")["modules"]["本场"]["status"] == "已落台"
            assert not call("inbox") and len(call("inbox", "--all")) == 2
            assert "待讨论" in app.inner_text()
            for material, phrase in [
                ("card/book/root/work/stage3/child/w32", "试点见效后暂缓推广"),
                ("faq/method/reasoning/step-4", "决定是否扩大试点"),
                ("faq/common/faq-proof", "如何判断一次改版值不值得推广"),
                ("card/wait/root/work/queue", "读书会报名与候补"),
            ]:
                visit(call("start", "--session", "first", "--material", material)["url"], phrase)
                expect(p.locator("#sidebar")).to_contain_text("初禾阅读")
                if material.endswith("/w32"):
                    expect(p.locator('[data-hint-key="首借"]:visible').first).to_be_visible()
            visit(
                call("start", "--session", "first", "--ask", "book/first-item-0-q-0")["url"],
                "两批读者的活动条件不同",
            )
            assert call("list")["sessions"][0]["has_ledger"]

            p.wait_for_timeout(350)
            shot("connected")
            old = call("backup")
            call("stop")
            setup()
            assert call("backup") == old
            visit(call("start", "--session", "first")["url"], "增长产品经理")
            assert not errors, errors
            print(
                "PASS isolated skills, material bytes, shared drafts, preview, lock, publication, five steps, session and restart"
            )
        except Exception:
            print("Page", errors)
            shot("failed-agent")
            raise
        finally:
            p.close()

    try:
        with sync_playwright() as browser:
            b = (
                browser.webkit.launch(headless=True)
                if channel == "webkit"
                else browser.chromium.launch(channel=channel, headless=True)
            )
            test(b)
            b.close()
    finally:
        if (home / "running.json").exists():
            call("stop")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--screens", type=Path)
    parser.add_argument("--channel", default="chrome")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as folder:
        run(Path(folder), args.channel, args.screens)
