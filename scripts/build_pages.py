"""Publish the actual workbench with sample data and optional bilingual reading exercises."""

import argparse
import json
import re
import shutil
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "showcase"
REPO = "https://github.com/Nevery-qiao/interview-workbench"
SITE = "https://nevery-qiao.github.io/interview-workbench/"
SLUGS = ("growth", "systems", "operations", "campus")
ICONS = {
    "arrow": "M3 12h17m-6-6 6 6-6 6",
    "link": "M10 13a5 5 0 0 0 7 .2l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7-.2l-3 3a5 5 0 0 0 7 7l2-2",
    "copyicon": "M9 9h12v12H9zM15 5V3H3v12h2",
    "down": "m6 9 6 6 6-6",
}


def icon(key):
    return f'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75"><path d="{ICONS[key]}"/></svg>'


def path(lang, slug, step=""):
    prefix = "en/" if lang == "en" else ""
    if step:
        return prefix + slug + "/" + step + "/"
    if lang == "zh":
        return "practice/" + slug + "/"
    return prefix + ("" if slug == "growth" else slug + "/")


def cardname(case, lang, index):
    suffix = case["pages"][index]
    variant = "-" + suffix if suffix else ""
    return f"{case['slug']}{variant}-{lang}.png"


def copy(lang):
    if lang == "zh":
        return dict(
            lang="zh-CN",
            brand="面试手记",
            skip="跳到练习",
            nav="站点导航",
            tour="查看全部练习",
            print="项目追问自测单",
            language="English",
            otherlang="en",
            kicker="项目追问练习",
            pitch="和 AI 助手一起复盘做过的项目，把关键决定和依据留在自己的经历库。下次面试，换个问法也能接着讲。",
            local="这是一道示例题，个人面试准备在你的 AI 助手里进行。",
            quote="项目背景",
            position="选择追问",
            share="复制题目链接",
            to="怎样让助手帮我练自己的项目？",
            copy="复制开场白",
            prompt="我想用自己的经历练习面试。请针对我刚才讲的项目问我这道题。\n{ask}\n"
            "先听我回答，再追问最缺证据的地方，每次只问一题。\n"
            "已安装面试手记就沿用我的资料。若需安装，项目地址是 "
            + REPO
            + "\n先读 AGENTS.md 和 docs/install.md。保留原有资料和技能，验证两份技能和本机链接。等我同意收录并通过审阅再写进工作台。",
            launch="回到你常用的 AI 助手，讲一段做过的事，再把下面这段发给它。想用工作台保存进度，需要助手能在本机运行命令，并装有 Python 3.9 或更高版本。",
            guide="安装与备份",
            note="练习使用虚构项目，页面不收集你的回答。",
            sheet="project-review.pdf",
            show="看回答思路",
            hide="收起回答",
            tip="先自己答一遍，再对照当时的决定和依据。",
            q="第 {} 问",
            next="下一问",
            again="再练一遍",
            proof="在工作台核对原文",
            label="面试手记 · 项目面试练习",
        )
    return dict(
        lang="en",
        brand="Interview Notes",
        skip="Skip to practice",
        nav="Navigation",
        tour="Browse all questions",
        print="Project interview worksheet",
        language="中文",
        otherlang="zh-CN",
        kicker="Interview practice",
        pitch="Use your AI assistant to turn real projects into a personal story bank. Practice explaining your decisions and the evidence behind them.",
        local="Fictional examples. No login or résumé upload.",
        quote="Project context",
        position="Choose a question",
        share="Copy question link",
        to="How do I practice with my own project?",
        copy="Copy prompt",
        prompt="Ask me this about the project I just described.\n{ask}\n"
        "Wait for my answer. Ask one follow-up at a time, starting with the claim that most needs evidence. Reply in English.\n"
        "Reuse my existing Interview Notes workspace. If installation is needed, use "
        + REPO
        + ".\nRead AGENTS.md and docs/install.md. Preserve my files and skills. Verify both skills and the local link. Save only after I approve and independent reviewers agree.",
        launch="Tell your assistant about a project, then send the prompt below. Saving progress requires a local assistant with shell and file access and Python 3.9+. The reader and skills are in Chinese.",
        guide="English guide",
        note="This fictional exercise does not collect your answers.",
        sheet="project-review-en.pdf",
        show="See reasoning",
        hide="Hide answer",
        tip="Try your answer out loud, then check the reasoning.",
        q="Q{}",
        next="Next",
        again="Restart",
        proof="Source in Chinese",
        label="Interview Notes · Project interview practice",
    )


