"""End-to-end checks on the actual offline file. Run in a new Playwright browser."""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright, expect
from opener_checks import conversations, copy_openers

parser = argparse.ArgumentParser()
parser.add_argument("--page", type=Path, default=Path(__file__).resolve().parents[1] / "index.html")
parser.add_argument("--screens", type=Path)
parser.add_argument("--channel", default="chrome")
args = parser.parse_args()
url = args.page.resolve(strict=True).as_uri()
errors, requests = [], []

def check_page(browser, folder):
    ctx = browser.new_context(viewport={"width": 1280, "height": 720}, locale="zh-CN", offline=True)
    page = ctx.new_page()
    page.set_default_timeout(3000)
    page.on("pageerror", lambda err: errors.append(str(err)))
    ctx.on("request", lambda req: requests.append(req.url) if req.url.startswith(("http:", "https:")) else None)

    def click(action):
        scope=page.locator("dialog") if page.locator("dialog").is_visible() else page
        scope.locator(f'[data-act="{action}"]:visible').first.click()
    def tab(name):
        page.locator(f'[data-act="tab"][data-id="{name}"]').click()
    def field(id):
        return page.locator("#"+id)
    def screenshot(name):
        if args.screens:
            args.screens.mkdir(parents=True, exist_ok=True)
            page.mouse.move(4, 4)
            page.screenshot(path=args.screens/(name+".png"), animations="disabled")
    def view(w, h):
        page.set_viewport_size({"width":w,"height":h})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    def take(action, filename):
        with page.expect_download() as pending:
            click(action)
        target=folder/filename
        pending.value.save_as(target)
        return target

    page.goto(url)
    screenshot("start")
    conversations(page)
    view(1280,800)
    screenshot("home")
    view(390,844)
    screenshot("narrow")
    view(1280,800)
    copy_openers(page)
    click("manualInterview")
    click("create")
    expect(field("formError")).to_contain_text("岗位")
    field("title").fill("资料工具 · 前端开发实习生")
    click("start")
    click("demo")
    expect(page.locator(".title h2")).to_have_text("新读者首次借阅优化")
    expect(field("role")).to_have_value("我拆了借阅漏斗，回访中途退出的读者，负责取书页方案和试点复盘。")
    tab("practice")
    expect(page.locator(".question")).to_contain_text("41%")
    screenshot("practice")
    click("questionTalk")
    expect(page.locator("dialog .message")).to_contain_text("虚构演练")
    expect(page.locator("dialog .message")).to_contain_text("41%")
    click("close")
    tab("review")
    screenshot("review")
    click("exit")
    expect(page.locator('#root [data-act="manualInterview"]')).to_have_text("继续手动草稿")
    click("manualInterview")
    expect(field("title")).to_have_value("资料工具 · 前端开发实习生")
    page.reload()
    conversations(page)
    click("manualInterview")
    expect(field("title")).to_have_value("资料工具 · 前端开发实习生")
    field("jd").fill("负责大文件上传体验、前端性能分析与稳定性改进，和后端团队一起跟进线上指标。")
    resume=folder/"resume.md"
    resume.write_text("不应保留的联络方式\n\n课程小组云盘项目\n\n我们做了断点续传，上传成功率从 80% 升到 95%。\n\n社团报名工具\n维护报名表单。", encoding="utf-8")
    field("txt").set_input_files(resume)
    expect(field("segments")).to_contain_text("4 段")
    click("create")
    page.locator(".part input").first.uncheck()
    page.locator('[data-act="join"]').nth(1).click()
    click("confirmParts")
    expect(page.locator(".title h2")).to_have_text("课程小组云盘项目")
    expect(page.locator(".quote")).to_contain_text("80%")
    expect(field("role")).not_to_be_visible()
    click("editFields")
    field("role").fill("我写了重试按钮。")
    click("editFields")
    expect(field("reading")).to_contain_text("我写了重试按钮。")
    page.reload()
    expect(field("role")).to_have_value("我写了重试按钮。")
    click("coach")
    expect(page.locator("dialog .message")).to_contain_text("课程小组云盘项目")
    click("externalCoach")
    assert "社团报名" not in field("prompt").input_value()
    assert "不应保留" not in field("prompt").input_value()
    page.get_by_label("本场其他项目原文").check()
    assert "社团报名" in field("prompt").input_value()
    page.get_by_label("本场其他项目原文").uncheck()
    page.get_by_role("button",name="模拟面试",exact=True).click()
    prompt=field("prompt").input_value()
    assert "扮演" in prompt
    packet=json.loads(prompt.splitlines()[-1])
    packet.update(role="我负责前端上传进度显示和重试按钮。上传接口由组员负责，我没有参与续传协议设计。",
                  result="开发联调时的 80% 是粗估。验收时测了 20 个文件，19 个上传成功，成功率为 95%。两个阶段的文件大小不同，不能据此认定上传成功率提升了 15 个百分点。",
                  focus="讲清前端进度显示和重试按钮的实际作用，区分个人贡献与团队验收结果。",
                  gap="点击重试后是从头上传，还是从上次中断的位置继续？",
                  questions=["用户上传大文件中途断网，恢复网络后点击你做的重试按钮，前端会怎么处理？","如果要验证断点续传是否提高了上传成功率，你会怎么设计前后两轮测试？"])
    field("reply").fill(json.dumps(dict(packet,target="other/other"),ensure_ascii=False))
    click("preview")
    expect(field("err")).to_contain_text("编号")
    field("reply").fill("```json\n"+json.dumps(packet,ensure_ascii=False)+"\n```")
    click("preview")
    expect(page.locator('input[value="role"]')).not_to_be_checked()
    click("accept")
    expect(field("role")).to_have_value("我写了重试按钮。")
    expect(field("result")).to_have_value(packet["result"])
    tab("practice")
    expect(page.locator(".question")).to_have_text(packet["questions"][0])
    expect(field("answer")).not_to_be_visible()
    click("questionTalk")
    expect(page.locator("dialog .message")).to_contain_text(packet["questions"][0])
    click("selfPractice")
    field("answer").fill("我们做了重试按钮和状态提示。")
    click("answer")
    expect(page.locator(".question")).to_contain_text("亲自")
    expect(page.locator(".record")).to_have_count(1)
    click("recap")
    expect(page.locator("dialog .message")).to_contain_text("前端开发实习生")
    click("manualRecap")
    field("recap").fill("实际被问到进度条状态")
    click("saveRecap")
    md=take("export","review.md").read_text(encoding="utf-8")
    assert "95%" in md and "实际被问到" in md and "不应保留" not in md
    click("new")
    expect(page.locator("dialog .message")).to_contain_text("JD")
    click("manualInterview")
    field("title").fill("第二场 · 交互设计")
    page.get_by_label("课程小组云盘项目").check()
    click("create")
    expect(field("role")).to_have_value("我写了重试按钮。")
    expect(page.locator(".lead")).not_to_contain_text(packet["focus"])
    click("editFields")
    field("goal").fill("让上传状态可见 <b>原文</b>")
    tab("practice")
    expect(page.locator(".record")).to_have_count(0)
    click("sessions")
    page.get_by_role("button",name="资料工具 · 前端开发实习生").click()
    expect(field("goal")).to_have_value("让上传状态可见 <b>原文</b>")
    tab("review")
    expect(field("root").locator("b")).to_have_count(0)
    expect(page.locator(".record")).to_have_count(1)
    click("library")
    field("search").fill("实际被问到")
    expect(page.locator(".librow")).to_have_count(2)  # The recap belongs to the entire session.
    field("search").fill("重试按钮")
    expect(page.locator(".librow")).to_have_count(1)
    click("openProject")
    expect(page.locator(".related")).to_have_count(2)
    click("data")
    saved=take("backup","data.json")
    raw=saved.read_text(encoding="utf-8")
    assert "不应保留" not in raw and "晴谷书屋" not in raw
    assert len(json.loads(raw)["projects"])==2
    click("clear")
    click("confirm")
    conversations(page)
    click("data")
    field("restore").set_input_files(saved)
    click("confirm")
    page.reload()
    expect(field("role")).to_have_value("我写了重试按钮。")
    click("data")
    second=take("backup","data2.json")
    assert json.loads(raw)==json.loads(second.read_text(encoding="utf-8"))
    click("close")
    view(375,812)
    click("coach")
    assert page.locator("dialog").evaluate("x=>x.scrollWidth<=x.clientWidth")
    click("close")
    other=ctx.new_page()
    other.goto(url)
    click("editFields")
    field("role").fill("只留在主页面的修改")
    expect(other.locator("#notice")).to_contain_text("另一个页面")
    other.close()
    ctx.close()
    assert not errors, errors
    assert not requests, requests
    print("PASS offline file · sample isolation · draft · text import · segment/merge · AI preview · practice · two sessions · export · restore · parallel tabs · no HTTP")

with TemporaryDirectory() as tmp, sync_playwright() as playwright:
    chrome=playwright.chromium.launch(channel=args.channel, headless=True)
    try:
        check_page(chrome,Path(tmp))
    finally:
        chrome.close()
