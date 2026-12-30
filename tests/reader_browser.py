"""UI checks with generated fictional fixtures and an isolated WebKit context.

Run with python3 tests/reader_browser.py. No live vault or connected AI is used.
"""

from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import json
import re
import sys

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from companion.library import compile_library

SAMPLE = json.loads((ROOT / "desktop/demo.json").read_text(encoding="utf8"))
BUNDLE = (ROOT / "index.html").read_text(encoding="utf8")
ASK = "faq/group/case-first/item/first-item-0/tab/root?ask=first-item-0-q-0"


def variant(folder, count):
    data = deepcopy(SAMPLE)
    data["resumes"] = data["resumes"][:count]
    for group in data["groups"]:
        if group.get("prep_plan") and count < 2:
            group["prep_plan"].pop("resume", None)
    if count:
        data["resumes"][0]["submitted_for"] = ["first"]
    for i in range(2, count):
        data["resumes"].append(dict(
            id="version-" + str(i),
            label=f"读者产品岗位 · 第 {i} 轮材料，附多个用户研究案例和门店服务经历",
            sections=[dict(title=f"第 {i} 份简历", chapter=True, body="只供切换测试。")],
        ))
    return sample_page(folder, f"case-{count}", data)


def sample_page(folder, stem, data):
    doc = json.dumps(compile_library(data), ensure_ascii=False).replace("<", r"\u003c")
    left, middle = BUNDLE.split('<script id="sample-data" type="application/json">', 1)
    right = middle.split("</script>", 1)[1]
    target = folder / f"{stem}.html"
    target.write_text(left + '<script id="sample-data" type="application/json">' + doc
                      + "</script>" + right, encoding="utf8")
    return target.as_uri()


class Screen:
    def __init__(self, browser, width, shots=None):
        self.p = browser.new_page(viewport={"width": width, "height": 854})
        self.p.set_default_timeout(3400)
        self.p.add_init_script("""Object.defineProperty(navigator,'clipboard',{
            configurable:true, value:{writeText:async text=>{window.transfer=text}}})""")
        self.errors = []
        self.p.on("pageerror", lambda e: self.errors.append(e.stack[:350]))
        self.width = width
        self.shots = shots
        self.loc = self.p.locator
        self.app = self.loc("#app")

    def open(self, route, base=None):
        self.p.goto((base or (ROOT / "index.html").as_uri()) + "#" + route)
        self.p.wait_for_function("!document.querySelector('.loading-state')")

    def shot(self, name):
        if self.shots:
            self.shots.mkdir(exist_ok=True, parents=True)
            self.p.screenshot(path=self.shots / f"{name}-{self.width}.png", animations="disabled")

    def check(self):
        assert not self.errors, self.errors
        assert self.app.evaluate("el=>el.scrollWidth <= el.clientWidth+1")
        assert self.p.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")

    def close(self):
        self.p.close()


