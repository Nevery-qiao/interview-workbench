"""Exercise the distributed page on a fresh browser profile with only fictional data."""

import argparse
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]


def tests(browser, url, out=None):
    p = browser.new_page(viewport={"width": 1350, "height": 840})
    errors = []
    p.on("pageerror", lambda exc: errors.append(exc.stack[:370]))
    p.add_init_script(
        """Object.defineProperty(navigator, 'clipboard', {value:{writeText:async text=>{window.copied=text}}})"""
    )
    p.set_default_timeout(2900)

    def shot(name):
        if out:
            out.mkdir(parents=True, exist_ok=True)
            p.screenshot(path=out / (name + ".png"))

    app = p.locator("#app")

    def visit(route, phrase):
        p.goto(url + "#" + route)
        expect(app).to_contain_text(phrase, timeout=3000)
        assert not errors, errors

    try:
        visit("book", "新读者首次借阅优化")
        shot("project")
        p.locator(".local-tools [data-guide]").click()
        p.locator("[data-install]").click()
        assert "github.com" in p.evaluate("window.copied")
        p.evaluate("()=>{navigator.clipboard.writeText=async()=>{throw Error()}}")
        p.locator(".example-line summary").click()
        p.locator(".example-line [data-copy]").click()
        assert "我想整理" in p.evaluate("String(getSelection())")
        p.locator(".example-line a").click()
        expect(p.locator('#app [data-hint-key="首借"]:visible').first).to_be_visible(timeout=2200)
        p.wait_for_timeout(360)
        shot("paragraph")
        p.locator('#app [data-hint-key="首借"]:visible').first.click()
        expect(p.locator("body")).to_contain_text("预约未取不计")
        p.keyboard.press("Escape")
        p.locator('#app [data-open-doc="book-ledger"]:visible').first.click()
        expect(p.locator("#d-body table")).to_be_visible()
        shot("table")
        p.keyboard.press("Escape")
        p.keyboard.press("/")
        p.locator("#s-input").fill("41%")
        hit = p.locator("#s-body [data-result]").first
        expect(hit).to_be_visible()
        print("Search 41%", hit.inner_text()[:110])
        hit.click()
        expect(p.locator("#drawer")).to_be_visible()
        expect(p.locator("#d-body")).to_contain_text("41%")
        p.keyboard.press("Escape")
        visit("prep/first", "增长产品经理")
        shot("session")
        p.locator("[data-all-projects]").click()
        p.locator("#materials-cards a").filter(has_text="读书会").first.click()
        expect(app).to_contain_text("读书会报名与候补")
        expect(p.locator("#sidebar")).to_contain_text("初禾阅读")
        visit(
            "faq/group/case-first/item/first-item-0/tab/root?ask=first-item-0-q-0",
            "两批读者的活动条件不同",
        )
        p.wait_for_timeout(390)
        shot("question")
        assert "待讨论" in app.inner_text()
        p.locator("#app [data-ref-go]:visible").first.click()
        p.wait_for_timeout(160)
        if p.locator("#drawer").is_visible():
            p.keyboard.press("Escape")
        p.keyboard.press("/")
        p.locator("#s-input").fill("")
        expect(p.locator("#s-body")).to_contain_text("为什么还不推广")
        p.keyboard.press("Escape")
        visit("faq/group/method/item/reasoning", "项目实例")
        shot("method")
        visit("resume/cv-first", "增长产品版")
        expect(p.locator("#app .resume-jump:visible").first).to_be_visible()
        p.locator("#app .resume-jump:visible").first.click()
        expect(app).to_contain_text("业务背景与目标")
        visit("resume/research", "用户研究版")
        visit("catalog/tab/check", "库存信息随借阅记录刷新")
        expect(p.locator(".trial-flow-line:visible").first).to_be_visible()
        p.locator("#app .leaf:visible").filter(has_text="库存信息随借阅记录刷新").first.locator(
            "summary,button,.leaf-name"
        ).first.click()
        p.locator('[data-open-detail="stock-rule"]:visible').first.click()
        expect(p.locator("#d-body")).to_contain_text("门店是否在盘点")
        p.keyboard.press("Escape")
        p.locator('[data-open-visual="stock-table"]:visible').first.click()
        expect(p.locator("#d-body table")).to_contain_text("本店无库存")
        p.keyboard.press("Escape")
        p.locator('[data-open-visual="stock-flow"]:visible').first.click()
        p.locator("#hw-controls button").nth(1).click()
        p.keyboard.press("ArrowRight")
        expect(p.locator("#hw-note")).to_contain_text("查版本编码")
        p.keyboard.press("End")
        expect(p.locator("#hw-publish")).to_have_class(re.compile("hw-active"))
        shot("flow")
        p.keyboard.press("Escape")
        p.locator('.trial-flow-line:visible [data-jump-card="hold"]').first.click()
        expect(app).to_contain_text("确认预约时再查一次可借状态")
        visit("prep/second", "业务复试")
        visit("faq/group/case-second/item/second-book/tab/root?ask=proof-again", "新门店能直接沿用")
        expect(app).to_contain_text("活动条件保持一致")
        assert not errors, errors
        print(
            "PASS desktop, notes, references, doc, search, resume versions, stages, details, two sessions and reused answer"
        )
    except Exception:
        print("At", p.url.split("#")[-1][:100], errors, app.inner_text()[:170])
        shot("failure")
        raise
    finally:
        p.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--page", type=Path, default=root / "index.html")
    parser.add_argument("--screens", type=Path)
    parser.add_argument("--channel", default="chrome")
    args = parser.parse_args()
    with sync_playwright() as w:
        b = (
            w.webkit.launch(headless=True)
            if args.channel == "webkit"
            else w.chromium.launch(channel=args.channel, headless=True)
        )
        tests(b, args.page.resolve().as_uri(), args.screens)
        b.close()