def render(data, case, lang, index):
    d = copy(lang)
    other = "zh" if lang == "en" else "en"
    slug = case["slug"]
    step = case["pages"][index]
    here = path(lang, slug, step)
    root = "../" * here.count("/") or "./"
    item = case[lang]
    question = item["rounds"][index]
    canonical = SITE + here
    d.update(
        navguide="使用指南" if lang == "zh" else "Guide",
        nextcue="换成你的项目" if lang == "zh" else "For your own project",
        guideurl=root+"#start" if lang == "zh" else REPO + "/blob/main/README.en.md",
        name=escape(item["name"]),
        prompt=escape(d["prompt"].format(ask=question[4])),
        allquestions=REPO + "/blob/main/docs/practice.md",
        closetext="关闭" if lang == "zh" else "Close",
        root=root,
        home=root,
        other=root + path(other, slug, step),
        repo=REPO,
        canonical=canonical,
        card=SITE + "cards/" + cardname(case, lang, index),
        alt=escape(item["rounds"][index][1]),
        install=REPO + "/blob/main/" + ("README.en.md" if lang == "en" else "docs/install.md"),
        title=escape(item["rounds"][index][1] + " · " + d["label"]),
        description=escape(item["claim"].replace("**", "") + " " + d["pitch"]),
        claim=re.sub(r"\*\*([^*]+)\*\*", r"<mark>\1</mark>", escape(item["claim"])),
        dots="".join(
            '<a href="'
            + root
            + path(lang, slug, part)
            + '#practice" aria-label="'
            + d["q"].format(i + 1)
            + " · "
            + escape(item["rounds"][i][0])
            + '"'
            + (' aria-current="step"' if i == index else "")
            + "><span>"
            + str(i + 1)
            + "</span><span>"
            + escape(item["rounds"][i][0])
            + "</span></a>"
            for i, part in enumerate(case["pages"])
        ),
        alternates="\n".join(
            f'<link rel="alternate" hreflang="{l}" href="{SITE + path(loc, slug, step)}">'
            for l, loc in [("zh-CN", "zh"), ("en", "en"), ("x-default", "zh")]
        ),
        **{key: icon(key) for key in ICONS},
    )
    sections = []
    for n, ((tag, q, point, answer, ask), href) in enumerate(zip(item["rounds"], case["links"]), 1):
        if n != index + 1:
            continue
        following = root + path(lang, slug, case["pages"][n % 3]) + "#practice"
        next_tag = escape(item["rounds"][n % 3][0])
        sections.append(f'''<section class="turn" id="q{n}">
          <div class="question-tag"><b>{d["q"].format(n)}</b>{escape(tag)}</div>
          <h2 tabindex="-1">{escape(q)}</h2>
          <p class="try">{d["tip"]}</p>
          <div class="actions">
            <details><summary><span class="open-label">{d["show"]}</span><span class="close-label">{d["hide"]}</span>{icon("down")}</summary>
            <div class="answer"><h3>{escape(point)}</h3><p>{escape(answer)}</p>
              <p class="you"><strong>{d["nextcue"]}</strong>{escape(ask)}</p>
              <a class="textlink" href="{root}demo/#{escape(href)}">{d["proof"]} {icon("arrow")}</a></div></details>
            <a href="{following}" class="next" title="{escape(item["rounds"][n % 3][1])}">{d["next"] if n < 3 else d["again"]}<small>· {next_tag}</small> {icon("arrow")}</a>
          </div>
        </section>''')
    d["questions"] = "\n".join(sections)
    template = (WEB / "page.html").read_text(encoding="utf8")
    return re.sub(r"\{\{([a-zA-Z]+)\}\}", lambda match: d[match[1]], template)