def resumes(s, temp):
    loc, p = s.loc, s.p
    s.open("resume/research")
    expect(s.app).to_contain_text("取书决策访谈")
    expect(s.app).not_to_contain_text("读书会报名与候补")
    expect(loc("select#resume-choice")).to_have_count(0)
    expect(loc('#resume-choice [aria-pressed="true"]')).to_contain_text("用户研究版")
    s.shot("resume")
    if s.width <= 900:
        loc("#mob-btn-dir").click()
        expect(loc("#dir-sheet-title")).to_contain_text("用户研究版")
        chapters = loc("#mob-nav .resume-directory [data-section-id]")
        expect(chapters).to_have_count(4)
        s.shot("mobile-resume-outline")
        chapters.last.click()
        expect(loc("#dir-sheet")).not_to_be_visible()
        expect(s.app.locator(".cv-entry h3").last).to_be_focused()
        expect(s.app.locator(".cv-entry h3").last).to_be_in_viewport()
        expect(loc("#mob-btn-view-txt")).to_have_text("工作总表")
    loc('[data-version="research"]').press("ArrowLeft")
    expect(loc('[data-version="cv-first"]')).to_be_focused()
    expect(s.app).to_contain_text("读书会报名与候补")
    assert p.url.endswith("#resume/cv-first"), p.url
    loc('[data-version="cv-first"]').press("End")
    expect(loc('[data-version="research"]')).to_be_focused()
    expect(s.app).to_contain_text("取书决策访谈")
    s.check()
    loc(".resume-jump-row a").first.click()
    expect(s.app).to_contain_text("新读者首次借阅优化")
    p.go_back()
    expect(s.app).to_contain_text("取书决策访谈")
    s.open("resume", variant(temp, 0))
    expect(s.app).to_contain_text("还没有简历")
    expect(loc("#resume-choice")).to_have_count(0)
    s.check()
    single = variant(temp, 1)
    if s.width > 900:
        s.open("prep/first", single)
        expect(s.app).to_contain_text("实际投递版")
        loc("#app [data-study-resume]").click()
        expect(s.app).to_contain_text("这是本场实际投递的简历")
    else:
        s.open("resume/cv-first", single)
    expect(loc("#resume-choice")).to_be_visible()
    expect(loc("#resume-choice button")).to_have_count(0)
    s.shot("one-version")
    s.check()
    many = variant(temp, 12)
    s.open("resume/version-9", many)
    expect(s.app).to_contain_text("第 9 份简历")
    trigger = loc("#resume-choice summary")
    trigger.press("ArrowDown")
    expect(loc('[data-version="version-9"]')).to_be_focused()
    s.shot("many-versions")
    s.check()
    p.keyboard.press("ArrowDown")
    p.keyboard.press("Enter")
    expect(s.app).to_contain_text("第 10 份简历")
    trigger.click()
    p.keyboard.press("Escape")
    expect(trigger).to_be_focused()
    expect(loc("#resume-choice[open]")).to_have_count(0)
    s.check()
    if s.width > 900:
        s.open("prep/first", many)
        loc("#app [data-study-resume]").click()
        trigger.click()
        loc('[data-version="research"]').click()
        expect(s.app).not_to_contain_text("这是本场实际投递的简历")
        s.open("prep/first", many)
        expect(s.app).to_contain_text("用户研究版")
        s.open("prep/second", many)
        loc("#app [data-study-resume]").click()
        trigger.click()
        loc('[data-version="version-3"]').click()
        s.open("prep/first", many)
        p.reload()
        expect(s.app).to_contain_text("用户研究版")
        s.open("prep/second", many)
        expect(s.app).to_contain_text("第 3 轮")
        s.check()
    print("PASS resume routing, version count, keyboard and isolation", s.width, flush=True)


