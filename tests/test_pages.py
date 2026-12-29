"""Checks on the exact public payload. No browser or network required."""

import json
import re
import struct
import sys
import unittest
from html.parser import HTMLParser
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import build_pages as site


class Markup(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.elements = []
        self.feed(path.read_text(encoding="utf8"))
        self.close()

    def select(self, tag, **attrs):
        return [
            d
            for key, d in self.elements
            if key == tag and all(d.get(k) == v for k, v in attrs.items())
        ]

    def handle_starttag(self, tag, attrs):
        self.elements.append((tag, dict(attrs)))


class PracticePages(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = TemporaryDirectory()
        cls.addClassCleanup(cls.tmp.cleanup)
        cls.dist = Path(cls.tmp.name) / "site"
        site.generate(cls.dist)
        cls.pages = [p.text for p in ET.parse(cls.dist / "sitemap.xml").findall(".//{*}loc")]
        assert cls.pages.pop(0) == site.SITE
        cls.cases = json.loads((ROOT / "showcase/rounds.json").read_text(encoding="utf8"))

    def path(self, url):
        self.assertTrue(url.startswith(site.SITE), url)
        rel = urlsplit(url[len(site.SITE) :]).path
        if not rel or rel.endswith("/"):
            rel += "index.html"
        path = (self.dist / rel).resolve()
        self.assertIn(self.dist.resolve(), path.parents)
        self.assertTrue(path.is_file(), url)
        return path

    def test_home_is_the_workbench(self):
        root = self.path(site.SITE)
        demo = (ROOT / "index.html").read_text(encoding="utf8")
        html = root.read_text(encoding="utf8")
        self.assertEqual(html.split("<body>", 1)[1], demo.split("<body>", 1)[1])
        self.assertIn('rel="canonical" href="' + site.SITE + '"', html)
        self.assertNotIn("noindex", html)
        self.assertIn("noindex", demo)
        self.assertTrue(self.path(site.SITE + "cards/repo-zh.png").is_file())
        for case in self.cases[1:]:
            old = self.path(site.SITE + case["slug"] + "/").read_text(encoding="utf8")
            self.assertIn("../#" + case["links"][0], old)

    def test_shared_links_and_previews(self):
        self.assertEqual(24, len(set(self.pages)))
        images = set()
        for url in self.pages:
            page = Markup(self.path(url))
            self.assertEqual(page.select("link", rel="canonical")[0]["href"], url)
            self.assertEqual(page.select("meta", property="og:url")[0]["content"], url)
            self.assertEqual(len(page.select("section", **{"class": "turn"})), 1)
            self.assertEqual(len(page.select("a", **{"aria-current": "step"})), 1)
            self.assertFalse(page.select("input") or page.select("form") or page.select("iframe"))
            for link in (
                page.select("a") + page.select("img") + page.select("script") + page.select("link")
            ):
                v = link.get("href") or link["src"]
                if v.startswith(site.REPO):
                    continue
                self.path(urljoin(url, v))
            image = self.path(page.select("meta", property="og:image")[0]["content"])
            images.add(image)
            data = image.read_bytes()
            self.assertEqual(struct.unpack(">II", data[16:24]), (1280, 640))
            self.assertLess(len(data), 1000000)
        self.assertEqual(len(images), len(self.pages))

    def test_round_language_and_destination(self):
        for case in self.cases:
            for lang, other in [("zh", "en"), ("en", "zh")]:
                for i, step in enumerate(case["pages"]):
                    url = site.SITE + site.path(lang, case["slug"], step)
                    self.assertIn(url, self.pages)
                    page = Markup(self.path(url))
                    alt = page.select("a", id="language")[0]["href"]
                    self.assertEqual(
                        urljoin(url, alt), site.SITE + site.path(other, case["slug"], step)
                    )
                    q = case[lang]["rounds"][i][1]
                    self.assertEqual(page.select("meta", property="og:image:alt")[0]["content"], q)
                    nxt = site.path(lang, case["slug"], case["pages"][(i + 1) % 3])
                    link = page.select("a", **{"class": "next"})[0]["href"]
                    self.assertEqual(urljoin(url, link), site.SITE + nxt + "#practice")
                    self.assertTrue(
                        any(
                            a.get("href", "").endswith("demo/#" + case["links"][i])
                            for a in page.select("a")
                        )
                    )

    def test_static_release_only(self):
        allowed = {
            ".nojekyll",
            "sitemap.xml",
            "robots.txt",
            "404.html",
            "project.md",
            "practice.js",
            "style.css",
            "mark.svg",
            "index.html",
            "cards/repo-zh.png",
            "campus/index.html",
            "systems/index.html",
            "operations/index.html",
            "project-review.pdf",
            "project-review-en.pdf",
            "demo/index.html",
        }
        for case in self.cases:
            for lang in ["zh", "en"]:
                for idx, step in enumerate(case["pages"]):
                    allowed.add(site.path(lang, case["slug"], step) + "index.html")
                    allowed.add("cards/" + site.cardname(case, lang, idx))
        files = {p.relative_to(self.dist).as_posix() for p in self.dist.rglob("*") if p.is_file()}
        self.assertEqual(files, allowed)
        self.assertEqual(
            (self.dist / "demo/index.html").read_bytes(), (ROOT / "index.html").read_bytes()
        )
        for p in self.dist.rglob("*"):
            if p.suffix in (".html", ".js", ".css", ".md", ".xml"):
                self.assertIsNone(
                    re.search(
                        r"#key=[A-Za-z0-9_-]{18,}|/(?:Users|home|private)/",
                        p.read_text(encoding="utf8"),
                    )
                )
        with self.assertRaises(SystemExit):
            site.generate(self.dist)


if __name__ == "__main__":
    unittest.main()
