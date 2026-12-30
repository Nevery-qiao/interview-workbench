"""A connected browser left open while the local assistant adds records.

Install into disposable paths and use the normal seven-second refresh interval.
No example database is imported. Test approvals never apply to a user's data.
"""
import argparse
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from first_use import Trial, TITLE, DECISION, LINE


def run(browser, shots):
    with tempfile.TemporaryDirectory() as folder:
        t = Trial(Path(folder), "codex")
        page = browser.new_page(viewport={"width": 1214, "height": 854})
        page.set_default_timeout(4500)
        errors = []
        page.on("pageerror", lambda e: errors.append(e.message))
        app = page.locator("#app")
        nav = page.locator("#sidebar")

        def shot(name):
            if shots:
                shots.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=shots / (name + ".png"))

        def accept(ticket, approval):
            receipt = t.mock_review(ticket, approval)
            return t.call("publish", data=receipt)

        try:
            page.goto(t.setup())
            expect(app).to_contain_text("从一段经历开始")
            ticket, _ = t.project()
            expect(app.locator(".resume-progress")).to_contain_text("1 份候选稿", timeout=15500)
            expect(nav).not_to_contain_text(TITLE)
            accept(ticket, DECISION)
            # The sidebar and the reading area must change together without a manual reload.
            expect(nav).to_contain_text(TITLE, timeout=15500)
            expect(app).to_contain_text(TITLE, timeout=1600)
            expect(app).not_to_contain_text("从一段经历开始")
            shot("first-record")
            app.locator(".leaf-btn").first.click()
            expect(app).to_contain_text(LINE)
            expect(app.locator(".leaf.is-open").first).to_be_visible()
            t.discussion(1)
            scene, _ = t.prepare(t.scene(1))
            with page.expect_response(lambda r: "/api/workbench" in r.url, timeout=17000):
                accept(scene, "演练收录第一场面试")
            expect(app.locator(".leaf.is-open").first).to_be_visible()
            expect(app).to_contain_text(LINE)
            page.goto(t.call("start", "--session", "trial1", "--ask", "pottery/why")["url"])
            expect(app).to_contain_text(LINE)
            expect(nav).to_contain_text("一面")
            t.discussion(2)
            second, _ = t.prepare(t.scene(2))
            with page.expect_response(lambda r: "/api/workbench" in r.url, timeout=17000):
                accept(second, "演练收录第二场面试")
            expect(nav.locator(".scene-picker summary")).to_contain_text("一面")
            expect(app).not_to_contain_text("一直不回复时怎么办")
            expect(app.locator(".leaf.is-open").first).to_be_visible(timeout=2200)
            shot("first-preserved")
            nav.locator(".scene-picker summary").click()
            nav.locator('[data-switch-to="trial2"]').click()
            expect(app).to_contain_text("复试")
            expect(nav).to_contain_text("一直不回复时怎么办")
            assert not errors, errors
            print("PASS open empty vault, first record, live updates and active interview retained")
        except Exception:
            print("Browser errors", errors)
            print("Article", app.inner_text()[:145])
            shot("failed-auto")
            raise
        finally:
            page.close()
            t.stop()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--screens", type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.webkit.launch()
        try:
            run(browser, args.screens)
        finally:
            browser.close()
