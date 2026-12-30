"""Start with no cards or imported data. Synthetic user decisions only, in a disposable home."""
import argparse
import json
import shlex
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
SOURCE = (
    "虚构验收案例。陶艺课报名时，前面的人退课后，店员会在群里同时通知所有候补者。"
    "有两个人赶到店里才知道只空出一个名额。我负责改通知规则，店员核对到店名单。"
    "我把群发改成按登记顺序逐人通知。排第一的人明确放弃后，店员才联系下一位。"
    "还没有统计调整后到店的人数。"
)
TITLE = "陶艺课候补通知"
LINE = "排第一的人明确放弃后，店员才联系下一位。"
AREA = "card/pottery/root/decision/notify"
DECISION = "测试用户同意只收录候补通知的做法，效果留空。"
DRAFT = dict(
    kind="project",
    author="fixture-writer",
    scope="方案取舍",
    blocks=["root/decision"],
    sources=[SOURCE],
    record=dict(
        card_id="pottery",
        company="陶艺工坊",
        group="课程服务",
        role_points=[dict(label="分工", text="我负责改通知规则，店员核对到店名单。")],
        title=TITLE,
        sections=[dict(
            id="decision",
            label="方案取舍",
            overview="退课只空出一个名额，群发通知却让两位候补者都赶到了店里。",
            items=[dict(
                id="notify",
                title="按登记顺序逐人通知",
                cue=LINE,
                body="我把群发改成按登记顺序逐人通知。" + LINE,
            )],
        )],
    ),
)


def execute(argv, data=None, fail=False):
    r = subprocess.run(argv, input=json.dumps(data, ensure_ascii=False), text=True,
                       capture_output=True, timeout=40)
    assert bool(r.returncode) == fail, (argv[-1], r.stderr[:350], r.stdout[:220] if r.returncode else "")
    if not fail:
        return json.loads(r.stdout)


class Trial:
    def __init__(self, folder, agent, root=ROOT):
        self.root = root
        self.home = folder / "我的资料"
        self.skills = folder / "临时助手" / "skills"
        self.agent = agent

    def setup(self):
        receipt = execute([sys.executable, str(self.root / "notes.py"), "--home", str(self.home),
                           "install", "--agent", self.agent, "--skills-dir", str(self.skills)])
        self.cmd = shlex.split(receipt["command"])
        assert len(receipt["skills"]) == 2
        for s in receipt["skills"]:
            assert Path(s).parent == self.skills.resolve()
            assert receipt["command"] in (Path(s) / "SKILL.md").read_text(encoding="utf8")
        return receipt["url"]

    def call(self, *args, data=None, fail=False):
        return execute(self.cmd + list(args), data, fail)

    def prepare(self, record):
        t = self.call("propose", data=record)
        ref = {"ticket": t["ticket"]}
        self.call("confirm", data=dict(**ref, approval="演练确认本块方向"))
        self.call("check", data=ref)
        packets = {}
        for panel in ("facts", "reading"):
            packet = self.call("packet", data=dict(**ref, panel=panel))
            assert ("supplements" in packet) == (panel == "facts")
            assert packet["digest"] == t["digest"]
            packets[panel] = packet
        return t, packets

    def project(self):
        self.call("outline", data=dict(id="pottery", title=TITLE, blocks=["root/decision"],
                  approval="测试用户确认结构，先写通知规则。"))
        if self.agent == "claude":
            # Fresh agents may reasonably use an array of role descriptions.
            words = DRAFT["record"]["role_points"][0]["text"]
            record = dict(DRAFT["record"], role_points=[words])
            return self.prepare(dict(DRAFT, record=record))
        return self.prepare(DRAFT)

    def discussion(self, turn, start=1, stop=5):
        meta = dict(id="trial" + str(turn), company="匿名课程平台", role="产品经理",
                    round="一面" if turn == 1 else "复试", title="课程产品经理 · " + ("一面" if turn == 1 else "复试"))
        for n, conclusion in enumerate([
            "课程平台希望让学员了解余位，减少白跑。",
            "考察服务流程设计和岗位分工。",
            "主讲陶艺课候补通知。没有调整后的到店数字。",
            "先问为什么改掉群发。" if turn == 1 else "如果第一位不回复，能否通知第二位？",
            "先讲一个空位与两个人到店的冲突。" if turn == 1 else "区分已经做过的规则和未确认的例外。",
        ], 1):
            if start <= n <= stop:
                self.call("ledger", data=dict(**meta, step=n, conclusion=conclusion, confirmed=f"演练用户确认第{n}步"))

    def scene(self, turn):
        sid = "trial" + str(turn)
        name = "一面" if turn == 1 else "复试"
        question = "为什么取消群发通知？" if turn == 1 else "什么条件下才能通知下一位？"
        qid = "why" if turn == 1 else "who"
        record = dict(
            id="case-" + sid, kind="topic", title="课程产品经理 · " + name,
            prep_plan=dict(id=sid, name="匿名课程平台", role="产品经理", round=name),
            items=[dict(
                id="in-" + sid, title=TITLE, review_card="pottery",
                children=[dict(id=qid, title=question, review_tab="root",
                               review_section="decision", review_source_only=True,
                               references=[dict(source=AREA, part="full")])],
            )],
        )
        if turn == 2:
            record["prep_plan"]["discussion"] = {"in-trial2/root": dict(
                status="待讨论", question=qid, label="一直不回复时怎么办",
                reason="原规则只说到明确放弃，还不知道未回复时是否另有约定。",
            )}
        return dict(kind="group", record=record, scope=name + "复习范围", ledger=sid, module="本轮",
                    sources=[SOURCE, "模拟面试确认按原项目复习。" + question + " 复试时再讨论未回复的情况。"])

    def mock_review(self, t, approval):
        # Exercise the state transitions only. Human judgments cannot be tested by a fixture.
        receipt = dict(ticket=t["ticket"], digest=t["digest"], approval=approval)
        for panel in ("facts", "reading"):
            self.call("publish", data=receipt, fail=True)
            self.call("review", data=dict(**receipt, panel=panel, reviewer="fixture-" + panel,
                      verdict="pass", notes="模拟审批，仅供测试状态变化"))
        return receipt

    def stop(self):
        if (self.home / "running.json").exists():
            self.call("stop")


