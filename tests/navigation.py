"""Exercise the same materials via the flyout, title lookup, follow-ups and Back."""

import argparse
import json
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from notes import session_route

SAMPLE = json.loads((ROOT / "desktop/demo.json").read_text(encoding="utf8"))


def exercise(browser, url, out):
    page = browser.new_page(viewport=dict(width=1210, height=760))
    page.set_default_timeout(2500)
    errors = []
    page.on("pageerror", lambda err: errors.append(err.stack[:360]))

    def shot(name):
        if out:
            out.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=out / (name + ".png"), animations="disabled")

    find = page.locator
    key = page.keyboard.press
    click = page.click
    user_input = find("#s-input")
    overlay = find("#project-flyout")
    menu = find("[data-all-projects]")
    sidebar = find("#sidebar")
    content = find("#app")

    def route():
        return page.url.partition("#")[2]

    def at(destination):
        expect(page).to_have_url(url + "#" + destination, timeout=2300)
        expect(find("#s-modal")).to_be_hidden()
        expect(overlay).to_be_hidden()
        expect(find("#drawer")).to_be_hidden()
        assert not errors, errors

    def position():
        return find("#main-wrap").evaluate("el=>el.scrollTop")

    def original(destination, top):
        at(destination)
        page.wait_for_function(
            'top => Math.abs(document.querySelector("#main-wrap").scrollTop - top) < 2', arg=top
        )

    def lookup(q):
        click("#sb-search-btn")
        user_input.fill(q)
        return find("#s-body .res-item").first

    def results(q, expected):
        item = lookup(q)
        expect(item).to_have_attribute("href", "#" + expected, timeout=2500)
        item.click()
        at(expected)

    def picker(faq=False):
        menu.click()
        expect(overlay).to_be_visible()
        click("#materials-faq" if faq else "#materials-work")

    def back(dest):
        page.go_back()
        at(dest)

    ask = session_route(SAMPLE, "first", ask="book/first-item-0-q-0")
    method = session_route(SAMPLE, "first", material="faq/method/reasoning/step-4")
    try:
        page.goto(url)
        expect(content).to_contain_text("新读者首次借阅优化")
        click(".example-top [data-guide]")
        click('#notes-dialog [data-go="prep/first"]')
        at("prep/first")
        expect(sidebar).to_contain_text("读者访谈")
        expect(sidebar).not_to_contain_text("简历备查")
        click("#sb-nav .dir-discussion")
        at(ask)
        page.wait_for_function('document.querySelector("#main-wrap").scrollTop>100')
        pos = position()
        print("ask", ask, pos)
        for dims in [(910, 600), (1024, 768), (1350, 840)]:
            page.set_viewport_size({"width": dims[0], "height": dims[1]})
            menu.hover()
            expect(overlay).to_be_visible()
            click("#materials-faq")
            expect(find("#materials-questions")).to_contain_text("门店履约")
            expect(find("#materials-questions")).to_contain_text("项目复盘")
            expect(find("#materials-questions")).not_to_contain_text("岗位推演")
            box = overlay.bounding_box()
            assert (
                box["y"] >= 0
                and box["x"] >= 0
                and box["y"] + box["height"] <= dims[1] + 1
                and box["x"] + box["width"] <= dims[0] + 1
            ), box
            if dims[0] == 1350:
                shot("materials")
            key("Escape")
            at(ask)
            page.mouse.move(790, 320)
        # Make the starting position deterministic after resizing across breakpoints.
        page.reload()
        expect(find('[data-faq-id="first-item-0-q-0"].is-open')).to_be_visible()
        page.wait_for_function('document.querySelector("#main-wrap").scrollTop>100')
        pos = position()
        menu.focus()
        key("ArrowRight")
        expect(overlay).to_be_visible()
        key("Escape")
        expect(menu).to_be_focused()
        picker(True)
        faq_links = find("#materials-questions a").evaluate_all(
            "a=>a.map(link=>[link.textContent.trim(),link.hash.slice(1)])"
        )
        assert len(faq_links) == 9 and len(set(x[1] for x in faq_links)) == 9
        click('#materials-questions a[href="#' + method + '"]')
        at(method)
        expect(sidebar).to_contain_text("初禾阅读")
        expect(content).to_contain_text("决定是否扩大试点")
        shot("in-session")
        back(ask)
        original(ask, pos)
        expect(find('[data-faq-id="first-item-0-q-0"].is-open')).to_be_visible()
        picker()
        click('[data-project-company="org-1"]')
        expect(find(".flyout-projects")).to_contain_text("校园闲置教材交换")
        click('[data-project-company="org-0"]')
        click('#materials-cards a[href="#prep/first/project/wait"]')
        at("prep/first/project/wait")
        expect(content).to_contain_text("读书会报名与候补")
        back(ask)
        original(ask, pos)
        hit = lookup("41%")
        expect(hit).to_contain_text("试点见效后暂缓推广")
        hit.click()
        expect(find("#d-body")).to_contain_text("246/600")
        expect(find("#d-meta a")).to_have_text("查看原文")
        assert route() == ask
        shot("source")
        click("#d-meta a")
        target = session_route(SAMPLE, "first", material="card/book/root/work/stage3/child/w32")
        at(target)
        expect(find('[data-hint-key="首借"]:visible').first).to_be_visible()
        assert len(page.context.pages) == 1
        back(ask)
        original(ask, pos)
        key("/")
        expect(user_input).to_have_value("41%")
        user_input.fill("")
        expect(find("#s-body")).to_contain_text("本场问题")
        user_input.fill("预约")
        expect(find("#s-body [data-result]")).not_to_have_count(0)
        key("ArrowDown")
        key("Escape")
        click("#open-catalog")
        at("book")
        key("/")
        expect(user_input).to_have_value("")
        key("Escape")
        click("#mode-faq")
        at("questions")
        click('#sb-nav a[href="#faq/group/method/item/reasoning/question/step-4"]')
        at("faq/group/method/item/reasoning/question/step-4")
        click("#mode-faq")
        at("faq/group/method/item/reasoning/question/step-4")
        click(".current-scene")
        original(ask, pos)
        key("/")
        expect(user_input).to_have_value("预约")
        key("Escape")
        key("/")
        user_input.fill("读者")
        expect(find("#lookup-scope")).to_be_visible()
        scope = find("#lookup-scope option").evaluate_all(
            "options=>options.find(e=>e.textContent.includes('工作总表'))?.value"
        )
        assert scope
        find("#lookup-scope").select_option(scope)
        expect(find("[data-result]").first).to_be_visible()
        for _ in range(5):
            key("ArrowDown")
        current = find("#s-body .is-selected").first.inner_text()
        scroll = find("#s-body").evaluate("el=>el.scrollTop")
        key("Escape")
        key("/")
        expect(user_input).to_have_value("读者")
        expect(find("#lookup-scope")).to_have_value(scope)
        assert find("#s-body .is-selected").first.inner_text() == current
        assert abs(find("#s-body").evaluate("el=>el.scrollTop") - scroll) < 2
        key("Escape")
        print(
            "PASS temporary and pinned materials, full reading, fragment preview, history and search isolation"
        )
        for scene in ("first", "second"):
            start = "prep/" + scene
            page.goto(url + "#" + start)
            expect(content).to_contain_text("面试背景")
            picker()
            expected = session_route(SAMPLE, scene, material="card/book")
            expect(
                find("#materials-cards a").filter(has_text="新读者首次借阅优化")
            ).to_have_attribute("href", "#" + expected)
            key("Escape")
            # One resume row should never repeat an identical destination.
            click("#app [data-study-resume]")
            rows = find("#app .resume-jump-row").evaluate_all(
                "rows=>rows.map(el=>[...el.querySelectorAll('a')].map(a=>a.hash))"
            )
            assert rows and all(len(parts) == len(set(parts)) for parts in rows), rows
            assert any("#" + expected in parts for parts in rows), (expected, rows)
            click('.resume-jump-row a[href="#' + expected + '"]')
            at(expected)
            page.go_back()
            expect(find("#resume-choice")).to_be_visible()
            back(start)
            results("新读者首次借阅优化", expected)
            expect(content).to_contain_text("新读者首次借阅优化")
            assert find("#sb-nav [data-project-questions]:visible").count() == 0
            click("[data-review-outline]")
            quick = find(".review-index a").evaluate_all("a=>a.map(link=>link.hash.slice(1))")
            key("Escape")
            back(start)
            click("#sb-search-btn")
            user_input.fill("")
            expect(find("#s-body")).to_contain_text("本场问题")
            index = find(".quick-question").evaluate_all(
                "a=>a.map(link=>[link.firstChild.textContent,link.hash.slice(1)])"
            )
            assert set(quick) <= {href for _, href in index}, (quick, index)
            key("Escape")
            assert len(quick) == 3 and len(index) == (6 if scene == "first" else 3)
            for title, href in index:
                results(title, href)
                if href.endswith("measure-more"):
                    expect(find('.leaf[data-faq-id="measure-more"].is-open')).to_contain_text(
                        "七天"
                    )
                back(start)
            if scene == "first":
                short = find("#sb-nav [data-question-id]").evaluate_all(
                    "links=>links.map(el=>[el.innerText,el.hash.slice(1)])"
                )
                assert len(short) == 3
                for title, href in short:
                    results(title, href)
                    back(start)
            for title, href in faq_links:
                results(title, href.replace("prep/first/", "prep/" + scene + "/"))
                back(start)
            print(
                "PASS",
                scene,
                len(index),
                "question titles,",
                len(faq_links),
                "shared items,",
                len(quick),
                "quick links",
            )
        assert not errors, errors
    except Exception:
        print("Failure at", route(), errors, content.inner_text()[:65])
        shot("failed-navigation")
        raise
    finally:
        page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--page", type=Path, default=ROOT / "index.html")
    parser.add_argument("--screens", type=Path)
    parser.add_argument("--channel", default="webkit")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = (
            playwright.webkit.launch(headless=True)
            if args.channel == "webkit"
            else playwright.chromium.launch(channel=args.channel, headless=True)
        )
        exercise(browser, args.page.resolve().as_uri(), args.screens)
        browser.close()
