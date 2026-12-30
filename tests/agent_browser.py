"""Isolated end-to-end workflow. Synthetic test approvals never leave the test directory."""

import argparse
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from companion import materials, workflow as w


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

    def candidate(payload, observe=None):
        n = call("propose", data=payload)
        arg = {"ticket": n["ticket"]}
        if observe:
            observe("待核对范围")
        call("confirm", data=dict(**arg, approval="测试用户认可这一个区块。"))
        if observe:
            observe("待检查内容和引用")
        call("check", data=arg)
        if observe:
            observe("等待独立审阅")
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
            if observe:
                observe("还需核对表达" if panel == "facts" else "审阅通过，等待收录")
        return dict(**arg, digest=n["digest"], approval="测试用户授权接收这一个区块。")

    def test(browser):
        url = setup()
        assert urlsplit(url).hostname == "127.0.0.1"
        p = browser.new_page(viewport={"width": 1350, "height": 840})
        p.add_init_script("""Object.defineProperty(navigator,'clipboard',{
            configurable:true, value:{writeText:async text=>{window.copiedText=text}}})""")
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
            guest = browser.new_page(viewport={"width": 1214, "height": 854})
            try:
                guest.goto(url.split("#")[0])
                expect(guest.locator(".reader-alert")).to_contain_text("请重新打开工作台")
                expect(guest.locator("#sidebar")).not_to_be_visible()
                expect(guest.locator("#app")).not_to_contain_text("#key=")
                if shots:
                    shots.mkdir(parents=True, exist_ok=True)
                    guest.screenshot(path=shots / "expired.png")
            finally:
                guest.close()
            visit(url, "从一段经历开始")
            shot("empty")
            p.locator("#sb-search-btn").click()
            expect(p.locator("#s-body")).to_contain_text("还没有可以搜索的内容")
            expect(p.locator("#s-body")).not_to_contain_text("41%")
            p.keyboard.press("Escape")
            p.locator('[data-go="prep"]:visible').click()
            expect(app).to_contain_text("还没有收录面试")
            p.locator('#app [data-go="library"]').click()
            expect(app).to_contain_text("从一段经历开始")
            assert not call("list")["cards"]
            for endpoint in [
                "api/backup",
                "api/agents",
                "api/drafts",
                "api/workbench",
                "materials",
                "api/progress",
                "api/progress?view=reader",
                "api/review-task?ticket=missing&panel=facts",
            ]:
                assert p.request.get(url.split("#")[0] + endpoint).status == 403
            panel = p.locator("#notes-dialog")
            close = p.locator("#dismiss-notes")
            p.locator(".local-actions [data-conversation]").click()
            expect(panel.locator("[data-copy]")).to_have_count(3)
            shot("openers")
            panel.locator("[data-agents]").click()
            expect(panel.locator(".agent-check")).to_contain_text("Codex")
            expect(panel.locator(".agent-check")).to_contain_text("自选目录")
            expect(panel.locator(".agent-check")).not_to_contain_text("#key=")
            panel.locator(".agent-check [data-copy]").click()
            assert p.evaluate("window.copiedText") == str(home.resolve() / "chat")
            shot("discovery")
            close.click()
            p.set_viewport_size({"width": 390, "height": 844})
            app.locator("[data-agents]").click()
            expect(panel.locator(".agent-check")).to_contain_text("换个对话")
            assert panel.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
            shot("discovery-mobile")
            close.click()
            p.set_viewport_size({"width": 1350, "height": 840})
            p.locator(".local-actions [data-progress]").click()
            expect(panel).to_contain_text("还没有保存讨论进度")
            shot("no-progress")
            close.click()
            with p.expect_popup() as opened:
                p.locator(".local-tools [data-guide]").click()
            example = opened.value
            try:
                expect(example.locator(".example-story")).to_be_visible()
                expect(example.locator("[data-chapter=install]")).to_contain_text("安装已经完成")
                expect(example.locator("[data-install]")).to_be_hidden()
                assert "#key=" not in example.url and "example=1" in example.url
                expect(example.locator(".material-list")).to_have_count(0)
                expect(example.locator("[data-agents]")).to_have_count(0)
                expect(p.locator("#app")).to_contain_text("从一段经历开始")
            finally:
                example.close()
            p.route("**/materials", lambda route: route.abort(), times=1)
            p.locator(".local-actions [data-materials]").click()
            expect(panel.locator('[role="alert"]')).to_contain_text("暂时连不上")
            panel.locator("[data-retry]").click()
            expect(panel).to_contain_text("选择文件")
            shot("materials-empty")
            upload = p.locator("#local-files")
            assert set(upload.get_attribute("accept").split(",")) == materials.TYPES
            upload.set_input_files([
                dict(name="暂存.txt", mimeType="text/plain", buffer=b"sample"),
                dict(name="空文件.txt", mimeType="text/plain", buffer=b""),
                dict(name="不应收到.txt", mimeType="text/plain", buffer=b"skip"),
            ])
            expect(panel).to_contain_text("文件为空")
            expect(panel).to_contain_text("已保存 1 份")
            expect(panel).to_contain_text("1 份尚未处理")
            expect(panel.locator("#upload-status")).to_be_focused()
            expect(panel.locator(".starter p")).to_contain_text("1 份文件")
            assert [entry["name"] for entry in call("inbox")] == ["暂存.txt"]
            shot("material-error")
            panel.locator("[data-remove]").click()
            expect(panel.locator("[data-keep]")).to_be_focused()
            panel.locator("[data-keep]").click()
            assert len(call("inbox")) == 1
            panel.locator("[data-remove]").click()
            panel.locator("[data-confirm-remove]").click()
            expect(panel).to_contain_text("已移除")
            assert not call("inbox")
            upload.set_input_files(dict(name="不支持.bin", mimeType="application/octet-stream", buffer=b"x"))
            expect(panel).to_contain_text("请选择图片")
            assert not call("inbox")
            close.click()
            p.set_viewport_size({"width": 390, "height": 795})
            p.reload()
            expect(app).to_contain_text("从一段经历开始")
            screenshot = app.locator("h1").first.screenshot()
            p.locator("#mob-btn-faq").click()
            expect(app).to_contain_text("还没有收录跨项目的问答或方法")
            expect(app.locator("[data-copy]")).to_have_count(1)
            p.locator("#mob-btn-view").click()
            expect(app).to_contain_text("还没有简历")
            p.locator("#mob-btn-dir").click()
            p.locator('#mob-nav [data-mob-switch-view="card"]').click()
            expect(app).to_contain_text("从一段经历开始")
            p.locator("#mob-btn-dir").click()
            p.locator(".phone-tools [data-materials]").click()
            expect(panel).to_contain_text("选择文件")
            shot("materials-mobile")
            invalid_image = b"file without image content"
            upload.set_input_files([
                dict(name="简历截图.png", mimeType="image/png", buffer=screenshot),
                dict(name="岗位截图.jpg", mimeType="image/jpeg", buffer=invalid_image),
            ])
            expect(panel).to_contain_text("已保存 2 份")
            valid = panel.locator(".material-row").filter(has_text="简历截图")
            other = panel.locator(".material-row").filter(has_text="岗位截图")
            valid.locator("[data-picture]").click()
            expect(valid.locator(".material-image")).to_be_visible()
            expect(valid.locator("[data-picture]")).to_have_attribute("aria-expanded", "true")
            other.locator("[data-picture]").click()
            expect(other.locator(".material-notice")).to_contain_text("图片无法预览")
            expect(valid.locator(".material-image")).to_be_visible()
            shot("materials-picture")
            with p.expect_download() as backup_image:
                other.locator("[data-download]").click()
            assert backup_image.value.path().read_bytes() == invalid_image
            valid.locator("[data-picture]").click()
            expect(valid.locator(".material-image")).to_have_count(0)
            for item in [other, valid]:
                item.locator("[data-remove]").click()
                item.locator("[data-confirm-remove]").click()
                expect(item).to_have_count(0)
            expect(panel).to_contain_text("已移除")
            assert not call("inbox")
            close.click()
            p.set_viewport_size({"width": 1350, "height": 840})
            p.reload()
            expect(app).to_contain_text("从一段经历开始")
            p.locator(".local-actions [data-materials]").click()
            pdf = b"%PDF-1.4 fake transport test"
            p.locator("#local-files").set_input_files(
                [
                    dict(name="简历.pdf", mimeType="application/pdf", buffer=pdf),
                    dict(name="JD.txt", mimeType="text/plain", buffer="岗位：运营实习生".encode()),
                ]
            )
            expect(p.locator("#notes-dialog")).to_contain_text("JD.txt")
            shot("materials-ready")
            pending = call("inbox")
            assert len(pending) == 2 and Path(pending[0]["path"]).read_bytes() == pdf
            p.locator("#dismiss-notes").click()
            lib = json.loads((root / "desktop/demo.json").read_text(encoding="utf8"))
            session = lib["groups"].pop(1)
            lib["groups"].pop()
            call("restore", data=w.new_vault(lib))
            visit(call("start", "--project", "book", "--ref", "w32")["url"], "新读者首次借阅优化")
            expect(p.locator('[data-hint-key="首借"]:visible').first).to_be_visible()
            p.route("**/api/doc?*", lambda route: route.abort(), times=1)
            p.locator('#app [data-open-doc="book-ledger"]:visible').first.click()
            expect(p.locator("#d-body")).to_contain_text("暂时打不开这份底稿")
            expect(p.locator("#d-body")).not_to_contain_text("HTTP")
            shot("document-retry")
            p.locator("[data-retry-doc]").click()
            expect(p.locator("#d-body")).to_contain_text("取书人数")
            p.keyboard.press("Escape")
            p.route("**/api/search?*", lambda route: route.abort(), times=1)
            p.locator("#sb-search-btn").click()
            p.locator("#s-input").fill("41%")
            expect(p.locator("[data-lookup-retry]")).to_be_visible()
            expect(p.locator("#s-body")).to_contain_text("首次借阅率上升")
            shot("search-retry")
            p.locator("[data-lookup-retry]").click()
            expect(p.locator("#s-body")).to_contain_text("取书人数 246")
            expect(p.locator("#s-input")).to_have_value("41%")
            p.keyboard.press("Escape")
            p.locator(".utility-menu > summary").first.click()
            p.locator("#btn-toggle-edit").click()
            key = "book::root::work::pillar:2:child:1"
            p.locator('[data-start-edit="' + key + '"]').first.click()
            sentence = "活动与新版同时上线，门店的变化不能单独算作新版的效果。"
            p.locator('textarea[name="cue"],input[name="cue"]').first.fill(sentence)
            shot("draft-entry")
            p.locator(".local-actions [data-conversation]").click()
            expect(panel).to_contain_text("还没有暂存")
            expect(panel).not_to_contain_text(sentence)
            close.click()
            expect(p.locator('[name="cue"]').first).to_have_value(sentence)
            dialogs = []

            def preserve(dialog):
                dialogs.append(dialog.type)
                dialog.dismiss()

            p.on("dialog", preserve)
            for dest in ("#mode-faq", '[data-go="prep"]:visible'):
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
            p.locator("#btn-open-drafts-diff").click()
            expect(p.locator("#d-body")).to_contain_text(sentence)
            expect(p.locator("#d-meta")).to_contain_text("暂存的内容还没写入正式记录")
            shot("draft-diff")
            p.keyboard.press("Escape")
            entry = call("drafts")[key]
            assert entry["fields"]["cue"]["after"] == sentence

            def row():
                return call("get", "book")["sections"][2]["pillars"][2]["children"][1]

            before = row()
            assert before["cue"] != sentence

            def read_status(label):
                p.locator(".local-actions [data-progress]").click()
                expect(panel.locator(".review-title strong")).to_have_text(label)
                expect(panel).not_to_contain_text("mock-facts")
                expect(panel).not_to_contain_text("模拟意见")
                if label == "还需核对表达":
                    panel.locator(".review-solo summary").click()
                    expect(panel.locator(".review-solo")).to_contain_text("只读成稿")
                    shot("review-handoff")
                    panel.locator(".lead-review summary").click()
                    panel.locator(".lead-review [data-copy]").click()
                    copied = p.evaluate("window.copiedText")
                    assert "接着安排表达审阅" in copied and "试点结论" in copied
                    assert "#key=" not in copied and "127.0.0.1" not in copied
                    assert sentence not in copied and "模拟意见" not in copied
                    shot("review-request")
                    assert row() == before
                close.click()

            receipt = candidate(
                dict(kind="draft", draft=key, scope="书屋预约改版 · 试点结论", author="fixture"),
                observe=read_status,
            )
            visit(call("start", "--preview", receipt["ticket"])["url"], sentence)
            expect(app.locator(".reading-preview-note")).to_contain_text("尚未收录")
            expect(app.locator("#btn-toggle-edit")).to_have_count(0)
            shot("pending")
            p.locator(".local-actions [data-conversation]").click()
            expect(panel).to_contain_text("讨论候选稿")
            close.click()
            p.locator(".local-actions [data-progress]").click()
            expect(panel.locator(".review-list")).to_contain_text("试点结论")
            expect(panel.locator(".review-solo")).to_have_count(0)
            expect(panel.locator(".review-list")).to_contain_text("等待收录")
            expect(panel.locator(".record-stats")).to_contain_text("1 处")
            shot("review-pending")
            close.click()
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
            conclusions = [
                "初禾阅读希望更多新读者完成第一次借阅。",
                "先说清楚读者在哪一步退出，再说明怎样验证一次改版。",
                "主讲晴谷书屋的预约改版，补充回访时听到的顾虑。",
                "首次借阅率从 32% 到 41%，为什么还不推广？",
                "先练改版与开学季活动能否分开判断，再核对取书人数。",
            ]
            for step, conclusion in enumerate(conclusions, 1):
                call(
                    "ledger",
                    data=dict(
                        id="first",
                        title=session["title"],
                        company="初禾阅读",
                        role="增长产品经理",
                        round="一面",
                        step=step,
                        conclusion=conclusion,
                        evidence=["两家门店的取书记录", "开学季活动日历"] if step == 4 else [],
                        open="新店没有开学季活动，能直接沿用试点数字吗？" if step == 4 else "",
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
            p.locator(".local-actions [data-materials]").click()
            expect(panel.locator(".material-row")).to_have_count(2)
            upload.set_input_files(dict(name="复试问题.md", mimeType="text/plain", buffer=b"Question"))
            expect(panel.locator(".material-row")).to_have_count(3)
            panel.locator('[data-list="1"]').click()
            expect(panel.locator(".material-row:visible")).to_have_count(2)
            expect(panel.locator(".material-row:visible").first).to_contain_text("已整理")
            panel.locator('[data-list="0"]').click()
            expect(panel.locator(".material-row:visible")).to_have_count(1)
            expect(panel.locator(".material-row:visible")).to_contain_text("复试问题.md")
            panel.locator('[data-list="all"]').click()
            shot("materials-filter")
            panel.locator("[data-remove]").first.click()
            panel.locator("[data-confirm-remove]").first.click()
            expect(panel).to_contain_text("已移除")
            assert not call("inbox") and len(call("inbox", "--all")) == 2
            close.click()
            p.locator(".local-actions [data-conversation]").click()
            expect(panel).to_contain_text("接着准备这场面试")
            expect(panel).to_contain_text("初禾阅读 · 增长产品经理 · 一面")
            expect(panel).to_contain_text("为什么还不推广")
            shot("interview-openers")
            panel.locator("[data-copy]").first.click()
            copied = p.evaluate('window.copiedText')
            assert "为什么还不推广" in copied and "初禾阅读" in copied
            assert "127.0.0.1" not in copied and "#key=" not in copied
            close.click()
            expect(app.locator('[data-faq-id="first-item-0-q-0"]')).to_have_class(re.compile(r".*is-open.*"))
            for material, phrase in [
                ("card/book/root/role/research", "回访中途退出的读者"),
                ("card/book/root/work/stage3/child/w32", "首次借阅率上升，暂缓推广"),
                ("faq/method/reasoning/step-4", "决定是否扩大试点"),
                ("faq/common/faq-proof", "如何判断一次改版值不值得推广"),
                ("card/wait/root/work/queue", "读书会报名与候补"),
            ]:
                visit(call("start", "--session", "first", "--material", material)["url"], phrase)
                expect(p.locator("#sidebar")).to_contain_text("初禾阅读")
                if material.endswith("/research"):
                    section = app.locator(".sec-block").filter(has_text="回访中途退出的读者").first
                    expect(section.locator(".leaf.is-open").first).to_be_visible()
                    bar = app.locator("#card-sticky-nav").bounding_box()
                    title = section.locator(".sec-row").first.bounding_box()
                    assert bar["y"] + bar["height"] < title["y"] < 240, (bar, title)
                if material.endswith("/w32"):
                    expect(p.locator('[data-hint-key="首借"]:visible').first).to_be_visible()
            visit(
                call("start", "--session", "first", "--ask", "book/first-item-0-q-0")["url"],
                "两批读者的活动条件不同",
            )
            assert call("list")["sessions"][0]["has_ledger"]

            p.wait_for_timeout(350)
            shot("connected")
            p.locator(".local-actions [data-progress]").click()
            expect(panel.locator(".ledger-entry")).to_be_visible()
            expect(panel.locator(".ledger-entry section h4").first).to_have_text("业务和岗位")
            expect(panel.locator(".ledger-entry")).to_contain_text("已收录")
            expect(panel.locator(".ledger-entry")).to_contain_text("当前面试")
            expect(panel.locator(".ledger-open")).to_contain_text("新店没有开学季活动")
            shot("ledger")
            panel.locator(".ledger-context summary").click()
            expect(panel.locator(".ledger-context dd").first).to_have_text("初禾阅读")
            panel.locator(".ledger-step .ledger-trace summary").nth(3).click()
            expect(panel.locator(".ledger-trace[open]")).to_contain_text("开学季活动日历")
            panel.locator(".ledger-continue summary").click()
            panel.locator(".ledger-continue [data-copy]").click()
            assert "初禾阅读" in p.evaluate("window.copiedText")
            assert "待讨论" in p.evaluate("window.copiedText")
            with p.expect_download() as download:
                panel.locator("[data-backup]").click()
            assert json.loads(download.value.path().read_bytes()) == call("backup")
            close.click()
            call("ledger", data=dict(id="later", title="书屋 · 复试", step=1,
                                     conclusion="两家店的试点能否推广到其他门店？"))
            p.locator(".local-actions [data-progress]").click()
            expect(panel.locator(".ledger-entry")).to_have_count(2)
            expect(panel.locator(".ledger-entry[open]")).to_have_count(1)
            expect(panel.locator(".ledger-entry[open] h3")).to_contain_text("一面")
            panel.locator(".ledger-entry > summary").first.click()
            panel.locator(".ledger-entry > summary").last.click()
            expect(panel.locator(".ledger-entry[open] h3")).to_contain_text("复试")
            expect(panel.locator(".ledger-entry[open]")).to_contain_text("等待反馈")
            shot("ledger-rounds")
            close.click()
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
