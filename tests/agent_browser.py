"""Exercise a new local installation without touching ordinary profiles or skills."""

import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from opener_checks import conversations, copy_openers

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("--screens", type=Path)
parser.add_argument("--channel", default="chrome")
args = parser.parse_args()


def main(tmp):
    home = tmp / "my private notebook"
    skills = tmp / "profile/.agents/skills"

    def call(*parts, data=None, setup=False):
        cmd = [sys.executable, str((ROOT if setup else home) / "notes.py")]
        reply = subprocess.run(
            cmd + list(parts),
            input=json.dumps(data, ensure_ascii=False).encode(),
            capture_output=True,
            timeout=15,
        )
        assert reply.returncode == 0, reply.stderr.decode()
        return json.loads(reply.stdout)

    def install():
        return call(
            "--home",
            str(home),
            "install",
            "--agent",
            "codex",
            "--skills-dir",
            str(skills),
            setup=True,
        )

    def run(browser):
        context = browser.new_context(viewport={"width": 1280, "height": 800})
        page = context.new_page()
        page.set_default_timeout(5000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        context.on(
            "request",
            lambda req: (
                errors.append("unexpected remote request")
                if urlsplit(req.url).hostname not in ("127.0.0.1", None)
                else None
            ),
        )

        def click(name):
            scope = page.locator("dialog") if page.locator("dialog").is_visible() else page
            scope.locator('[data-act="' + name + '"]:visible').first.click()

        def shot(name):
            if args.screens:
                args.screens.mkdir(parents=True, exist_ok=True)
                page.mouse.move(2, 2)
                page.screenshot(path=args.screens / (name + ".png"), animations="disabled")

        def saved():
            expect(page.locator("#status")).to_have_text("已自动保存")

        data = install()
        assert len(data["skills"]) == 2
        assert all(
            str(home / "notes.py") in (Path(p) / "SKILL.md").read_text(encoding="utf8")
            for p in data["skills"]
        )
        assert call("list") == {"projects": [], "sessions": [], "inbox": 0}
        page.goto(data["url"])
        conversations(page)
        shot("connected")
        copy_openers(page)
        assert call("status")["revision"] == 0
        click("manualInterview")
        page.fill("#jd", "校招\n岗位名称：运营专员")
        click("create")
        expect(page.locator("h1")).to_have_text("运营专员")
        expect(page.locator("#root .opener .message")).to_contain_text("运营专员")
        click("editSession")
        click("deleteSession")
        click("confirm")
        conversations(page)
        click("manualExperience")
        page.fill("#experienceName", "活动报名工具")
        page.fill("#experienceSource", "我负责设计候补报名表单。")
        click("createProject")
        saved()
        assert len(call("list")["projects"]) == 1
        assert call("list")["sessions"] == []
        click("refine")
        expect(page.locator("dialog .message")).to_contain_text("活动报名工具")
        click("close")
        click("reuse")
        expect(page.locator("dialog .message")).to_contain_text("活动报名工具")
        click("close")
        click("library")
        click("addExperience")
        expect(page.locator("dialog .message")).to_contain_text("梳理")
        expect(page.locator("#experienceSource")).to_have_count(0)
        click("close")
        click("materials")
        pages = [
            {
                "name": "岗位截图.png",
                "mimeType": "image/png",
                "buffer": (ROOT / "docs/home.png").read_bytes(),
            },
            {"name": "项目原话.md", "mimeType": "text/markdown", "buffer": "测试材料".encode()},
        ]
        page.locator("#uploads").set_input_files(pages)
        expect(page.locator(".material")).to_have_count(2)
        files = call("inbox")
        assert [Path(x["path"]).read_bytes() for x in files] == [p["buffer"] for p in pages]
        shot("materials")
        result = call(
            "project",
            data={
                "source": "访谈发现读者担心白跑一趟。",
                "title": "新读者首次借阅优化",
                "role": "我整理了试点需求。",
                "consume": [files[1]["id"]],
            },
        )
        key = result["project"]
        assert len(call("inbox")) == 1
        expect(page.get_by_text("已整理", exact=True)).to_be_visible(timeout=7000)
        page.goto(result["url"])
        expect(page.locator("#role")).to_have_value("我整理了试点需求。")
        expect(page.locator("#role")).not_to_be_visible()
        expect(page.locator("#reading")).to_contain_text("我整理了试点需求。")
        click("editFields")
        page.fill("#role", "我负责取书页访谈，没有决定投放节奏。")
        page.locator("h1").click()
        saved()
        assert call("get", key)["role"] == "我负责取书页访谈，没有决定投放节奏。"
        delta = call(
            "project",
            data={"id": key, "role": "我决定了投放节奏。", "goal": "让新读者能顺利拿到第一本书。"},
        )
        assert delta["pending"] == ["role"] and delta["changed"] == ["goal"]
        expect(page.get_by_text("采用建议")).to_be_visible(timeout=7000)
        shot("compare")
        click("decide")
        saved()
        assert call("get", key)["role"] == "我负责取书页访谈，没有决定投放节奏。"
        s = call(
            "session",
            data={
                "jd": "招聘中\n招聘岗位：增长产品经理\n提升借阅转化",
                "focus": "用访谈原话讲清改版依据。",
                "entries": [{"id": key, "main": True, "questions": ["怎么知道读者担心白跑？"]}],
                "consume": [files[0]["id"]],
            },
        )
        assert s["title"] == "增长产品经理"
        assert not call("inbox")
        page.goto(s["url"])
        expect(page.locator("h1")).to_have_text("增长产品经理")
        shot("project")
        click("coach")
        expect(page.locator("dialog .message")).to_have_text(
            "请读取面试手记的「增长产品经理」和「新读者首次借阅优化」。请以本轮面试官身份只问一个具体问题，等我回答再追问。练完帮我把真实回答和待补的地方留在本场。"
        )
        click("close")
        page.locator('[data-id="practice"]').click()
        expect(page.locator(".question")).to_have_text("怎么知道读者担心白跑？")
        expect(page.locator("#answer")).not_to_be_visible()
        click("questionTalk")
        expect(page.locator("dialog .message")).to_contain_text("怎么知道读者担心白跑")
        click("selfPractice")
        page.fill("#answer", "我回访了三位读者。")
        click("answer")
        saved()
        assert call("get", s["session"])["entries"][0]["history"][0]["a"] == "我回访了三位读者。"
        click("addProject")
        expect(page.locator("dialog .message")).to_contain_text("增长产品经理")
        click("close")
        click("new")
        expect(page.locator("dialog .message")).to_contain_text("JD")
        click("manualInterview")
        page.fill("#jd", "校招\n职位名称：用户研究员\n访谈")
        expect(page.locator("#title")).to_have_value("用户研究员")
        click("create")
        saved()
        assert len(call("list")["sessions"]) == 2
        assert len(call("list")["projects"]) == 2
        click("editFields")
        page.locator("#role").focus()
        call("project", data={"id": key, "result": "首场访谈完成。"})
        page.fill("#role", "本地未提交的修改，不能盖掉其他修改")
        expect(page.locator("#notice")).to_contain_text("更新")
        assert call("get", key)["result"] == "首场访谈完成。"
        page.close(run_before_unload=False)
        assert not errors, errors
        assert install()["url"]
        assert len(call("list")["sessions"]) == 2
        context.close()
        print(
            "PASS new install · zero-session project · original files · agent write · hand edits · conflict · job title · deep links · follow-up · second role · re-install"
        )

    try:
        with sync_playwright() as api:
            browser = api.chromium.launch(channel=args.channel, headless=True)
            try:
                run(browser)
            finally:
                browser.close()
    finally:
        if (home / "notes.sqlite3").exists():
            call("stop")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as directory:
        main(Path(directory))