def guide(s):
    p, loc = s.p, s.loc
    s.open("start")
    story = loc(".example-story")
    expect(story).to_be_visible()
    expect(story.locator("section[data-chapter]")).to_have_count(5)
    expect(story.locator(".guide-ledger")).to_contain_text("待讨论")
    expect(loc("#notes-dialog")).not_to_be_visible()
    s.shot("guide")
    loc("[data-guide-skip]").click()
    expect(loc('[data-chapter="job"] h2')).to_be_in_viewport()
    assert p.url.endswith("#start")
    s.shot("guide-job")
    desktop = s.width > 900
    outline = "#sb-nav" if desktop else "#mob-nav"
    for index, key in enumerate(("install", "project", "job", "rounds", "review")):
        if not desktop:
            loc("#mob-btn-dir").click()
        step = loc(f'{outline} [data-guide-step="{key}"]')
        step.click()
        expect(step).to_have_attribute("aria-current", "location")
        expect(loc(f'section[data-chapter="{key}"] h2')).to_be_in_viewport()
        assert p.url.endswith("#start")
        expect(loc("#notes-dialog")).not_to_be_visible()
        s.check()
        if key in ("rounds", "review"):
            s.shot("guide-" + key)
    p.locator("[data-example-search]").click()
    expect(loc("#s-input")).to_have_value("41%")
    expect(loc("#s-body")).to_contain_text("借阅")
    loc("#s-close").click()
    p.evaluate("()=>{navigator.clipboard.writeText=async text=>{window.installer=text}}")
    install = loc("[data-install]")
    show = loc('[data-reveal="install-copy"]')
    install.scroll_into_view_if_needed()
    initial = show.bounding_box()
    install.click()
    expect(install).to_contain_text("已复制")
    command = p.evaluate("window.installer")
    assert command == loc("#install-copy").text_content()
    for name in ("README.md", "docs/guide.md", "docs/journey.md"):
        printed = (ROOT / name).read_text(encoding="utf8").split("```text\n", 1)[1].split("\n```", 1)[0]
        assert command == printed, name
    assert abs(initial["x"] - show.bounding_box()["x"]) < 2
    p.evaluate("()=>{navigator.clipboard.writeText=async()=>{throw Error('denied')}}")
    p.locator("[data-install]").click()
    expect(loc("#install-copy")).to_be_visible()
    assert "github.com" in p.evaluate("String(window.getSelection())")
    expect(loc("[data-install]")).to_contain_text("手动复制")
    how = story.locator(".guide-how")
    how.locator("summary").click()
    expect(how).to_contain_text("独立子会话")
    expect(how).to_contain_text("自己新建会话审阅")
    how.locator("[data-copy]").click()
    assert "检查表达的材料" in p.evaluate("String(window.getSelection())")
    how.locator("summary").click()
    p.locator(".example-original .leaf-btn").first.click()
    expect(p.locator(".example-original")).to_contain_text("246/600")
    p.locator(".example-line a").scroll_into_view_if_needed()
    top = p.locator("#main-wrap").evaluate("el=>el.scrollTop")
    p.locator(".example-line a").click()
    expect(s.app).to_contain_text("新读者首次借阅优化")
    if desktop:
        expect(loc(".local-tools button:visible")).to_have_count(1)
        expect(loc(".local-tools button:visible")).to_have_text("使用指南")
    p.go_back()
    expect(loc("#install-copy")).to_be_visible()
    expect(loc(".example-original .leaf.is-open")).to_have_count(1)
    p.wait_for_function("y => Math.abs(document.querySelector('#main-wrap').scrollTop-y)<3", arg=top)
    s.check()
    print("PASS single guide, five chapters, search, fallback and back", s.width, flush=True)



def read_and_review(s):
    p, loc = s.p, s.loc
    s.open("prep")
    expect(s.app.locator(".case-row")).to_have_count(2)
    expect(s.app).to_contain_text("全部面试")
    loc('[data-shelve="second"]').click()
    expect(loc(".local-choice")).to_contain_text("已归入历史")
    p.reload()
    expect(s.app.locator(".case-list").last).to_contain_text("历史面试")
    loc('[data-shelve="second"]').click()
    expect(loc(".local-choice")).to_contain_text("已恢复")
    expect(s.app.locator(".case-list")).to_have_count(1)
    s.open("prep/second")
    expect(s.app).to_contain_text("新门店")
    loc("#app [data-study-resume]").click()
    expect(s.app).to_contain_text("取书决策访谈")
    expect(s.app.locator("h1")).to_have_text("本场简历")
    loc(".resume-jump-row a").first.click()
    assert "#faq/group/case-second/item/second-book/" in p.url
    expect(s.app).to_contain_text("业务复试")
    p.go_back()
    expect(s.app).to_contain_text("取书决策访谈")
    p.go_back()
    expect(s.app).to_contain_text("面试背景")
    s.open("faq/group/case-second/item/second-book/tab/root?ask=proof-again")
    answer = loc('#app [data-faq-id="proof-again"].is-open')
    expect(answer).to_contain_text("新店的预期")
    check = answer.get_by_text("核对两家店的取书人数和计算方法")
    expect(check).to_be_visible()
    check.click()
    expect(loc("#app .leaf.is-open").filter(has_text="246/600").first).to_be_visible()
    expect(answer).to_be_visible()
    s.shot("second-comparison")
    s.check()
    s.open("book")
    if s.width > 900:
        loc("#sb-search-btn").click()
    else:
        loc("#mob-btn-search").click()
    loc("#s-input").fill("41%")
    expect(loc("#s-body")).to_contain_text("注册人数 600")
    expect(loc("#s-body")).to_contain_text("取书人数 246")
    expect(loc("#s-body")).not_to_contain_text("root work")
    expect(loc("#s-body")).not_to_contain_text("…0）")
    loc("#s-close").click()
    if s.width <= 900:
        loc("#mob-btn-search").click()
        loc("#s-input").fill("取书决策访谈")
        loc('[data-hit-resume][data-resume-version="research"]').first.click()
        expect(s.app).to_contain_text("校园教材交换")
    print("PASS archived interview, résumé, two-round evidence, searches", s.width, flush=True)