def unavailable():
    # GitHub Pages serves this document at the original, possibly nested URL.
    from urllib.parse import urlsplit

    root = urlsplit(SITE).path
    return f'''<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex">
<title>找不到这个页面 · 面试手记</title>
<link rel="icon" href="{root}mark.svg"><link rel="stylesheet" href="{root}style.css">
</head><body>
<header class="mast"><a class="brand" href="{root}"><img width="29" height="29" alt="" src="{root}mark.svg">面试手记</a>
<a href="{REPO}">GitHub</a></header>
<main class="not-found">
  <span class="label">404</span>
  <h1>找不到这个页面</h1>
  <p>可能是旧链接，也可能是地址没复制完整。</p>
  <div class="not-found-links">
    <a href="{root}#start">打开使用指南 {icon("arrow")}</a>
    <a href="{root}#prep">查看示例面试 {icon("arrow")}</a>
    <a href="{REPO}/blob/main/docs/practice.md">查找练习题 {icon("arrow")}</a>
  </div>
  <p>想回到自己的资料库？请对安装过面试手记的助手说“打开我的工作台”，用它发来的本机链接进入。</p>
</main>
<footer lang="en"><span>Page not found</span>
  <a href="{REPO}/blob/main/README.en.md">Interview Notes in English {icon("arrow")}</a>
</footer></body></html>'''


def generate(dest):
    dest = dest.resolve()
    if dest == ROOT or (dest.exists() and any(dest.iterdir())):
        raise SystemExit("Choose an empty output directory outside your source files.")
    data = json.loads((WEB / "rounds.json").read_text(encoding="utf8"))
    assert tuple(row["slug"] for row in data) == SLUGS
    dest.mkdir(exist_ok=True, parents=True)

    def put(rel, value):
        target = dest / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(value.encode("utf8"))

    def cp(source, rel):
        out = dest / rel
        out.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / source, out)

    # Keep the offline app's noindex policy and local mode untouched.
    meta = f'''<meta name="robots" content="index,follow">
<link rel="canonical" href="{SITE}">
<meta name="description" content="两份 AI 助手技能和一个本机工作台。平时整理项目经历，收到岗位描述后选项目、准备追问，在工作台复习。">
<meta property="og:title" content="面试手记 · 用自己的项目经历准备面试">
<meta property="og:type" content="website">
<meta property="og:url" content="{SITE}">
<meta property="og:description" content="和 AI 助手聊过的项目，怎样用在下一场面试？打开工作台，查看一段经历和它在两轮面试里的追问。">
<meta property="og:image" content="{SITE}cards/repo-zh.png">
<meta property="og:image:alt" content="面试手记 · 两份技能和本机工作台">
<meta name="twitter:card" content="summary_large_image">'''
    app = (ROOT / "index.html").read_text(encoding="utf8")
    put("index.html", app.replace('<meta name="robots" content="noindex, nofollow, noarchive">', meta))
    cp("docs/media/repo-zh.png", "cards/repo-zh.png")
    # Preserve bookmarks to the former tabs by opening the same project in the real reader.
    for case in data[1:]:
        route = escape(case["links"][0])
        name = escape(case["zh"]["name"])
        url = "../#" + route
        put(case["slug"] + "/index.html",
            f'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="referrer" content="no-referrer">'
            f'<meta http-equiv="refresh" content="0;url={url}"><title>{name} · 面试手记</title>'
            f'<a href="{url}">在工作台打开「{name}」</a></html>')
    entries = [f"<url><loc>{SITE}</loc></url>"]
    for case in data:
        for lang in ["zh", "en"]:
            for index in range(3):
                assert len(case[lang]["rounds"]) == len(case["links"]) == 3
                here = path(lang, case["slug"], case["pages"][index])
                put(here + "index.html", render(data, case, lang, index))
                entries.append(f"<url><loc>{SITE + here}</loc></url>")
                name = cardname(case, lang, index)
                cp("docs/media/" + name, "cards/" + name)
    for name in ("mark.svg", "style.css", "practice.js"):
        cp("showcase/" + name, name)
    for name in ("project-review.pdf", "project-review-en.pdf", "project.md"):
        cp("docs/" + name, name)
    cp("index.html", "demo/index.html")
    put(".nojekyll", "")
    put("robots.txt", f"User-agent: *\nAllow: /\nSitemap: {SITE}sitemap.xml\n")
    put(
        "sitemap.xml",
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(entries)
        + "\n</urlset>\n",
    )
    put("404.html", unavailable())
    print("Generated", len(entries) - 1, "optional exercises and the sample workbench.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    generate(parser.parse_args().output)
