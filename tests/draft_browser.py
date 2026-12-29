"""Check the reader with two independent windows on a disposable installation."""
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import json
import sys

from playwright.sync_api import expect, sync_playwright

from first_use import ROOT, Trial

sys.path.insert(0, str(ROOT))
from companion import workflow


def run(browser, folder, screens):
    trial = Trial(folder, "codex")
    web = browser.new_context(viewport={"width": 1214, "height": 854})
    left, right = web.new_page(), web.new_page()
    errors = []
    for p in (left, right):
        p.set_default_timeout(3500)
        p.on("pageerror", lambda exc: errors.append(exc.stack[:280]))
        p.add_init_script("""Object.defineProperty(navigator,'clipboard',{
            configurable:true, value:{writeText:async text=>{window.scratch=text}}})""")

    def shot(p, name):
        if screens:
            screens.mkdir(parents=True, exist_ok=True)
            p.screenshot(path=screens / (name + ".png"), animations="disabled")

    def open_book(p, url):
        p.goto(url)
        expect(p.locator("#app")).to_contain_text("新读者首次借阅优化")
        p.locator(".utility-menu > summary").first.click()
        p.locator("#btn-toggle-edit").click()
        expect(p.locator("#btn-open-drafts-diff")).to_be_visible()

    def edit(p, key, text):
        p.locator(f'[data-start-edit="{key}"]').first.click()
        field = p.locator('.draft-editor [name="cue"]')
        field.fill(text)
        return field

    def save(p):
        with p.expect_response(lambda r: "/api/drafts" in r.url and r.request.method == "POST") as r:
            p.locator("[data-de-save]").first.click()
        if r.value.ok:
            expect(p.locator(".draft-editor")).to_have_count(0)
        return r.value.ok

    try:
        trial.setup()
        data = json.loads((ROOT / "desktop/demo.json").read_text(encoding="utf8"))
        trial.call("restore", data=workflow.new_vault(data))
        url = trial.call("start", "--project", "book")["url"]
        for p in (left, right):
            open_book(p, url)
        original = trial.call("get", "book")
        a = "book::root::work::pillar:2:child:1"
        keys = left.locator("[data-start-edit]").evaluate_all(
            "els=>els.map(e=>e.dataset.startEdit).filter(k=>k.includes(':child:'))"
        )
        b = next(key for key in keys if key != a)
        theirs = "活动与改版都可能影响读者取书，不能分开计算。"
        mine = "我回访了中途退出的读者，先调整取书时间的显示位置。"
        delayed = "先分清哪些变化可能来自开学季活动，再判断要不要推广。"
        edit(left, a, theirs)
        assert save(left)
        edit(right, b, mine)
        assert save(right)
        # Saving an unrelated paragraph cannot count as having read the other window's edit.
        field = edit(right, a, delayed)
        assert not save(right), "The unseen change in the other window was overwritten"
        expect(field).to_have_value(delayed)
        expect(right.locator("[data-de-err]")).to_contain_text("另一个窗口")
        right.locator(".parallel-copy summary").click()
        expect(right.locator(".parallel-copy pre")).to_contain_text(theirs)
        right.locator(".unsaved-copy [data-copy]").click()
        expect(right.locator(".unsaved-copy [role=status]")).to_contain_text("已复制")
        assert delayed in right.evaluate("window.scratch")
        assert theirs not in right.evaluate("window.scratch")
        shot(right, "same-field")
        field.fill(delayed + "等下一轮验证。")
        expect(right.locator(".unsaved-copy [role=status]")).to_contain_text("输入有变化")
        right.locator(".unsaved-copy [data-copy]").click()
        assert delayed + "等下一轮验证。" in right.evaluate("window.scratch")
        field.fill(delayed)
        assert trial.call("drafts")[a]["fields"]["cue"]["after"] == theirs
        assert trial.call("drafts")[b]["fields"]["cue"]["after"] == mine
        right.locator("#btn-open-drafts-diff").click()
        expect(right.locator(".dd-tip")).to_contain_text("正在输入")
        expect(right.locator("[data-dd-revert]")).to_have_count(0)
        right.keyboard.press("Escape")
        expect(field).to_have_value(delayed)
        assert not save(right)
        right.once("dialog", lambda dialog: dialog.accept())
        right.locator("[data-de-cancel]").click()
        expect(right.locator(".draft-editor")).to_have_count(0)
        right.reload()
        expect(right.locator("#app")).to_contain_text("新读者首次借阅优化")
        right.locator(".utility-menu > summary").first.click()
        right.locator("#btn-toggle-edit").click()
        right.locator("#btn-open-drafts-diff").click()
        expect(right.locator(".dd-item")).to_have_count(2)
        right.locator(".dd-item").first.locator(".dd-conversation summary").click()
        right.locator(".dd-conversation[open] [data-copy]").click()
        assert "新读者首次借阅优化" in right.evaluate("window.scratch")
        shot(right, "two-drafts")
        right.locator("#dd-clear-all").click()
        expect(right.locator("[data-draft-keep]")).to_be_focused()
        right.keyboard.press("Escape")
        expect(right.locator("#dd-clear-all")).to_be_focused()
        # The list stays open while the other tab edits one of the saved drafts.
        newer = theirs.replace("分开计算", "单独判断")
        edit(left, a, newer)
        assert save(left)
        right.locator("#dd-clear-all").click()
        right.locator("[data-draft-remove]").click()
        expect(right.locator("[data-draft-status]")).to_contain_text("另一个窗口")
        shot(right, "list-changed")
        assert len(trial.call("drafts")) == 2
        right.locator(f'[data-dd-revert="{a}"]').click()
        right.locator("[data-draft-remove]").click()
        expect(right.locator("[data-draft-status]")).to_contain_text("草稿版本已变化")
        assert trial.call("drafts")[a]["fields"]["cue"]["after"] == newer
        left.locator("#btn-open-drafts-diff").click()
        left.locator(f'[data-dd-key="{a}"]').click()
        live = left.locator('.draft-editor [name="cue"]')
        expect(live).to_have_value(newer)
        expect(live).to_be_in_viewport()
        live.fill(newer + "请核对门店日历。")
        assert save(left)
        left.locator("#btn-open-drafts-diff").click()
        left.locator(f'[data-dd-revert="{a}"]').click()
        left.locator("[data-draft-remove]").click()
        expect(left.locator("#d-title")).to_contain_text("还没有暂存的草稿")
        assert list(trial.call("drafts")) == [b]
        right.locator("[data-draft-refresh]").click()
        expect(right.locator(".dd-item")).to_have_count(1)
        expect(right.locator(".dd-after")).to_contain_text(mine)
        right.keyboard.press("Escape")
        original_cue = original["sections"][2]["pillars"][2]["children"][1]["cue"]
        localized = original_cue.replace("同期", "同一时期")
        assert localized != original_cue
        edit(right, a, localized)
        assert save(right)
        right.locator("#btn-open-drafts-diff").click()
        expect(right.locator(".dd-after mark").first).to_contain_text("一时")
        shot(right, "small-edit")
        right.locator("#dd-clear-all").click()
        right.locator("[data-draft-remove]").click()
        expect(right.locator("#drawer")).not_to_be_visible()
        assert not trial.call("drafts")
        assert trial.call("get", "book") == original
        assert not errors, errors
        print("PASS independent windows keep the original, both drafts and unsaved input", flush=True)
    finally:
        web.close()
        trial.stop()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--screens", type=Path)
    args = parser.parse_args()
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        browser = pw.webkit.launch()
        try:
            run(browser, Path(tmp), args.screens)
        finally:
            browser.close()