def search_context(s):
    p, loc = s.p, s.loc
    desktop = s.width > 900
    start = loc("#sb-search-btn" if desktop else "#mob-btn-search")
    query = loc("#s-input")
    results = loc("#s-body")
    s.open("book")
    start.click()
    if loc("#s-clear").is_visible():
        loc("#s-clear").click()
    expect(results.locator('[data-hot-q="41%"]')).to_be_visible()
    s.shot("search-suggestions")
    query.fill("搪瓷砂锅")
    expect(loc("[data-lookup-empty]")).to_be_visible()
    s.shot("search-absent")
    loc("[data-lookup-empty]").click()
    expect(query).to_have_value("")
    results.locator('[data-hot-q="41%"]').click()
    expect(results).to_contain_text("注册人数 600")
    if desktop:
        docs = loc('[data-scope="doc"]')
        docs.click()
        query.press("ArrowDown")
        expect(results.locator(".is-selected")).to_contain_text("试点复盘")
        query.press("Enter")
    else:
        results.locator('[data-hit-doc="book-ledger"]').click()
    expect(loc("#d-title")).to_contain_text("试点复盘")
    p.keyboard.press("Escape")
    assert p.url.endswith("#book")
    start.click()
    expect(query).to_have_value("41%")
    expect(results.locator(".is-selected")).to_contain_text("试点复盘")
    if desktop:
        expect(docs).to_have_attribute("aria-pressed", "true")
    loc("#s-close").click()
    s.open("prep/first")
    start.click()
    expect(query).to_have_value("")
    expect(results).to_contain_text("本场问题")
    expect(results).to_contain_text("待讨论")
    s.shot("search-questions")
    results.locator('.quick-question[href*="first-item-0-q-0"]').click()
    expect(loc("#s-modal")).not_to_be_visible()
    expect(s.app).to_contain_text("为什么还不推广")
    start.click()
    query.fill("取书")
    expect(results.locator(".res-item").first).to_be_visible()
    if not desktop:
        loc("#s-close").click()
        loc("#mob-btn-dir").click()
        expect(loc("#dir-sheet-kicker")).to_contain_text("一面")
        expect(loc("#mob-nav .phone-context")).to_be_in_viewport()
        expect(loc("#mob-nav .faq-nav-cnt").filter(has_text=re.compile("^题$"))).to_have_count(0)
        s.shot("mobile-interview-outline")
        loc("#mob-nav .phone-context").click()
        expect(s.app).to_contain_text("面试背景")
        start.click()
        expect(query).to_have_value("取书")
        results.locator('[data-hit-card="book"]').first.click()
        assert "#faq/group/case-first" in p.url or "#prep/first/project/book" in p.url
        start.click()
        expect(query).to_have_value("取书")
    loc("#s-close").click()
    s.open("prep/second")
    start.click()
    expect(query).to_have_value("")
    expect(results).to_contain_text("本场问题")
    expect(results).not_to_contain_text("你和门店运营各负责什么")
    loc("#s-close").click()
    s.check()
    print("PASS search suggestions, source selection, document restore, session isolation", s.width, flush=True)


