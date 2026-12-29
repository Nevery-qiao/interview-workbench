"""Generate a public, static practice site from an explicit set of fictional inputs."""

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
    "external": "M6 18 18 6M7 6h11v11",
    "arrow": "M3 12h17m-6-6 6 6-6 6",
    "shield": "M12 3 4 6v6c0 4 3 7 8 10 5-3 8-6 8-10V6l-8-3Zm-4 9 3 3 5-6",
    "link": "M10 13a5 5 0 0 0 7 .2l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7-.2l-3 3a5 5 0 0 0 7 7l2-2",
    "copyicon": "M9 9h12v12H9zM15 5V3H3v12h2",
    "paper": "M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4",
    "edit": "m4 15-1 6 6-1L21 8l-5-5L4 15Zm9-9 5 5",
    "download": "M5 17v4h14v-4M12 3v13m-5-5 5 5 5-5",
    "down": "m6 9 6 6 6-6",
}


def icon(key):
    return f'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75"><path d="{ICONS[key]}"/></svg>'


def path(lang, slug, step=""):
    prefix = "en/" if lang == "en" else ""
    if step:
        return prefix + slug + "/" + step + "/"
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
            choose="选择一段经历",
            tour="打开示例工作台",
            print="项目追问自测单",
            language="EN",
            otherlang="en",
            kicker="翻开一段经历，试答三轮",
            headline="简历上的一句话，<br>能答好<em>几轮追问</em>？",
            pitch="和 AI 助手一起复盘做过的项目，把关键决定和依据留在自己的经历库。下次面试，换个问法也能接着讲。",
            get="用自己的经历开始",
            local="示例无需登录，不用上传简历",
            quote="虚构简历 · 一句话",
            position="选择追问",
            share="分享这道题",
            now="从一段经历开始",
            ready="换成你自己的项目",
            help="选一句写在简历里的话，试着讲清楚你负责哪一步、为什么那样做、拿什么判断结果。可以先拿一页纸练习，也可以直接发给助手。",
            worksheet="可编辑的复盘模板",
            to="发给本机 AI 助手",
            copy="复制开场白",
            prompt="请安装面试手记 "
            + REPO
            + "\n先读 AGENTS.md 和 docs/install.md，检查已有安装并保留我的资料。装好两份技能，验证后给我本机链接。\n然后和我聊一段经历，一次只问一题。等我确认收录范围、通过审阅后再写进工作台。",
            launch="需要能在本机读写文件和执行命令的助手，如 Codex 或 Claude Code，以及 Python 3.9 及以上版本。",
            guide="安装与备份",
            library="一份原文，多场面试",
            once="下次面试，不用从头再讲",
            flow="一面问为什么暂缓推广，复试问新门店能不能复用。项目原文保留一份，每场有自己的重点和追问。在「全部资料」里翻到方法小节，浏览器后退就能回到原题。",
            inside="看一面的追问和依据",
            imagealt="书屋项目中的追问、待讨论项和原文引用",
            note="示例均为虚构。练习页不收集答案，网站由 GitHub Pages 托管。",
            repoName="面试手记源码",
            feedback="反馈问题",
            sheet="project-review.pdf",
            show="看回答思路",
            hide="收起回答",
            tip="先试着说一句，再看示例。",
            q="第{}问",
            next="下一问",
            again="再练一遍",
            proof="查看工作台原文",
            label="面试手记 · 项目面试练习",
        )
    return dict(
        lang="en",
        brand="Interview Notes",
        skip="Skip to practice",
        nav="Navigation",
        choose="Choose a story",
        tour="Demo in Chinese",
        print="Project interview worksheet",
        language="中文",
        otherlang="zh-CN",
        kicker="One story, three follow-ups",
        headline="Can your résumé<br>stand up to<br><em>follow-up questions?</em>",
        pitch="Use your AI assistant to turn real projects into a personal story bank. Practice explaining your decisions and the evidence behind them.",
        get="Start with my project",
        local="Fictional examples. No login or résumé upload.",
        quote="Sample résumé",
        position="Choose a question",
        share="Share this question",
        now="Practice on your own",
        ready="Try your own project",
        help="Pick one bullet from your résumé. What did you own? Why did you make that decision? What evidence supports the result? Try the worksheet or ask your local assistant.",
        worksheet="Editable story template",
        to="Ask your local AI assistant",
        copy="Copy prompt",
        prompt="Install Interview Notes from "
        + REPO
        + ".\nRead AGENTS.md and docs/install.md first. Check for an existing install and preserve my files. Install both skills and verify the local link.\nThen ask about one project, one question at a time. Reply in English. Only save material after my approval and independent reviews.",
        launch="Requires a local assistant with shell and file access, such as Codex or Claude Code, plus Python 3.9+. The desktop reader and skills are currently in Chinese.",
        guide="English guide",
        library="One story, many interviews",
        once="Keep the evidence. Change the questions.",
        flow="A first round might probe why you paused a rollout. A second might ask about other locations. Both can point to one reviewed project, with separate priorities and follow-ups. The workbench demo is in Chinese.",
        inside="Open the case in Chinese",
        imagealt="The Chinese workbench showing a project, a follow-up and a source passage",
        note="Fictional examples. This exercise collects no answers. Hosted by GitHub Pages.",
        repoName="Source code",
        feedback="Report an issue",
        sheet="project-review-en.pdf",
        show="See reasoning",
        hide="Hide answer",
        tip="Say your answer out loud before you peek.",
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
    canonical = SITE + here
    d.update(
        navguide="使用指南" if lang == "zh" else "Guide",
        guideurl=REPO + "/blob/main/" + ("docs/guide.md" if lang == "zh" else "README.en.md"),
        name=escape(item["name"]),
        root=root,
        home=root + path(lang, "growth"),
        other=root + path(other, slug, step),
        repo=REPO,
        canonical=canonical,
        card=SITE + "cards/" + cardname(case, lang, index),
        alt=escape(item["rounds"][index][1]),
        install=REPO + "/blob/main/" + ("README.en.md" if lang == "en" else "docs/install.md"),
        title=escape(item["rounds"][index][1] + " · " + d["label"]),
        description=escape(item["claim"].replace("**", "") + " " + d["pitch"]),
        claim=re.sub(r"\*\*([^*]+)\*\*", r"<mark>\1</mark>", escape(item["claim"])),
        cases="".join(
            '<a href="'
            + root
            + path(lang, c["slug"])
            + '#practice"'
            + (' aria-current="page"' if c["slug"] == slug else "")
            + ">"
            + escape(c[lang]["tab"])
            + "</a>"
            for c in data
        ),
        dots="".join(
            '<a href="'
            + root
            + path(lang, slug, part)
            + '#practice" aria-label="'
            + d["q"].format(i + 1)
            + '"'
            + (' aria-current="step"' if i == index else "")
            + ">"
            + str(i + 1)
            + "</a>"
            for i, part in enumerate(case["pages"])
        ),
        alternates="\n".join(
            f'<link rel="alternate" hreflang="{l}" href="{SITE + path(loc, slug, step)}">'
            for l, loc in [("zh-CN", "zh"), ("en", "en"), ("x-default", "zh")]
        ),
        **{key: icon(key) for key in ICONS},
    )
    d["git"] = (
        '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .7a11.6 11.6 0 0 0-3.67 22.6c.58.1.8-.26.8-.57v-2.24c-3.25.71-3.94-1.37-3.94-1.37-.52-1.36-1.3-1.71-1.3-1.71-1.06-.73.08-.72.08-.72 1.18.08 1.79 1.21 1.79 1.21 1.04 1.78 2.73 1.27 3.4.97.1-.76.4-1.27.74-1.56-2.6-.3-5.33-1.3-5.33-5.81 0-1.28.45-2.33 1.2-3.15-.12-.29-.52-1.49.12-3.1 0 0 .98-.32 3.2 1.2a11 11 0 0 1 5.84 0c2.23-1.52 3.21-1.2 3.21-1.2.63 1.61.24 2.81.12 3.1.75.82 1.2 1.87 1.2 3.15 0 4.52-2.74 5.5-5.35 5.8.42.37.8 1.08.8 2.18v3.25c0 .31.21.68.81.56A11.6 11.6 0 0 0 12 .7Z"/></svg>'
    )
    sections = []
    for n, ((tag, q, point, answer, ask), href) in enumerate(zip(item["rounds"], case["links"]), 1):
        if n != index + 1:
            continue
        following = root + path(lang, slug, case["pages"][n % 3]) + "#practice"
        sections.append(f'''<section class="turn" id="q{n}">
          <div class="question-tag"><b>{d["q"].format(n)}</b>{escape(tag)}</div>
          <h2 tabindex="-1">{escape(q)}</h2>
          <p class="try">{d["tip"]}</p>
          <div class="actions">
            <details><summary><span class="open-label">{d["show"]}</span><span class="close-label">{d["hide"]}</span>{icon("down")}</summary>
            <div class="answer"><h3>{escape(point)}</h3><p>{escape(answer)}</p>
              <p class="you">{escape(ask)}</p>
              <a class="textlink" href="{root}demo/#{escape(href)}">{d["proof"]} {icon("arrow")}</a></div></details>
            <a href="{following}" class="next">{d["next"] if n < 3 else d["again"]} {icon("arrow")}</a>
          </div>
        </section>''')
    d["questions"] = "\n".join(sections)
    template = (WEB / "page.html").read_text(encoding="utf8")
    return re.sub(r"\{\{([a-zA-Z]+)\}\}", lambda match: d[match[1]], template)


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

    entries = []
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
    cp("docs/materials.png", "preview.png")
    cp("index.html", "demo/index.html")
    put(".nojekyll", "")
    put("robots.txt", f"User-agent: *\nAllow: /\nSitemap: {SITE}sitemap.xml\n")
    put(
        "sitemap.xml",
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(entries)
        + "\n</urlset>\n",
    )
    put(
        "404.html",
        f'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>面试手记</title><h1>面试手记</h1><p><a href="{SITE}">返回练习页 / Back to practice</a></p></html>',
    )
    print("Generated", len(entries), "practice pages and the standalone fictional demo.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    generate(parser.parse_args().output)
