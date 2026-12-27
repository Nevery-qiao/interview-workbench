"""Exercise a new local installation without touching ordinary profiles or skills."""

import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

from opener_checks import conversations, copy_openers
from playwright.sync_api import expect, sync_playwright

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
        expect(page.locator("#app")).to_contain_text("我整理了试点需求。")
        expect(page.locator("#role")).not_to_be_visible()

        page.locator("[data-read=fields]").first.click()
        page.fill("#legacy-role", "我负责取书页访谈，没有决定投放节奏。")
        page.locator("[data-read=saveFields]").click()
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
        expect(page.locator("#scene-head")).to_contain_text("增长产品经理")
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
        # Extend this old short project in place. Connect two stages, a file, an
        # anchored interview question, and a second project through a single source.
        call(
            "project",
            data={
                "id": key,
                "company": "晴谷书屋",
                "group": "借阅服务",
                "period": "试点期",
                "tabs": [
                    {
                        "id": "discovery",
                        "label": "访谈",
                        "sections": [
                            {"id": "problem", "label": "背景与目标", "overview": "读者担心白跑。"}
                        ],
                    },
                    {
                        "id": "rollout",
                        "label": "两店试点",
                        "sections": [
                            {
                                "id": "work",
                                "label": "主要工作",
                                "pillars": [
                                    {
                                        "id": "trial",
                                        "title": "比较两家门店",
                                        "children": [
                                            {
                                                "id": "numbers",
                                                "title": "比较首次借阅",
                                                "cue": "只比较完整观察周",
                                                "body": "按[[整周|窗口]]比较。\n\n1. **计算分母**\n   - 注册读者\n     - 门店去重\n2. <b>不要作为标签</b>",
                                                "hints": {"窗口": "完整七天"},
                                                "sources": ["original"],
                                            }
                                        ],
                                    }
                                ],
                            }
                        ],
                    },
                ],
                "docs": [
                    {
                        "id": "original",
                        "title": "登记原件",
                        "file": files[0]["id"],
                        "body": "虚构的原件测试",
                    }
                ],
            },
        )
        call(
            "session",
            data={
                "id": s["session"],
                "entries": [
                    {"id": key, "followups": [{"id": "who", "at": "numbers", "q": "观察了多久？"}]}
                ],
            },
        )
        fq = call("faq", data={"title": "怎么选观察周期？", "refs": [key + "/numbers"]})
        page.goto(call("start", "--session", s["session"], "--ask", key + "/who")["url"])
        expect(page.locator("details.wb-ask[open]")).to_contain_text("观察了多久")
        expect(page.locator(".wb-tabs .chosen")).to_have_text("两店试点")
        original = page.locator('[data-node="numbers"]')
        expect(original.locator(".leaf-body ol ul ul")).to_have_count(1)
        expect(original.locator(".leaf-body b")).to_have_count(0)
        expect(original.locator(".leaf-body")).to_contain_text("<b>不要作为标签</b>")
        original.locator('[data-read="doc"]').click()
        page.locator('[data-read="originalFile"]').click()
        expect(page.locator(".wb-image")).to_be_visible()
        page.wait_for_function("document.querySelector('.wb-image').naturalWidth > 0")
        page.keyboard.press("Escape")
        original.hover()
        original.locator('[data-read="edit"]').click()
        page.locator("#node-cue").fill("用户亲自校准的时间范围")
        page.locator('[data-read="save"]').click()
        saved()

        def point():
            return call("get", key)["tabs"][1]["sections"][0]["pillars"][0]["children"][0]

        assert point()["cue"] == "用户亲自校准的时间范围"
        update = call(
            "project",
            data={
                "id": key,
                "tabs": [
                    {
                        "id": "rollout",
                        "sections": [
                            {
                                "id": "work",
                                "pillars": [
                                    {
                                        "id": "trial",
                                        "children": [{"id": "numbers", "cue": "另一种说法"}],
                                    }
                                ],
                            }
                        ],
                    }
                ],
            },
        )
        assert "numbers.cue" in update["pending"]
        page.goto(fq["url"])
        page.locator('[data-read="peek"]').first.click()
        page.locator('dialog [data-read="goto"]').click()
        expect(original.locator(".leaf-body")).to_be_visible()
        page.locator(".wb-pending summary").click()
        page.locator("[data-read=suggest]").first.click()
        expect(page.locator("dialog")).to_contain_text("用户亲自校准的时间范围")
        page.locator("[data-read=keep]").click()
        saved()
        assert point()["cue"] == "用户亲自校准的时间范围"
        page.goto(call("start", "--project", key, "--ref", "numbers")["url"])
        expect(original.locator(".leaf-body")).to_be_visible()
        assert "ref=numbers" in page.url
        page.reload()
        expect(original.locator(".leaf-body")).to_be_visible()
        click("home")
        click("new")
        expect(page.locator("dialog .message")).to_contain_text("JD")
        click("manualInterview")
        page.fill("#jd", "校招\n职位名称：用户研究员\n访谈")
        expect(page.locator("#title")).to_have_value("用户研究员")
        click("create")
        saved()
        assert len(call("list")["sessions"]) == 2
        assert len(call("list")["projects"]) == 2
        page.locator("[data-read=fields]").first.click()
        page.locator("#legacy-role").focus()
        call("project", data={"id": key, "result": "首场访谈完成。"})
        page.fill("#legacy-role", "本地未提交的修改，不能盖掉其他修改")
        page.locator("[data-read=saveFields]").click()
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