def companies(s, folder):
    if s.width <= 900:
        return
    data = deepcopy(SAMPLE)
    for i in range(1, 16):
        row = deepcopy(data["cards"][1])
        row.pop("doc_ids", None)
        row.update(card_id=f"district-{i}", company=f"第{i}区文化中心与公共图书馆联合读书小组",
                   title=f"第{i}区的读书会候补", code=f"{i:02}")
        data["cards"].append(row)
    src = sample_page(folder, "many-companies", data)
    s.open("district-1", src)
    p, loc = s.p, s.loc
    trigger = loc(".company-switch summary")
    trigger.press("End")
    expect(loc(".company-switch button").last).to_be_focused()
    p.keyboard.press("Enter")
    expect(s.app.locator("h1")).to_contain_text("第15区")
    expect(trigger).to_be_focused()
    s.check()
    s.open("prep/first", src)
    loc("[data-all-projects]").click()
    trigger = loc("#project-flyout summary")
    trigger.press("ArrowDown")
    p.keyboard.press("End")
    expect(loc("[data-project-company]").last).to_be_focused()
    s.shot("many-companies")
    p.keyboard.press("Enter")
    expect(loc(".flyout-projects")).to_contain_text("第15区")
    expect(trigger).to_be_focused()
    assert loc("#project-flyout").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    loc(".flyout-projects a").first.click()
    expect(s.app.locator("h1")).to_contain_text("第15区")
    assert "#prep/first/" in p.url
    p.go_back()
    expect(s.app).to_contain_text("面试背景")
    s.check()
    print("PASS long company names, keyboard and project flyout", s.width, flush=True)



def reader_keys(s):
    p, loc = s.p, s.loc
    s.open("catalog/tab/pick")
    tabs = loc("#app .tabs")
    tabs.locator('[data-tab="pick"]').press("ArrowRight")
    expect(tabs.locator('[aria-selected="true"]')).to_have_attribute("data-tab", "check")
    expect(tabs.locator('[aria-selected="true"]')).to_be_focused()
    p.keyboard.press("End")
    expect(tabs.locator('[data-tab="hold"]')).to_be_focused()
    p.keyboard.press("Home")
    expect(tabs.locator('[data-tab="pick"]')).to_be_focused()
    s.open("book")
    op = loc("#app header [data-open-doc]").first
    op.press("Enter")
    drawer = loc("#drawer")
    expect(drawer).to_be_visible()
    doc = loc("#d-doc-tabs [data-switch-doc]").first
    doc.press("ArrowRight")
    expect(loc("#d-doc-tabs [data-switch-doc]").nth(1)).to_be_focused()
    expect(loc("#d-title")).to_contain_text("试点复盘")
    expect(loc("#d-kicker")).to_contain_text("2 / 6")
    expect(loc("#d-body .summary-row")).to_have_count(2)
    expect(loc("#d-body .summary-row .numeric-cell").last).to_have_text("41%")
    if s.width <= 900:
        p.keyboard.press("Tab")
        third = loc("#d-doc-tabs [data-switch-doc]").nth(2)
        expect(third).to_be_focused()
        p.wait_for_function("""() => {
            const button=document.activeElement.getBoundingClientRect()
            const list=document.querySelector('.doc-rail').getBoundingClientRect()
            return button.left>=list.left-1 && button.right<=list.right+1
        }""")
        expect(loc("#d-kicker")).to_contain_text("2 / 6")
        loc('[data-doc-step="1"]').click()
        expect(loc("#d-kicker")).to_contain_text("3 / 6")
    loc("#d-doc-tabs [aria-pressed=true]").press("End")
    expect(loc("#d-kicker")).to_contain_text("6 / 6")
    expect(loc("#d-doc-tabs [data-switch-doc]").last).to_be_in_viewport()
    p.keyboard.press("Escape")
    expect(op).to_be_focused()
    targets = [("#sb-search-btn", "#s-modal")] if s.width > 900 else [
        ("#mob-btn-search", "#s-modal"), ("#mob-btn-dir", "#dir-sheet")]
    for trigger, dialog in targets:
        loc(trigger).press("Enter")
        expect(loc(dialog)).to_be_visible()
        expect(loc(dialog + " :focus")).to_have_count(1)
        for key in ("Shift+Tab", "Tab", "Tab", "Shift+Tab"):
            p.keyboard.press(key)
            expect(loc(dialog + " :focus")).to_have_count(1)
        p.keyboard.press("Escape")
        expect(loc(dialog)).not_to_be_visible()
        expect(loc(trigger)).to_be_focused()
    s.check()
    print("PASS keyboard chapters, attachments, modal containment and focus return", s.width, flush=True)