def run(browser, root, screens, interview_first):
    from playwright.sync_api import expect
    with TemporaryDirectory() as folder:
        trial = Trial(Path(folder), "claude" if interview_first else "codex", root)
        p = browser.new_page(viewport={"width": 1320, "height": 785})
        p.set_default_timeout(4000)
        errors = []
        p.on("pageerror", lambda e: errors.append(e.message))

        def open_link(url, text, shot=""):
            p.goto("about:blank")
            p.goto(url)
            expect(p.locator("#app")).to_contain_text(text)
            assert not errors and "#key=" not in p.url, errors
            if screens and shot and not interview_first:
                screens.mkdir(exist_ok=True, parents=True)
                p.wait_for_timeout(400)
                p.screenshot(path=screens / (shot + ".png"))

        try:
            open_link(trial.setup(), "从一段经历开始", "empty")
            call = trial.call
            assert not any(call("list").values())
            if interview_first:
                trial.discussion(1, stop=1)
                assert not call("list")["sessions"] and not call("list")["cards"]
                trial.stop()
                open_link(call("start")["url"], "继续整理")
                assert len(call("ledger-show", "trial1")["steps"]) == 1
            t, packets = trial.project()
            assert SOURCE not in json.dumps(packets["reading"], ensure_ascii=False)
            open_link(call("start", "--preview", t["ticket"])["url"], LINE, "preview")
            assert not call("list")["cards"]
            receipt = trial.mock_review(t, DECISION)
            call("publish", data=receipt)
            call("publish", data=receipt, fail=True)
            open_link(call("start", "--project", "pottery", "--ref", "notify")["url"], LINE, "project")
            assert not call("list")["sessions"]
            original = call("get", "pottery")
            assert original["role_points"][0]["text"] == DRAFT["record"]["role_points"][0]["text"]
            for turn, q in [(1, "why"), (2, "who")]:
                sid = "trial" + str(turn)
                trial.discussion(turn, start=2 if interview_first and turn == 1 else 1)
                record = trial.scene(turn)
                t, packets = trial.prepare(record)
                for name, packet in packets.items():
                    link = packet["candidate"]["items"][0]["children"][0]["references"][0]
                    assert LINE in link["displayed_answer"]["body_html"]
                    assert ("source" in link) == (name == "facts")
                    if name == "reading":
                        assert AREA not in json.dumps(packet)
                        assert SOURCE not in json.dumps(packet, ensure_ascii=False)
                receipt = trial.mock_review(t, "测试用户只收录本次面试")
                open_link(call("start", "--preview", t["ticket"])["url"], "匿名课程平台")
                assert len(call("list")["sessions"]) == turn - 1
                call("publish", data=receipt)
                assert call("ledger-show", sid)["modules"]["本轮"]["status"] == "已落台"
                assert not call("ledger-show", sid)["practice"]
                open_link(call("start", "--session", sid, "--ask", "pottery/" + q)["url"],
                          LINE, "first" if turn == 1 else "second")
                assert ("一直不回复" in p.locator("#app").inner_text()) == (turn == 2)
                assert call("get", "pottery") == original
                assert "displayed_answer" not in json.dumps(call("get", "case-" + sid))
            trial.stop()
            open_link(call("start", "--session", "trial1", "--ask", "pottery/why")["url"], LINE)
            assert "一直不回复" not in p.locator("body").inner_text()
            assert len(call("list")["cards"]) == 1 and len(call("list")["sessions"]) == 2
            print("PASS", trial.agent, "JD first" if interview_first else "project first",
                  "one project, two separate interviews and restart")
        finally:
            trial.stop()
            p.close()


if __name__ == "__main__":
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser()
    parser.add_argument("--screens", type=Path)
    parser.add_argument("--root", type=Path, default=ROOT, help="Source or unzipped distribution")
    args = parser.parse_args()
    with sync_playwright() as w:
        browser = w.webkit.launch()
        try:
            for job_first in (False, True):
                run(browser, args.root.resolve(), args.screens, job_first)
        finally:
            browser.close()
