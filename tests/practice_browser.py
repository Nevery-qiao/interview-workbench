"""Open every drill in a clean WebKit context, including its matching source."""

import argparse
import json
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event, Thread
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import build_pages as site


class SilentFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if urlsplit(self.path).path.endswith("/practice.js"):
            self.server.allow_script.wait(timeout=15)
        super().do_GET()


def slow_script(browser, base, server):
    """Hold back JavaScript until the visible buttons have been checked."""
    page = browser.new_page()
    page.add_init_script("""Object.defineProperty(navigator,'clipboard',{
        value:{writeText:async value=>{window.copied=value}}})""")
    rel = site.path("zh", "growth")
    server.allow_script.clear()
    try:
        page.goto(base + rel, wait_until="commit")
        share = page.locator('[data-copy="share"]')
        prompt = page.locator('[data-copy="prompt"]')
        expect(share).to_be_visible()
        expect(share).to_be_disabled()
        expect(prompt).to_be_disabled()
        server.allow_script.set()
        expect(share).to_be_enabled()
        expect(prompt).to_be_enabled()
        share.click()
        assert page.evaluate("window.copied") == site.SITE + rel
        page.locator(".setup summary").click()
        prompt.click()
        assert site.REPO in page.evaluate("window.copied")
        print("PASS slow script, first share and prompt clicks")
    finally:
        server.allow_script.set()
        page.close()