def related_reading(s):
    p, loc = s.p, s.loc
    s.open("book")
    if s.width > 900:
        loc("[data-open-card-faq]:visible").first.click()
        expect(s.app).to_contain_text("相关问答与方法")
        jump = loc('.related-questions a[href*="first-item-0-q-0"]').first
        expect(jump).to_contain_text("为什么还不推广")
        s.shot("related")
        jump.click()
        expect(loc('#app [data-faq-id="first-item-0-q-0"].is-open')).to_be_visible()
        p.go_back()
        expect(s.app).to_contain_text("相关问答与方法")
        s.open("book")

    def citations():
        if s.width > 900:
            loc(".utility-menu > summary").first.click()
        loc("[data-refs]").first.click()
        expect(loc(".wb-tabs")).to_be_visible()

    citations()
    expect(loc('[data-ref-tab="current"]')).to_have_text("引用来源 1")
    expect(loc(".wb-panel .wb-item")).to_have_count(1)
    loc('[data-ref-tab="back"]').press("Enter")
    expect(loc('[data-ref-tab="back"]')).to_be_focused()
    expect(loc(".wb-panel")).to_contain_text("查看引用位置")
    loc('[data-ref-tab="add"]').press("Enter")
    if s.width > 900:
        expect(loc("#wb-find")).to_be_focused()
    else:
        expect(loc('[data-ref-tab="add"]')).to_be_focused()
    loc('[data-ref-kind="成果"]').click()
    loc("#wb-find").fill("这里没有这样一个项目")
    loc("[data-ref-reset]").click()
    expect(loc("#wb-find")).to_have_value("")
    expect(loc("#wb-find")).to_be_focused()
    expect(loc('[data-ref-kind="全部"]')).to_have_attribute("aria-pressed", "true")
    loc("#wb-find").fill("候补")
    s.shot("find-reference")
    loc('[data-ref-add][data-part="full"]').first.click()
    expect(loc("#drawer")).not_to_be_visible()
    citations()
    expect(loc('[data-ref-tab="current"]')).to_have_text("引用来源 2")
    loc("[data-ref-remove]").click()
    expect(loc("#wb-ref-status")).to_contain_text("原文保留")
    expect(loc(".wb-panel .wb-item")).to_have_count(1)
    p.keyboard.press("Escape")
    s.check()
    print("PASS related interview questions and local citation add, remove, refocus", s.width, flush=True)


