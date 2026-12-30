"""One local assistant. Review packets remain separate until an actual reviewer replies."""
import argparse
import os
import shlex
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

from first_use import DECISION, LINE, SOURCE, TITLE, Trial


def run(browser, root, screenshots):
    with TemporaryDirectory() as folder:
        t = Trial(Path(folder), "codex", root)
        page = browser.new_page(viewport={"width": 1214, "height": 854})
        page.set_default_timeout(3500)
        page.add_init_script("""Object.defineProperty(navigator,'clipboard',{configurable:true,
            value:{writeText:async s=>{if(window.blockCopy) throw Error('denied'); window.copied=s}}})""")
        errors, requests = [], []
        page.on("pageerror", lambda e: errors.append(e.message))
        page.on("request", lambda r: requests.append(r.url) if "/api/review-task" in r.url else None)
        panel = page.locator("#notes-dialog")
        manual = panel.locator(".manual-review")
        task = manual.locator(".task-content")
        def shot(name):
            if screenshots:
                screenshots.mkdir(exist_ok=True, parents=True)
                page.screenshot(path=screenshots / (name + ".png"), animations="disabled")

        try:
            t.setup()
            ticket, _ = t.project()
            key = ticket["ticket"]
            t.stop()
            page.goto(t.call("start")["url"])
            expect(page.locator(".resume-progress")).to_contain_text("1 份候选稿")
            shot("resume")
            page.locator(".resume-progress button").click()
            expect(panel).to_contain_text("陶艺工坊 · " + TITLE)
            expect(panel).not_to_contain_text(SOURCE)
            expect(panel).to_contain_text("方案取舍")
            assert not requests
            shot("review")
            panel.locator(".view-proposal").click()
            expect(page.locator(".reading-preview-note")).to_contain_text("尚未收录")
            expect(page.locator("#app")).to_contain_text(LINE)
            assert "preview=" + key in page.url and "key=" not in page.url
            page.locator(".reading-preview-note [data-progress]").click()
            expect(panel.locator(".view-proposal")).to_have_count(0)
            manual.locator("summary").click()
            assert not requests and not t.call("list")["cards"]
            baseline = t.call("ticket", key)
            todo = t.call("review-plan", key)
            assert todo["next"] == "delegate" and len(todo["tasks"]) == 2
            for item in todo["tasks"]:
                role = item["panel"]
                text = subprocess.check_output(t.cmd + item["command"].split(), text=True).rstrip()
                assert SOURCE not in item["local_request"] and str(t.home.resolve()) not in text
                command = item["local_request"].splitlines()[-1]
                if os.name != "nt":
                    # A reviewer may have a different default profile, even on the same computer.
                    env = dict(os.environ, INTERVIEW_NOTES_HOME=str(Path(folder) / "not-the-target"))
                    args = shlex.split(command)
                    assert args == t.cmd + ["--home", str(t.home.resolve()), "handoff", key, role]
                    assert subprocess.check_output(args, text=True, env=env).rstrip() == text
                    assert not Path(env["INTERVIEW_NOTES_HOME"]).exists()
                manual.locator('[data-review-task="' + role + '"]').click()
                expect(task.locator(".starter p")).to_have_text(text)
                task.locator("[data-copy]").click()
                expect(task.locator("button")).to_contain_text("已复制")
                copy = page.evaluate("window.copied")
                assert text == copy and ticket["digest"] in copy and "key=" not in copy
                assert (SOURCE in copy) == (role == "facts")
                if role == "reading":
                    expect(panel).not_to_contain_text(SOURCE)
                    page.evaluate("window.blockCopy=true")
                    task.locator("button").click()
                    expect(task.locator("button")).to_contain_text("手动复制")
                    assert "supplements" not in page.evaluate("window.getSelection().toString()")
                shot(role)
            assert len(requests) == 2 and t.call("ticket", key) == baseline
            manual.locator("summary").click()
            expect(task.locator(".starter")).to_have_count(0)
            page.set_viewport_size({"width": 390, "height": 844})
            manual.locator("summary").click()
            manual.locator('[data-review-task="reading"]').click()
            expect(task.locator("button")).to_contain_text("复制表达任务")
            assert panel.evaluate("el=>el.scrollWidth <= el.clientWidth+1")
            shot("compact")
            panel.locator("#dismiss-notes").click()
            expect(task).to_be_empty()
            page.locator(".reading-preview-note a").click()
            expect(page.locator(".resume-progress")).to_be_visible()
            assert "preview=" not in page.url
            assert not t.call("list")["cards"] and t.call("ticket", key) == baseline
            page.set_viewport_size({"width": 1214, "height": 854})
            page.goto(t.call("start", "--preview", key)["url"])
            note = page.locator(".reading-preview-note")
            expect(note).to_contain_text("尚未收录")
            old = page.url
            t.call("publish", data=t.mock_review(ticket, DECISION))
            if os.name != "nt":
                ended = subprocess.run(args, text=True, capture_output=True)
                assert ended.returncode != 0 and SOURCE not in ended.stdout and LINE not in ended.stdout
            expect(note).to_contain_text("这版已经收录", timeout=15000)
            shot("published")
            note.locator("a").click()
            expect(note).to_have_count(0)
            expect(page.locator("#app")).to_contain_text(LINE)
            assert "preview=" not in page.url
            page.goto(old)
            page.locator("[data-library-return]").click()
            expect(page.locator("#app")).to_contain_text(TITLE)
            assert "preview=" not in page.url and t.call("list")["revision"] == 1
            assert not errors, errors
            print("PASS restart, read-only review tasks, clipboard fallback, preview to formal record, expired link")
        finally:
            page.close()
            t.stop()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--screens", type=Path)
    options = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.webkit.launch()
        try:
            run(browser, options.root.resolve(), options.screens)
        finally:
            browser.close()