def exercise(browser, base, shots=None, live=False):
    content = json.loads((ROOT / "showcase/rounds.json").read_text(encoding="utf8"))
    page = browser.new_page()
    page.set_default_timeout(3700 if not live else 15000)
    errors = []
    page.on("pageerror", lambda e: errors.append(e.message[:150]))
    page.on("response", lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    page.on(
        "request",
        lambda r: (
            errors.append("unexpected request")
            if r.method != "GET" or urlsplit(r.url).netloc != urlsplit(base).netloc
            else None
        ),
    )
    page.add_init_script(
        """Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.savedCopy=s}}})"""
    )

    def shot(name):
        if shots:
            shots.mkdir(exist_ok=True, parents=True)
            page.screenshot(path=shots / (name + ".png"))

    def fits():
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), page.url
        assert not errors, errors

    visits = 0
    for w in (1280, 390, 320) if not live else (1280, 390):
        page.set_viewport_size({"width": w, "height": 810})
        for lang in ("zh", "en"):
            for case in content:
                page.goto(base + site.path(lang, case["slug"]))
                for n, step in enumerate(case["pages"]):
                    rel = site.path(lang, case["slug"], step)
                    assert page.url.split("#")[0] == base + rel, page.url
                    expect(page.locator(".turn h2")).to_have_text(case[lang]["rounds"][n][1])
                    topic = case[lang]["rounds"][n][0]
                    expect(page.locator('.dots [aria-current="step"]')).to_contain_text(topic)
                    fits()
                    if n == 0 and case["slug"] == "growth":
                        shot(lang + "-" + str(w))
                    page.locator(".turn summary").click()
                    expect(page.locator(".answer")).to_be_visible()
                    expect(page.locator(".next small")).to_contain_text(
                        case[lang]["rounds"][(n + 1) % 3][0]
                    )
                    toggle = page.locator(".actions summary").bounding_box()
                    answer = page.locator(".answer").bounding_box()
                    following = page.locator(".next").bounding_box()
                    assert toggle["height"] < 60, (rel, toggle)
                    assert answer["y"] >= toggle["y"] + toggle["height"] - 1, rel
                    assert answer["width"] >= page.locator(".actions").bounding_box()["width"] - 2, rel
                    assert following["y"] >= answer["y"] + answer["height"] - 1, rel
                    if n == 1 and case["slug"] == "growth":
                        shot(lang + "-answer-" + str(w))
                    fits()
                    if w == 1280:
                        page.locator('[data-copy="share"]').click()
                        assert page.evaluate("window.savedCopy") == site.SITE + rel
                        page.locator(".notice").wait_for()
                        page.locator(".setup summary").click()
                        page.locator('[data-copy="prompt"]').click()
                        assert site.REPO in page.evaluate("window.savedCopy")
                        assert case[lang]["rounds"][n][4] in page.evaluate("window.savedCopy")
                    if n == 2:
                        page.locator("#language").click()
                        expect(page.locator(".turn h2")).to_have_text(
                            case["en" if lang == "zh" else "zh"]["rounds"][n][1]
                        )
                    else:
                        page.locator(".next").click()
                    visits += 1
    # Check the actual paragraph, not just the project title. A valid but
    # unrelated link is indistinguishable from a broken one to a new reader.
    expected = {
        "growth": ["为什么还不推广", "246/600", "按读者随机分组"],
        "systems": ["提交时再按版本核对一次", "查不到数量", "两个人同时预约"],
        "operations": ["为什么不直接在群里招人", "快开场时怎么办", "实际到场"],
        "campus": ["任课老师核对", "为什么只写书名不够", "下一步怎样验证"],
    }
    for width in (1250, 390):
        page.set_viewport_size({"width": width, "height": 815})
        for case in content:
            for n, step in enumerate(case["pages"]):
                page.goto(base + site.path("zh", case["slug"], step))
                page.locator(".turn summary").click()
                page.locator(".answer a").click()
                # The HTML starts with a loading label while the rest of the single
                # file is downloading. Use the navigation timeout for the document
                # and keep the usual rendering checks on the exact destination.
                page.wait_for_url(base + "demo/#" + case["links"][n], wait_until="domcontentloaded")
                expect(page.locator("#app")).to_contain_text(case["zh"]["name"])
                assert case["links"][n] in page.url, page.url
                match = expected[case["slug"]][n]
                expect(page.locator("#app .leaf.is-open").filter(has_text=match).first).to_be_visible()
                fits()

    def check_home(width):
        page.set_viewport_size({"width": width, "height": 810})
        page.goto(base)
        start = page.locator(".example-story")
        expect(start).to_contain_text("项目整理")
        expect(start).to_contain_text("面试备战")
        expect(page.locator(".turn,.switch,.example-story form")).to_have_count(0)
        assert page.url.split("#")[-1] == "start"
        fits()
        if shots:
            shot("workbench-" + str(width))
        start.locator("[data-install]").click()
        expect(start).to_contain_text("Python")
        expect(page.locator("dialog[open]")).to_have_count(0)
        assert site.REPO in page.evaluate("window.savedCopy")
        expect(start.locator("[data-install]")).to_contain_text("已复制")
        start.locator("[data-reveal]").click()
        expect(start.locator("#install-copy")).to_be_visible()
        start.locator("[data-reveal]").click()
        start.locator(".leaf-btn").first.click()
        expect(start.locator(".leaf-body").first).to_contain_text("246/600")
        expect(start.locator("[data-hint-key]").first).to_be_visible()
        fits()
        start.locator(".example-line a").click()
        expect(page.locator("#app .leaf.is-open").first).to_contain_text("246/600")
        page.go_back()
        expect(start).to_be_visible()
        expect(start.locator(".leaf.is-open")).to_have_count(1)
        for index, phrase in enumerate(["为什么还不推广", "新门店能直接沿用"]):
            start.locator(".example-question").nth(index).click()
            expect(page.locator("#app .leaf.is-open").filter(has_text=phrase).first).to_be_visible()
            fits()
            if width > 900 and not index:
                page.locator("#app").get_by_text("核对两家店的取书人数和计算方法").first.click()
                expect(page.locator("#drawer")).not_to_be_visible()
                expect(page.locator("#app .leaf.is-open").filter(has_text="为什么还不推广")).to_have_count(1)
                expect(page.locator("#app .leaf.is-open").filter(has_text="246/600")).to_have_count(1)
                assert not page.locator(".hint-popover:visible").count()
                page.go_back()
                expect(page.locator("#app")).to_contain_text(phrase)
            page.go_back()
            expect(start).to_be_visible()

    for width in (1350, 390, 320) if not live else (1350, 390):
        check_home(width)
    for width in (1214, 320):
        page.set_viewport_size({"width": width, "height": 810})
        page.goto(base + "404.html")
        expect(page.locator("h1")).to_have_text("找不到这个页面")
        expect(page.locator(".not-found-links a")).to_have_count(3)
        fits()
        shot("missing-page-" + str(width))
        page.locator(".not-found-links a").nth(1).click()
        page.wait_for_url(base + "#prep", wait_until="domcontentloaded")
        expect(page.locator("#app")).to_contain_text("项目")
    page.set_viewport_size({"width": 1280, "height": 810})
    for case in content[1:]:
        page.goto(base + case["slug"] + "/#practice")
        expect(page.locator("#app")).to_contain_text(case["zh"]["name"])
        page.locator(".local-tools [data-home]").click()
        expect(page.locator(".example-story")).to_be_visible()
    for lang in ("zh", "en"):
        page.goto(base + site.path(lang, "growth"))
        page.evaluate("""() => {
          navigator.clipboard.writeText = async () => { throw Error("blocked") }
        }""")
        for kind in ("share", "prompt"):
            if kind == "prompt":
                page.locator(".setup summary").click()
            page.locator(f'[data-copy="{kind}"]').click()
            expect(page.locator("#manual-copy")).to_be_visible()
            text = page.evaluate("String(window.getSelection())")
            assert site.REPO in text if kind == "prompt" else text == site.SITE + site.path(lang, "growth")
            page.keyboard.press("Escape")
            expect(page.locator("#manual-copy")).not_to_be_visible()
    for alias in ("#practice", "demo/"):
        page.goto(base + alias)
        expect(page.locator(".example-story")).to_be_visible()
    assert not errors, errors
    print("PASS", visits, "optional views, links, the workbench start page, install prompt, two interviews and old URLs.")
    page.close()


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--live", action="store_true")
    args.add_argument("--screens", type=Path)
    opts = args.parse_args()
    with TemporaryDirectory() as d, sync_playwright() as pw:
        server = None
        if opts.live:
            base = site.SITE
        else:
            site.generate(Path(d) / "interview-workbench")
            server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SilentFiles, directory=d))
            server.allow_script = Event()
            server.allow_script.set()
            Thread(target=server.serve_forever, daemon=True).start()
            base = f"http://127.0.0.1:{server.server_port}/interview-workbench/"
        b = pw.webkit.launch()
        try:
            if server:
                slow_script(b, base, server)
            exercise(b, base, opts.screens, opts.live)
        finally:
            b.close()
            if server:
                server.shutdown()
                server.server_close()