def change_width(browser, shots):
    s = Screen(browser, 390, shots)
    p, loc = s.p, s.loc
    try:
        def resize(width):
            p.set_viewport_size({"width": width, "height": 825})
            # The layout code waits briefly to ignore temporary capture resizes.
            p.wait_for_timeout(370)
            s.check()

        s.open(ASK)
        item = loc('.leaf[data-faq-id="first-item-0-q-0"].is-open')
        expect(item).to_be_visible()
        expect(s.app).to_contain_text("待讨论")
        for width in (1214, 390, 1214):
            resize(width)
            expect(item).to_be_visible()
            expect(item.locator(".leaf-name").first).to_be_in_viewport()
            assert p.url.endswith("#" + ASK)
            if width > 900:
                expect(loc("#scene-head summary")).to_contain_text("初禾阅读")
                expect(loc("#sb-nav [data-all-projects]")).to_be_visible()
            else:
                expect(loc(".mobile-scene-title")).to_contain_text("一面")

        s.open("book?ref=work%2Fstage3%2Fchild%2Fw32")
        for width in (390, 1214):
            resize(width)
            expect(s.app.locator('[data-faq-id="w32"].is-open .leaf-name').first).to_be_in_viewport()
        loc(".utility-menu summary").first.click()
        loc("#btn-toggle-edit").click()
        loc("[data-start-edit]").first.click()
        edit = loc(".draft-editor textarea").first
        text = "尚未暂存的修改必须保留。"
        edit.fill(text)
        resize(390)
        dialogs = []

        def keep(dialog):
            dialogs.append(dialog.type)
            dialog.dismiss()

        p.on("dialog", keep)
        loc("#mob-btn-view").click()
        expect(edit).to_have_value(text)
        assert dialogs == ["confirm"], dialogs
        resize(1214)
        expect(edit).to_have_value(text)
        p.remove_listener("dialog", keep)
        edit.fill(edit.evaluate("el=>el.defaultValue"))
        loc("[data-de-cancel]").first.click()
        loc("#btn-toggle-edit").click()
        s.check()
        print("PASS resize with open original, interview and unsaved changes", flush=True)
    finally:
        s.close()



def compact_window(browser, shots):
    s = Screen(browser, 568, shots)
    p, loc = s.p, s.loc
    try:
        p.set_viewport_size({"width": 568, "height": 320})
        p.emulate_media(reduced_motion="reduce")
        s.open("book?ref=work%2Fstage3%2Fchild%2Fw32")
        loc('#app [data-open-doc="book-ledger"]:visible').first.click()
        expect(loc("#d-close")).to_be_focused()
        expect(loc("#d-foot-close")).to_be_hidden()
        expect(loc("#d-body")).to_contain_text("取书人数")
        assert loc("#d-body").bounding_box()["height"] >= 200
        s.shot("short-doc")
        loc("#d-close").click()
        expect(loc("#drawer")).to_be_hidden()
        loc("#mob-btn-dir").click()
        expect(loc("#dir-close")).to_be_focused()
        expect(loc("#dir-foot-close")).to_be_hidden()
        assert loc("#mob-nav").bounding_box()["height"] >= 230
        loc("#dir-close").click()
        loc("[data-refs]").first.click()
        expect(loc("#d-close")).to_be_focused()
        expect(loc("#d-foot-close")).to_be_hidden()
        p.keyboard.press("Escape")
        expect(loc("#drawer")).to_be_hidden()
        s.check()
        print("PASS low height, visible exits, readable table, keyboard focus", flush=True)
    finally:
        s.close()


def run(shots):
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        browser = pw.webkit.launch()
        try:
            change_width(browser, shots)
            compact_window(browser, shots)
            for width in (1214, 390, 320, 901):
                s = Screen(browser, width, shots)
                try:
                    guide(s)
                    reader_keys(s)
                    related_reading(s)
                    read_and_review(s)
                    search_context(s)
                    resumes(s, Path(tmp))
                    companies(s, Path(tmp))
                except Exception:
                    s.shot("failed")
                    print(s.errors, s.p.url, s.app.inner_text()[:95])
                    raise
                finally:
                    s.close()
        finally:
            browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--screens", type=Path)
    args = parser.parse_args()
    run(args.screens)
