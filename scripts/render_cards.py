"""Render original, shareable question cards from the public practice data (optional dev tools)."""

import json
import re
import struct
from html import escape
from pathlib import Path
from tempfile import TemporaryDirectory

import qrcode
from build_pages import ROOT, SITE, WEB, cardname, path
from playwright.sync_api import sync_playwright


def qr_svg(target):
    code = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=1, border=3)
    code.add_data(target)
    code.make(fit=True)
    matrix = code.get_matrix()
    n = len(matrix)
    grid = "".join(
        f"M{x} {y}h1v1h-1Z" for y, row in enumerate(matrix) for x, cell in enumerate(row) if cell
    )
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" shape-rendering="crispEdges"><path fill="#10384a" d="{grid}"/></svg>'


def strip_metadata(binary):
    i = 8
    result = binary[:i]
    while i < len(binary):
        end = i + 12 + struct.unpack(">I", binary[i : i + 4])[0]
        kind = binary[i + 4 : i + 8]
        if kind not in (b"eXIf", b"tEXt", b"iTXt", b"zTXt"):
            result += binary[i:end]
        i = end
    return result


def render(p, folder, case, lang, cover=False, index=0):
    data = case[lang]
    zh = lang == "zh"
    url = SITE + path(lang, case["slug"], case["pages"][index])
    if cover:
        url = "https://github.com/Nevery-qiao/interview-workbench"
    content = dict(
        lang=lang,
        brand="面试手记" if zh else "Interview Notes",
        sample="简历里的一句话" if zh else "A résumé bullet",
        follow=(f"面试官追问  /  0{index + 1}" if zh else f"Follow-up  /  0{index + 1}"),
        topic=("Interview Notes" if cover else data["tab"] + "  /  项目面试练习")
        if zh
        else ("Open source" if cover else data["tab"] + " practice"),
        headline=("和 AI 助手聊项目<br>用工作台<em>准备面试</em>" if cover else "简历上的一句话，<br>能答好<em>几轮追问</em>？")
        if zh
        else ("Two AI skills.<br><em>One workbench.</em>" if cover else "One résumé bullet.<br><em>Three follow-ups.</em>"),
        lead=(
            "项目整理和面试备战两份技能，<br>让你在不同面试中复用自己的经历。"
            if cover
            else "先讲讲你的判断，再看回答思路。<br>无需登录，不用上传简历。"
        )
        if zh
        else "Practice the decisions, trade-offs<br>and evidence behind a real project.",
        claim=re.sub(r"\*\*([^*]+)\*\*", r"<mark>\1</mark>", escape(data["claim"])),
        question=escape(data["rounds"][index][1]),
        call=("扫码打开开源项目" if cover else "扫码练三问")
        if zh
        else ("Explore on GitHub" if cover else "Scan to practice"),
        url=url.removeprefix("https://").rstrip("/"),
        qr=qr_svg(url),
    )
    if cover:
        if zh:
            content.update(sample="项目整理  /  工作总表",
                           claim="两店首借率从 <mark>32% 升至 41%</mark>。开学季活动和改版同时进行，我建议暂缓推广。",
                           follow="面试备战  /  同一个项目",
                           question="一面　为什么暂缓推广？<br>复试　新门店也适用吗？")
        else:
            content.update(sample="Project review  /  Notes",
                           claim="First loans rose from <mark>32% to 41%</mark>. A promotion ran at the same time as the redesign.",
                           follow="Interview prep  /  Two rounds",
                           question="Why wait to roll it out?<br>Would it work elsewhere?")
    tmp = folder / "card.html"
    tmp.write_text(
        re.sub(
            r"\{\{(\w+)\}\}",
            lambda m: content[m[1]],
            (WEB / "poster.html").read_text(encoding="utf8"),
        ),
        encoding="utf8",
    )
    p.goto(tmp.as_uri())
    p.locator("img").wait_for()
    p.evaluate("document.fonts.ready")
    assert p.locator(".card").bounding_box()["height"] < 485
    name = f"repo-{lang}.png" if cover else cardname(case, lang, index)
    dest = ROOT / "docs/media" / name
    dest.parent.mkdir(exist_ok=True)
    dest.write_bytes(strip_metadata(p.screenshot()))
    print(name, dest.stat().st_size)
    assert dest.stat().st_size < 1000000


if __name__ == "__main__":
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        folder = Path(tmp)
        (folder / "mark.svg").write_bytes((WEB / "mark.svg").read_bytes())
        browser = pw.webkit.launch(headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 640})
        cases = json.loads((WEB / "rounds.json").read_text(encoding="utf8"))
        for lng in ("zh", "en"):
            render(page, folder, cases[0], lng, True)
            for case in cases:
                for index in range(3):
                    render(page, folder, case, lng, index=index)
        browser.close()
