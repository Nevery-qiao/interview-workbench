"""Look up an exception and a result in the same project, using new phrasing."""

from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

from first_use import Trial


def run(browser):
    with TemporaryDirectory() as folder:
        trial = Trial(Path(folder), "codex")
        call = trial.call
        fault = "票面信息无法辨认时，保留申请，请员工重新拍摄。"
        number = "两次各抽查 100 份申请，初审通过率从 76% 变为 84%。"
        title = "报销照片初审"
        try:
            trial.setup()
            call("outline", data=dict(id="bills", title=title, blocks=["root/work"], approval="演练确认结构"))
            work = dict(id="work", label="主要工作", items=[
                dict(id="retry", title="请员工重新拍摄", cue="看不清时先保留申请。",
                     body="没图或图片看不清时不拒绝申请。" + fault),
                dict(id="count", title="统计申请通过率", cue="第二次抽查的申请中有 84% 通过了初审。", body=number)
            ])
            record = dict(card_id="bills", title=title, company="模拟财务团队", sections=[work])
            t, _ = trial.prepare(dict(kind="project", record=record, blocks=["root/work"], sources=[fault, number]))
            call("publish", data=trial.mock_review(t, "演练同意收录做法"))
            call("ledger", data=dict(id="finance", title="财务系统一面", modules={"bills": dict(status="待讨论")}))
            questions = []
            for key, question in [("count", "照片初审的申请通过率是多少？"), ("retry", "照片看不清怎么补交？")]:
                questions.append(dict(
                    id=key, title=question, review_tab="root", review_section="work", review_source_only=True,
                    references=[dict(source="card/bills/root/work/" + key, part="full")],
                ))
            questions[0]["keywords"] = "八个百分点 怎么算 初审"
            record = dict(id="case-finance", kind="topic", title="财务系统一面",
                          prep_plan=dict(id="finance", name="模拟企业服务", role="产品经理", round="一面"),
                          items=[dict(id="expense", title=title, review_card="bills", children=questions)])
            t, _ = trial.prepare(dict(kind="group", record=record, ledger="finance", module="bills",
                                      direct="模拟用户仅收录原文两问", sources=[fault, number]))
            call("publish", data=trial.mock_review(t, "模拟用户同意收录本场"))
            link = call("start", "--session", "finance")["url"]
            for width in (1214, 390):
                page = browser.new_page(viewport=dict(width=width, height=854))
                page.set_default_timeout(3500)
                page.goto(link)
                expect(page.locator("#app")).to_contain_text("面试背景")
                if width > 900:
                    page.locator(".local-actions [data-progress]").click()
                    expect(page.locator(".ledger-module strong")).to_have_text(title)
                    page.locator("#dismiss-notes").click()
                    assert "bills" in call("ledger-show", "finance")["modules"]
                for query, key in [
                    ("没图怎么办", "retry"), ("照片模糊还能申请吗", "retry"),
                    ("图像不清晰怎么处理？", "retry"), ("没图", "retry"),
                    ("84%", "count"), (questions[0]["title"], "count"),
                    ("八个百分点", "count"), ("8 个百分点", "count"), ("8个百分点是怎么算出来的", "count"),
                    ("百分之八十四", "count")
                ]:
                    page.locator("#sb-search-btn" if width > 900 else "#mob-btn-search").click()
                    page.locator("#s-input").fill(query)
                    first = page.locator("#s-body .res-item").first
                    expect(first).to_contain_text(questions[int(key == "retry")]["title"])
                    assert first.get_attribute("href").endswith(key), query
                    page.keyboard.press("Enter")
                    expect(page.locator("#app .leaf.is-open").first).to_contain_text(fault if key == "retry" else number)
                    page.go_back()
                    expect(page.locator("#app")).to_contain_text("面试背景")
                page.locator("#sb-search-btn" if width > 900 else "#mob-btn-search").click()
                for absent in ("8%", "4%", "84个百分点", "百分之八"):
                    page.locator("#s-input").fill(absent)
                    expect(page.locator("[data-lookup-empty]")).to_be_visible()
                    expect(page.locator("#s-body .res-item")).to_have_count(0)
                page.close()
                print("PASS original title, short condition, paraphrase, number and return", width)
        finally:
            trial.stop()


if __name__ == "__main__":
    with sync_playwright() as pw:
        b = pw.webkit.launch()
        try:
            run(b)
        finally:
            b.close()
