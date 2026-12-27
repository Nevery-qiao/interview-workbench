#!/usr/bin/env python3
"""Native Table A/B rules and stable-field validation for projects and FAQ groups."""
from __future__ import annotations

import hashlib
from html.parser import HTMLParser
import json
import math
from pathlib import Path
import re

SCRIPT_DIR = Path(__file__).resolve().parent
from .study_contract import StudyContractError, compile_study
DEFAULT_BANNED_PATH = SCRIPT_DIR / "banned_patterns.json"
CARD_ALIASES = {}


def compute_card_sha256(card: dict) -> str:
    canonical = json.dumps(card, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def check_rule_capacity_caps(
    guide_path: Path,
    corpus_path: Path,
    max_guide_lines: int = 60,
    max_slot_examples: int = 3,
) -> list[str]:
    issues: list[str] = []
    if guide_path.is_file():
        gtext = guide_path.read_text(encoding="utf-8")
        glines = gtext.splitlines()
        if len(glines) > max_guide_lines:
            issues.append(
                f"[规则封顶] {guide_path.name}: 当前 {len(glines)} 行 > {max_guide_lines} 行上限，必须原位精简合并（禁叠补丁）"
            )
        h2_titles = [ln.strip() for ln in glines if ln.startswith("## ")]
        for h2 in h2_titles:
            if not (h2.startswith("## 表 A｜") or h2.startswith("## 表 B｜")):
                issues.append(f"[规则封顶] {guide_path.name}: 禁止在表 A / 表 B 之外新增顶层章节 -> {h2}")
    if corpus_path.is_file():
        ctext = corpus_path.read_text(encoding="utf-8")
        cur_slot = ""
        cur_count = 0
        slot_counts: list[tuple[str, int]] = []
        for ln in ctext.splitlines():
            if ln.startswith("### 槽位 "):
                if cur_slot:
                    slot_counts.append((cur_slot, cur_count))
                cur_slot = ln.lstrip("#").strip()
                cur_count = 0
            elif cur_slot and ln.startswith("- "):
                cur_count += 1
        if cur_slot:
            slot_counts.append((cur_slot, cur_count))
        for sname, cnt in slot_counts:
            if cnt > max_slot_examples:
                issues.append(
                    f"[规则封顶] {corpus_path.name} ({sname}): 顶层标杆条数 {cnt} > {max_slot_examples} 条上限，进新强例必须原位顶替旧弱例"
                )
    return issues


CHINESE_CONCEPT_SLASH = re.compile(r"[\u4e00-\u9fff]\s*/\s*[\u4e00-\u9fff]")
ALLOWED_UNIT_SLASH_CTX = re.compile(
    r"(?:\d|[每单万千WwKk元条次人课页节])\s*/\s*(?:月|年|周|天|日|课|人|次|节|页|小时)"
)
FORBIDDEN_OUTER_BRACKETS = re.compile(r"[()（）\[\]【】]")
FORBIDDEN_SQUARE_BRACKETS = re.compile(r"[\[\]【】]")
# Block concept-splicing '+' / '＋', while allowing quantity suffix like '100+'
FORBIDDEN_OUTER_PLUS = re.compile(r"(?:(?<!\d)[+＋]|(?<=\d)＋|(?<=\d)\+(?=\d))")


def load_banned_rules(path: Path = DEFAULT_BANNED_PATH) -> dict:
    raw = json.loads(path.read_text(encoding="utf-8"))
    return {
        "telegraph": raw.get("outer_telegraph_and_jargon", []),
        "regex_patterns": [
            (re.compile(item["regex"]), item.get("label", item["regex"]), item.get("replace_hint", ""))
            for item in raw.get("outer_regex_patterns", [])
        ],
        "transcript_outer": raw.get("outer_transcript_transitions", []),
        "internal_code_rx": re.compile(raw.get("outer_internal_code_regex", r"$^"), re.IGNORECASE),
        "body_rhetorical": raw.get("body_rhetorical_patterns", []),
    }


def visual_len(text: str) -> int:
    """1 full-width char = 1.0, 1 half-width ASCII/space = 0.5, ceiling."""
    score = 0.0
    for ch in text or "":
        if ord(ch) < 128:
            score += 0.5
        else:
            score += 1.0
    return math.ceil(score)


class TagBalanceChecker(HTMLParser):
    VOID_TAGS = {"br", "hr", "img", "input", "meta", "link"}

    def __init__(self) -> None:
        super().__init__()
        self.stack: list[str] = []
        self.errors: list[str] = []

    def handle_starttag(self, tag: str, attrs) -> None:
        if tag not in self.VOID_TAGS:
            self.stack.append(tag)

    def handle_endtag(self, tag: str) -> None:
        if tag in self.VOID_TAGS:
            return
        if not self.stack or self.stack[-1] != tag:
            self.errors.append(f"mismatched </{tag}> (stack={self.stack})")
        else:
            self.stack.pop()

    def finalize(self) -> list[str]:
        if self.stack:
            self.errors.append(f"unclosed tags: {self.stack}")
        return self.errors


def strip_html(raw: str) -> str:
    return re.sub(r"<[^>]+>", "", raw or "").strip()


class ListStructureExtractor(HTMLParser):
    """Extract each <li>'s own direct visible text (excluding nested sublists) and max list depth."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.list_depth = 0
        self.max_depth = 0
        self.items: list[tuple[int, list[str]]] = []
        self.open_indices: list[int] = []

    def handle_starttag(self, tag: str, attrs) -> None:
        t = tag.lower()
        if t in ("ul", "ol"):
            self.list_depth += 1
            if self.list_depth > self.max_depth:
                self.max_depth = self.list_depth
        elif t == "li":
            idx = len(self.items)
            self.items.append((max(self.list_depth, 1), []))
            self.open_indices.append(idx)

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t in ("ul", "ol"):
            self.list_depth = max(0, self.list_depth - 1)
        elif t == "li" and self.open_indices:
            self.open_indices.pop()

    def handle_data(self, data: str) -> None:
        if self.open_indices:
            top_idx = self.open_indices[-1]
            self.items[top_idx][1].append(data)


def extract_list_items(html_str: str) -> tuple[list[tuple[int, str]], int]:
    if not html_str or "<li" not in html_str.lower():
        return [], 0
    ex = ListStructureExtractor()
    ex.feed(html_str)
    out = [(depth, "".join(chunks).strip()) for depth, chunks in ex.items]
    return out, ex.max_depth


def check_html_balance(issues: list[str], loc: str, html_str: str) -> None:
    if not html_str or "<" not in html_str:
        return
    parser = TagBalanceChecker()
    parser.feed(html_str)
    for err in parser.finalize():
        issues.append(f"[工程-安全] {loc}: invalid HTML ({err})")


def check_local_path_leak(issues: list[str], loc: str, text: str) -> None:
    if text and ("/" + "Users/" in text or "file://" in text):
        issues.append(f"[工程-安全] {loc}: local path leak")


def has_forbidden_chinese_slash(text: str) -> list[str]:
    allowed_spans = [m.span() for m in ALLOWED_UNIT_SLASH_CTX.finditer(text)]
    hits = []
    for m in CHINESE_CONCEPT_SLASH.finditer(text):
        slash_pos = text.find("/", m.start(), m.end())
        if not any(s <= slash_pos < e for s, e in allowed_spans):
            hits.append(m.group(0))
    return hits


def check_banned_terms(issues: list[str], loc: str, text: str, rules: dict, tag: str = "[底线-禁词]") -> None:
    for item in rules["telegraph"]:
        word = item["pattern"]
        if word in text:
            hint = f" (建议: {item['replace_hint']})" if item.get("replace_hint") else ""
            issues.append(f"{tag} {loc}: forbidden '{word}'{hint} -> {text}")
    for rx, label, hint in rules["regex_patterns"]:
        if rx.search(text):
            h = f" (建议: {hint})" if hint else ""
            issues.append(f"{tag} {loc}: forbidden '{label}'{h} -> {text}")


def _has_unbalanced_parens(text: str) -> bool:
    pairs = {"）": "（", ")": "("}
    openers = set(pairs.values())
    stack: list[str] = []
    for ch in text:
        if ch in openers:
            stack.append(ch)
        elif ch in pairs:
            if not stack or stack[-1] != pairs[ch]:
                return True
            stack.pop()
    return bool(stack)


def check_outer_text(issues: list[str], loc: str, text: str, rules: dict, allow_parens: bool = False) -> None:
    if not text:
        return
    check_local_path_leak(issues, loc, text)
    if "data-hint" in text or "[[" in text or "]]" in text:
        issues.append(f"[L2.5-问号] {loc}: 外层槽位严禁挂载 data-hint 或 [[...]] 问号标记 -> {text}")
    if allow_parens:
        if FORBIDDEN_SQUARE_BRACKETS.search(text):
            issues.append(f"[表B-外层] {loc}: 常驻说明禁方括号 【】/[]（列举请用中文圆括号（…）） -> {text}")
        if _has_unbalanced_parens(text):
            issues.append(f"[表B-外层] {loc}: 圆括号未闭合或不匹配 -> {text}")
    else:
        if FORBIDDEN_OUTER_BRACKETS.search(text):
            issues.append(f"[表B-外层] {loc}: 标题与折叠提词禁括号 -> {text}")
    if FORBIDDEN_OUTER_PLUS.search(text):
        issues.append(f"[表B-外层] {loc}: contains '+' -> {text}")
    bad_slashes = has_forbidden_chinese_slash(text)
    if bad_slashes:
        issues.append(f"[表B-外层] {loc}: Chinese concept slash {bad_slashes} -> {text}")
    check_banned_terms(issues, loc, text, rules)
    for item in rules["transcript_outer"]:
        phrase = item["pattern"]
        if phrase in text:
            issues.append(f"[表B-外层] {loc}: transcript transition '{phrase}' -> {text}")
    m = rules["internal_code_rx"].search(text)
    if m:
        issues.append(f"[表B-外层] {loc}: internal code/version '{m.group(0)}' in outer layer -> {text}")


def check_cue(issues: list[str], loc: str, cue: str, rules: dict, is_locked: bool = False) -> None:
    if is_locked:
        check_local_path_leak(issues, loc, cue)
        if "data-hint" in (cue or "") or "[[" in (cue or "") or "]]" in (cue or ""):
            issues.append(f"[L2.5-问号] {loc}: 外层槽位严禁挂载 data-hint 或 [[...]] 问号标记 -> {cue}")
        return
    vlen = visual_len(cue)
    if vlen < 10 or vlen > 70:
        issues.append(f"[槽7-cue] {loc}: visual_len {vlen} outside [10, 70] -> {cue}")
    pauses = len(re.findall(r"，|(?<!\d),(?!\d)|；|;", cue))
    if pauses > 2:
        issues.append(f"[槽7-cue] {loc}: {pauses} main pauses (，/； > 2) -> {cue}")
    if "。" in cue[:-1]:
        issues.append(f"[槽7-cue] {loc}: internal period '。' splits cue into two sentences -> {cue}")
    check_outer_text(issues, loc, cue, rules)


def check_body_html(
    issues: list[str], loc: str, body_html: str, rules: dict, is_open: bool = False, is_locked: bool = False
) -> None:
    if not body_html:
        issues.append(f"[槽8-body] {loc}: empty body_html")
        return
    check_local_path_leak(issues, loc, body_html)
    check_html_balance(issues, loc, body_html)
    if is_locked:
        return
    for item in rules["body_rhetorical"]:
        if item["pattern"] in body_html:
            issues.append(f"[槽8-body] {loc}: rhetorical Q&A '{item['pattern']}' in body_html")
    plain_text = strip_html(body_html)
    check_banned_terms(issues, loc, plain_text, rules)
    if is_open:
        if FORBIDDEN_OUTER_BRACKETS.search(plain_text):
            issues.append(f"[槽8-open] {loc}: open body must not contain bracketed lists -> {plain_text}")
    if "<table" in body_html:
        rows = len(re.findall(r"<tr\b", body_html))
        if rows >= 4:
            issues.append(f"[表A-结构] {loc}: multi-topic bundled table ({rows} rows) in body_html")
    plain_total = visual_len(plain_text)
    if is_open:
        if plain_total > 180:
            issues.append(f"[槽8-open] {loc}: open body visual_len {plain_total} > 180")
    else:
        if plain_total > 320:
            issues.append(f"[槽8-body] {loc}: body_html visual_len {plain_total} > 320")
    p_limit = 180 if is_open else 140
    for idx, p in enumerate(re.findall(r"<p\b[^>]*>(.*?)</p>", body_html, flags=re.S), 1):
        plen = visual_len(strip_html(p))
        if plen > p_limit:
            issues.append(f"[槽8-body] {loc}: <p> #{idx} visual_len {plen} > {p_limit}")
    li_items, max_list_depth = extract_list_items(body_html)
    if max_list_depth > 3:
        issues.append(f"[表A-结构] {loc}: 列表嵌套层级 {max_list_depth} > 3（最多支持三级列表）")
    for idx, (depth, li_txt) in enumerate(li_items, 1):
        llen = visual_len(li_txt)
        if llen > 75:
            issues.append(f"[槽8-body] {loc}: <li> #{idx} (L{depth}) visual_len {llen} > 75")


def check_lead(issues: list[str], loc: str, lead: str, rules: dict, is_locked: bool = False) -> None:
    if not lead:
        return
    check_local_path_leak(issues, loc, lead)
    if "data-hint" in lead or "[[" in lead or "]]" in lead:
        issues.append(f"[L2.5-问号] {loc}: 总背景导语 lead 不挂问号标记 -> {lead}")
    check_html_balance(issues, loc, lead)
    if is_locked:
        return
    paras = [p.strip() for p in re.split(r"\n\s*\n", lead.strip()) if p.strip()]
    if len(paras) > 2:
        issues.append(f"[槽4-lead] {loc}: {len(paras)} paragraphs > 2")
    plain = strip_html(lead)
    if visual_len(plain) > 170:
        issues.append(f"[槽4-lead] {loc}: lead visual_len {visual_len(plain)} > 170")
    check_banned_terms(issues, loc, plain, rules)
    for item in rules["transcript_outer"]:
        if item["pattern"] in plain:
            issues.append(f"[槽4-lead] {loc}: transcript transition '{item['pattern']}' -> {plain}")


def check_overview(
    issues: list[str], loc: str, ov: str, is_home_top: bool, rules: dict, is_locked: bool = False
) -> None:
    ov = (ov or "").strip()
    if not ov:
        return
    if is_locked:
        check_local_path_leak(issues, loc, ov)
        if "data-hint" in ov or "[[" in ov or "]]" in ov:
            issues.append(f"[L2.5-问号] {loc}: 外层槽位严禁挂载 data-hint 或 [[...]] 问号标记 -> {ov}")
        return
    if "\n" in ov:
        issues.append(f"[槽5-overview] {loc}: multi-paragraph overview")
    if "？" in ov or "?" in ov:
        issues.append(f"[槽5-overview] {loc}: rhetorical question in overview -> {ov}")
    max_ov = 75 if is_home_top else 65
    vlen = visual_len(ov)
    if vlen > max_ov:
        issues.append(f"[槽5-overview] {loc}: visual_len {vlen} > {max_ov} -> {ov}")
    check_outer_text(issues, loc, ov, rules, allow_parens=True)


DATA_HINT_ATTR_RX = re.compile(r"""data-hint\s*=\s*(?:"([^"]*)"|'([^']*)')""")


def _is_user_locked(locks: dict | None, lock_key: str, actual: object) -> bool:
    """Return True iff lock_key exists in user_locks.json and matches actual verbatim."""
    if not locks or not lock_key or lock_key not in locks:
        return False
    meta = locks[lock_key]
    return isinstance(meta, dict) and meta.get("locked_value") == actual


def check_item_hints(
    issues: list[str],
    base_loc: str,
    body_html: str,
    raw_hints: object,
    rules: dict,
    lock_prefix: str = "",
    locks: dict | None = None,
    max_hints: int = 5,
    max_hint_title_vlen: int = 24,
    max_hint_body_vlen: int = 260,
    skip_banned_terms: bool = False,
) -> None:
    if "[[" in (body_html or "") or "]]" in (body_html or ""):
        issues.append(f"[L2.5-问号] {base_loc}.body_html: 存在未转换的 [[...]] 轻标记，落库须转为 <span data-hint=\"...\">")

    referenced_keys: list[str] = []
    for m in DATA_HINT_ATTR_RX.finditer(body_html or ""):
        hk = (m.group(1) if m.group(1) is not None else m.group(2) or "").strip()
        if not hk:
            issues.append(f"[L2.5-问号] {base_loc}.body_html: data-hint 属性值不能为空")
        else:
            referenced_keys.append(hk)

    if raw_hints is None:
        if referenced_keys:
            issues.append(f"[L2.5-问号] {base_loc}: 正文挂载了 data-hint {sorted(set(referenced_keys))}，但缺少 hints 字典（空问号）")
        return

    if not isinstance(raw_hints, dict):
        issues.append(f"[L2.5-问号] {base_loc}.hints: 必须为字典对象")
        return

    ref_set = set(referenced_keys)
    def_set = set(raw_hints.keys())
    for missing_hk in sorted(ref_set - def_set):
        issues.append(f"[L2.5-问号] {base_loc}: 正文 data-hint={missing_hk!r} 在 hints 中无对应定义（空问号）")
    for orphan_hk in sorted(def_set - ref_set):
        issues.append(f"[L2.5-问号] {base_loc}.hints[{orphan_hk!r}]: 未在正文 body_html 中挂载 data-hint（孤儿词条）")

    if len(raw_hints) > max_hints:
        issues.append(f"[L2.5-问号] {base_loc}.hints: 单条挂载 {len(raw_hints)} 个问号 > {max_hints}（建议 1–4 个，避免满屏问号）")

    for hk, hv in raw_hints.items():
        hloc = f"{base_loc}.hints[{hk!r}]"
        if not isinstance(hv, dict):
            issues.append(f"[L2.5-问号] {hloc}: 词条值必须为包含 title 与 body_html 的字典")
            continue
        htitle = (hv.get("title") or "").strip()
        hbody = (hv.get("body_html") or "").strip()
        ht_locked = _is_user_locked(locks, f"{lock_prefix}::hint::{hk}::title", hv.get("title")) if lock_prefix else False
        hb_locked = _is_user_locked(locks, f"{lock_prefix}::hint::{hk}::body_html", hv.get("body_html")) if lock_prefix else False
        if not htitle:
            issues.append(f"[L2.5-问号] {hloc}.title: 浮层标题不能为空")
        else:
            check_local_path_leak(issues, f"{hloc}.title", htitle)
            if not ht_locked:
                if visual_len(htitle) > max_hint_title_vlen:
                    issues.append(f"[L2.5-问号] {hloc}.title: visual_len {visual_len(htitle)} > {max_hint_title_vlen} -> {htitle}")
                if not skip_banned_terms:
                    check_banned_terms(issues, f"{hloc}.title", htitle, rules)
        if not hbody:
            issues.append(f"[L2.5-问号] {hloc}.body_html: 浮层详情正文不能为空")
            continue
        check_local_path_leak(issues, f"{hloc}.body_html", hbody)
        check_html_balance(issues, f"{hloc}.body_html", hbody)
        if "data-hint" in hbody or "[[" in hbody or "]]" in hbody:
            issues.append(f"[L2.5-问号] {hloc}.body_html: 浮层内部禁止套娃嵌套 data-hint 或 [[...]]")
        if not hb_locked:
            for item in rules["body_rhetorical"]:
                if item["pattern"] in hbody:
                    issues.append(f"[L2.5-问号] {hloc}.body_html: rhetorical Q&A '{item['pattern']}'")
            hplain = strip_html(hbody)
            if not skip_banned_terms:
                check_banned_terms(issues, f"{hloc}.body_html", hplain, rules)
            hlen = visual_len(hplain)
            if hlen > max_hint_body_vlen:
                issues.append(f"[L2.5-问号] {hloc}.body_html: visual_len {hlen} > {max_hint_body_vlen}（超长内容请改挂 L3 <details> 抽屉）")
            _, h_max_depth = extract_list_items(hbody)
            if h_max_depth > 3:
                issues.append(f"[L2.5-问号] {hloc}.body_html: 浮层列表嵌套层级 {h_max_depth} > 3（最多支持三级列表）")


def check_jump_tabs(issues: list[str], base_loc: str, jump_tabs: object, all_cards_by_id: dict[str, dict] | None) -> None:
    if not jump_tabs or not all_cards_by_id:
        return
    if not isinstance(jump_tabs, list):
        issues.append(f"[工程-跳转坏链] {base_loc}.jump_tabs: 必须为数组")
        return
    for j_idx, jt in enumerate(jump_tabs, 1):
        if isinstance(jt, dict):
            raw_cid = str(jt.get("card_id") or "").strip()
            raw_tid = str(jt.get("tab_id") or "").strip()
        else:
            raw_cid = str(jt or "").strip()
            raw_tid = ""
        if not raw_cid:
            issues.append(f"[工程-跳转坏链] {base_loc}.jump_tabs[{j_idx}]: 缺少 card_id")
            continue
        alias = CARD_ALIASES.get(raw_cid)
        target_cid = alias["card_id"] if alias else raw_cid
        target_tid = raw_tid or (alias["tab_id"] if alias else "")
        tcard = all_cards_by_id.get(target_cid)
        if not tcard:
            issues.append(f"[工程-跳转坏链] {base_loc}.jump_tabs[{j_idx}]: 目标 card_id {raw_cid!r} 不存在")
            continue
        if target_tid:
            valid_tids = {str(t.get("id") or "") for t in (tcard.get("tabs") or [])}
            if target_tid not in valid_tids:
                issues.append(
                    f"[工程-跳转坏链] {base_loc}.jump_tabs[{j_idx}]: 目标卡 {target_cid!r} 中不存在 tab_id {target_tid!r} (可选: {sorted(valid_tids)})"
                )


def check_leaf_item(
    issues: list[str],
    base_loc: str,
    it: dict,
    rules: dict,
    all_cards_by_id: dict[str, dict] | None = None,
    lock_prefix: str = "",
    locks: dict | None = None,
) -> None:
    title = (it.get("title") or "").strip()
    cue = (it.get("cue") or "").strip()
    is_open = (it.get("mode") == "open")
    t_locked = _is_user_locked(locks, f"{lock_prefix}::title", it.get("title")) if lock_prefix else False
    c_locked = _is_user_locked(locks, f"{lock_prefix}::cue", it.get("cue")) if lock_prefix else False
    b_locked = _is_user_locked(locks, f"{lock_prefix}::body_html", it.get("body_html")) if lock_prefix else False
    if t_locked:
        check_local_path_leak(issues, f"{base_loc}.title", title)
        if "data-hint" in title or "[[" in title or "]]" in title:
            issues.append(f"[L2.5-问号] {base_loc}.title: 外层槽位严禁挂载 data-hint 或 [[...]] 问号标记 -> {title}")
    else:
        has_prefix = "｜" in title
        max_t = 20 if has_prefix else 18
        tvlen = visual_len(title)
        if tvlen > max_t:
            issues.append(f"[槽3-title] {base_loc}.title: visual_len {tvlen} > {max_t} -> {title}")
        check_outer_text(issues, f"{base_loc}.title", title, rules)
    if is_open:
        if not (it.get("detail_keys") or []):
            issues.append(f"[表A-结构] {base_loc}: mode='open' requires non-empty detail_keys (无抽屉托底严禁取消折叠)")
    else:
        check_cue(issues, f"{base_loc}.cue", cue, rules, is_locked=c_locked)
    body_html = it.get("body_html") or ""
    check_body_html(issues, f"{base_loc}.body_html", body_html, rules, is_open=is_open, is_locked=b_locked)
    check_item_hints(issues, base_loc, body_html, it.get("hints"), rules, lock_prefix=lock_prefix, locks=locks)
    check_jump_tabs(issues, base_loc, it.get("jump_tabs"), all_cards_by_id)


def validate_locks_schema(
    raw: object,
    valid_card_ids: set[str],
    locks_path: Path,
) -> tuple[dict, dict, list[str]]:
    errors: list[str] = []
    if not isinstance(raw, dict) or not isinstance(raw.get("locks"), dict):
        return {}, {}, [f"[LOCK-SCHEMA] {locks_path}: 顶层必须包含字典类型的 'locks' 字段"]
    locks = raw["locks"]
    allowed_cids = set(valid_card_ids) | {"faq"}
    for lock_key, meta in locks.items():
        if not isinstance(meta, dict):
            errors.append(f"[LOCK-SCHEMA] {lock_key}: 锁项必须为对象")
            continue
        parts = str(lock_key).split("::", 4)
        if len(parts) != 5 or any(not p for p in parts):
            errors.append(f"[LOCK-SCHEMA] {lock_key}: lock_key 必须为 5 段 '<card_id>::<tab_id>::<sec_id>::<target>::<field>'")
            continue
        field_part = parts[4]
        if "::" in field_part and not re.fullmatch(r"hint::.+?::(?:title|body_html)", field_part):
            errors.append(f"[LOCK-SCHEMA] {lock_key}: 非法的第 5 段字段名 {field_part!r}（问号锁须为 hint::<词名>::title|body_html）")
            continue
        cid = meta.get("card_id")
        if not cid or cid != parts[0]:
            errors.append(f"[LOCK-SCHEMA] {lock_key}: meta.card_id ({cid!r}) 与 lock_key 首段 ({parts[0]!r}) 不一致")
        elif cid not in allowed_cids:
            errors.append(f"[LOCK-SCHEMA] {lock_key}: card_id {cid!r} 在 reading_layer.json 中不存在")
        elif cid == "faq" and not parts[3].startswith("q:"):
            errors.append(f"[LOCK-SCHEMA] {lock_key}: FAQ 锁第 4 段须为 'q:<faq_id>' 或 'q:<faq_id>:c:<child_id>' 以免疫题目顺序调整")
        if "locked_value" not in meta:
            errors.append(f"[LOCK-SCHEMA] {lock_key}: 缺少必填字段 'locked_value'")

    frozen_cards: dict = {}
    raw_frozen = raw.get("frozen_cards")
    if raw_frozen is not None:
        if not isinstance(raw_frozen, dict):
            errors.append(f"[LOCK-SCHEMA] {locks_path}: 'frozen_cards' 必须为字典对象")
        else:
            for fcid, fmeta in raw_frozen.items():
                if fcid not in valid_card_ids:
                    errors.append(f"[LOCK-SCHEMA] frozen_cards.{fcid}: card_id 在 reading_layer.json 中不存在")
                    continue
                if not isinstance(fmeta, dict) or not re.fullmatch(r"[0-9a-f]{64}", str(fmeta.get("sha256") or "")):
                    errors.append(f"[LOCK-SCHEMA] frozen_cards.{fcid}: 必须包含 64 位十六进制 'sha256' 整卡指纹")
                    continue
                frozen_cards[fcid] = fmeta
    return locks, frozen_cards, errors


def _resolve_leaf_or_hint_field(leaf_obj: dict, field: str) -> tuple[bool, str | None]:
    m_hint = re.fullmatch(r"hint::(.+?)::(title|body_html)", field)
    if m_hint:
        hk, subf = m_hint.group(1), m_hint.group(2)
        hints = leaf_obj.get("hints") or {}
        if isinstance(hints, dict) and hk in hints and isinstance(hints[hk], dict):
            return (subf in hints[hk]), hints[hk].get(subf)
        return False, None
    return (field in leaf_obj), leaf_obj.get(field)


def resolve_locked_field(card: dict, lock_key: str) -> tuple[bool, str | None]:
    """Resolve '<card_id>::<tab_id>::<section_id>::<target>::<field>' inside card."""
    parts = lock_key.split("::", 4)
    if len(parts) != 5:
        return False, None
    _, tab_id, sec_id, target, field = parts

    if tab_id == "root":
        tab_obj = card
    else:
        tab_obj = next((t for t in (card.get("tabs") or []) if t.get("id") == tab_id), None)
        if tab_obj is None:
            return False, None

    if sec_id == "_header":
        if target in ("lead", "title", "period"):
            return (field in tab_obj), tab_obj.get(field)
        m_rp = re.fullmatch(r"role_point:(\d+)", target)
        if m_rp:
            idx = int(m_rp.group(1))
            rps = tab_obj.get("role_points") or []
            if 0 <= idx < len(rps):
                return (field in rps[idx]), rps[idx].get(field)
            return False, None
        return False, None

    if sec_id == "_tab" and target == "overview":
        return (field in tab_obj), tab_obj.get(field)

    sec_obj = None
    sections = tab_obj.get("sections") or []
    if sections:
        for s_idx, s in enumerate(sections):
            sid = s.get("id") or f"sec{s_idx}"
            if sid == sec_id:
                sec_obj = s
                break
    else:
        if sec_id == "work" and tab_obj.get("pillars"):
            sec_obj = {"id": "work", "overview": tab_obj.get("overview") or "", "pillars": tab_obj["pillars"]}
        elif sec_id == "tradeoffs" and tab_obj.get("tradeoffs"):
            sec_obj = {"id": "tradeoffs", "items": tab_obj["tradeoffs"]}
        elif sec_id == "outcomes" and tab_obj.get("outcomes"):
            sec_obj = {"id": "outcomes", "overview": tab_obj.get("overview") or "", "items": tab_obj["outcomes"]}
    if sec_obj is None:
        return False, None

    if target == "overview":
        return (field in sec_obj), sec_obj.get(field)
    m_item = re.fullmatch(r"item:(\d+)", target)
    if m_item:
        idx = int(m_item.group(1))
        items = sec_obj.get("items") or []
        if 0 <= idx < len(items):
            return _resolve_leaf_or_hint_field(items[idx], field)
        return False, None
    m_pil = re.fullmatch(r"pillar:(\d+)", target)
    if m_pil:
        pidx = int(m_pil.group(1))
        pillars = sec_obj.get("pillars") or []
        if 0 <= pidx < len(pillars):
            return _resolve_leaf_or_hint_field(pillars[pidx], field)
        return False, None
    m_ch = re.fullmatch(r"pillar:(\d+):child:(\d+)", target)
    if m_ch:
        pidx, cidx = int(m_ch.group(1)), int(m_ch.group(2))
        pillars = sec_obj.get("pillars") or []
        if 0 <= pidx < len(pillars):
            children = pillars[pidx].get("children") or []
            if 0 <= cidx < len(children):
                return _resolve_leaf_or_hint_field(children[cidx], field)
        return False, None
    return False, None


def check_user_locks(issues: list[str], card: dict, locks: dict) -> None:
    cid = card["card_id"]
    for lock_key, meta in (locks or {}).items():
        if not isinstance(meta, dict) or meta.get("card_id") != cid:
            continue
        expected = meta.get("locked_value")
        found, actual = resolve_locked_field(card, lock_key)
        lbl = meta.get("label") or lock_key
        if not found:
            issues.append(f"[LOCK] {lock_key} ({lbl}): 本人已定稿字段丢失或位置偏移")
        elif actual != expected:
            issues.append(
                f"[LOCK] {lock_key} ({lbl}): 本人已定稿字段被擅自改动！\n"
                f"      locked={expected!r}\n"
                f"      actual={actual!r}"
            )


def collect_ref_keys(obj: object) -> dict[str, set[str]]:
    refs: dict[str, set[str]] = {
        "detail_keys": set(),
        "overview_detail_key": set(),
        "visual_keys": set(),
        "image_refs": set(),
        "jump_tabs": set(),
    }

    def walk(node: object) -> None:
        if isinstance(node, dict):
            for k in ("detail_keys", "visual_keys", "image_refs"):
                for val in node.get(k) or []:
                    refs[k].add(str(val))
            if node.get("overview_detail_key"):
                refs["overview_detail_key"].add(str(node["overview_detail_key"]))
            for jt in node.get("jump_tabs") or []:
                if isinstance(jt, dict):
                    refs["jump_tabs"].add(f"{jt.get('card_id', '')}|{jt.get('label', '')}")
                else:
                    refs["jump_tabs"].add(str(jt))
            for v in node.values():
                walk(v)
        elif isinstance(node, list):
            for v in node:
                walk(v)

    walk(obj)
    return refs


def lint_card(
    card: dict,
    rules: dict,
    baseline_card: dict | None = None,
    locks: dict | None = None,
    only_sections: set[str] | None = None,
    only_tabs: set[str] | None = None,
    all_cards_by_id: dict[str, dict] | None = None,
) -> list[str]:
    issues: list[str] = []
    cid = card["card_id"]
    is_full_card_audit = (only_sections is None and only_tabs is None)
    if locks:
        check_user_locks(issues, card, locks)

    check_card_header = (only_sections is None and only_tabs is None) or (
        only_sections is not None and "_header" in only_sections
    ) or (only_tabs is not None and "_header" in only_tabs and only_sections is None)
    if check_card_header:
        for field in ("title", "period", "kicker"):
            check_local_path_leak(issues, f"{cid}.{field}", str(card.get(field) or ""))
        check_lead(
            issues,
            f"{cid}.lead",
            card.get("lead") or "",
            rules,
            is_locked=_is_user_locked(locks, f"{cid}::root::_header::lead::lead", card.get("lead")),
        )
        for rp_idx, rp in enumerate(card.get("role_points") or [], 1):
            txt = rp.get("text") or ""
            check_local_path_leak(issues, f"{cid}.role_points[{rp_idx}]", txt)
            check_html_balance(issues, f"{cid}.role_points[{rp_idx}]", txt)
            if not _is_user_locked(locks, f"{cid}::root::_header::role_point:{rp_idx - 1}::text", rp.get("text")):
                rlen = visual_len(strip_html(txt))
                if rlen > 85:
                    issues.append(f"[表B-角色] {cid}.role_points[{rp_idx}]: visual_len {rlen} > 85")

    is_tabbed = bool(card.get("tabs"))
    tabs = card.get("tabs") or [{"id": "root", "sections": card.get("sections") or []}]
    matched_tabs: set[str] = set()
    matched_sections: set[str] = set()
    for t_idx, tab in enumerate(tabs):
        tid = tab.get("id") or f"tab{t_idx}"
        if only_tabs is not None and tid not in only_tabs:
            continue
        matched_tabs.add(tid)

        if tab.get("pending_rewrite"):
            if is_full_card_audit:
                issues.append(
                    f"[工程-待重构未清] {cid}/{tid}: 子 Tab 仍标记为 pending_rewrite=true，整卡收尾终检前必须完成重构并移除该标记"
                )
            elif only_tabs is not None and tid in only_tabs:
                issues.append(
                    f"[工程-待重构未清] {cid}/{tid}: 当前送检子 Tab 仍残留 pending_rewrite=true，重写完成后须先移除该标记"
                )

        check_tab_header = only_sections is None or "_header" in only_sections
        if check_tab_header:
            for field in ("title", "period", "short"):
                check_local_path_leak(issues, f"{cid}/{tid}.{field}", str(tab.get(field) or ""))
            check_lead(
                issues,
                f"{cid}/{tid}.lead",
                tab.get("lead") or "",
                rules,
                is_locked=_is_user_locked(locks, f"{cid}::{tid}::_header::lead::lead", tab.get("lead")),
            )
            for rp_idx, rp in enumerate(tab.get("role_points") or [], 1):
                txt = rp.get("text") or ""
                check_local_path_leak(issues, f"{cid}/{tid}.role_points[{rp_idx}]", txt)
                check_html_balance(issues, f"{cid}/{tid}.role_points[{rp_idx}]", txt)
                if not _is_user_locked(locks, f"{cid}::{tid}::_header::role_point:{rp_idx - 1}::text", rp.get("text")):
                    rlen = visual_len(strip_html(txt))
                    if rlen > 85:
                        issues.append(f"[表B-角色] {cid}/{tid}.role_points[{rp_idx}]: visual_len {rlen} > 85")

        sections = list(tab.get("sections") or [])
        if not sections:
            if tab.get("overview") and (only_sections is None or "_tab" in only_sections):
                matched_sections.add("_tab")
                check_overview(
                    issues,
                    f"{cid}/{tid}/_tab.overview",
                    tab.get("overview") or "",
                    is_tabbed and t_idx == 0,
                    rules,
                    is_locked=_is_user_locked(locks, f"{cid}::{tid}::_tab::overview::overview", tab.get("overview")),
                )
            if tab.get("pillars"):
                sections.append({"id": "work", "pillars": tab.get("pillars")})
            if tab.get("tradeoffs"):
                sections.append({"id": "tradeoffs", "items": tab.get("tradeoffs")})
            if tab.get("outcomes"):
                sections.append({"id": "outcomes", "items": tab.get("outcomes")})

        for s_idx, sec in enumerate(sections):
            sid = sec.get("id") or f"sec{s_idx}"
            if only_sections is not None and sid not in only_sections:
                continue
            matched_sections.add(sid)
            if sec.get("pending_rewrite"):
                if is_full_card_audit:
                    issues.append(
                        f"[工程-待重构未清] {cid}/{tid}/{sid}: 板块仍标记为 pending_rewrite=true，整卡收尾终检前必须完成重构并移除该标记"
                    )
                    continue
                else:
                    issues.append(
                        f"[工程-待重构未清] {cid}/{tid}/{sid}: 当前送检板块仍残留 pending_rewrite=true，重写完成后须先移除该标记"
                    )
                    continue
            is_home_top = is_tabbed and t_idx == 0 and s_idx == 0
            check_overview(
                issues,
                f"{cid}/{tid}/{sid}.overview",
                sec.get("overview") or "",
                is_home_top,
                rules,
                is_locked=_is_user_locked(locks, f"{cid}::{tid}::{sid}::overview::overview", sec.get("overview")),
            )

            for i_idx, it in enumerate(sec.get("items") or [], 1):
                num = it.get("num") or str(i_idx)
                check_leaf_item(
                    issues,
                    f"{cid}/{tid}/{sid}[{num}]",
                    it,
                    rules,
                    all_cards_by_id=all_cards_by_id,
                    lock_prefix=f"{cid}::{tid}::{sid}::item:{i_idx - 1}",
                    locks=locks,
                )

            for p_idx, p in enumerate(sec.get("pillars") or [], 1):
                pnum = p.get("num") or str(p_idx)
                ploc = f"{cid}/{tid}/{sid}.pillar[{pnum}]"
                p_lock_prefix = f"{cid}::{tid}::{sid}::pillar:{p_idx - 1}"
                children = p.get("children") or []
                if not children:
                    if p.get("body_html") or p.get("mode") == "open":
                        check_leaf_item(
                            issues,
                            ploc,
                            p,
                            rules,
                            all_cards_by_id=all_cards_by_id,
                            lock_prefix=p_lock_prefix,
                            locks=locks,
                        )
                    else:
                        issues.append(f"[表A-结构] {ploc}: empty pillar without children or body_html")
                    continue
                check_jump_tabs(issues, ploc, p.get("jump_tabs"), all_cards_by_id)
                ptitle = (p.get("title") or "").strip()
                pgoal = (p.get("goal") or "").strip()
                if _is_user_locked(locks, f"{p_lock_prefix}::title", p.get("title")):
                    check_local_path_leak(issues, f"{ploc}.title", ptitle)
                    if "data-hint" in ptitle or "[[" in ptitle or "]]" in ptitle:
                        issues.append(f"[L2.5-问号] {ploc}.title: 外层槽位严禁挂载 data-hint 或 [[...]] 问号标记 -> {ptitle}")
                else:
                    if visual_len(ptitle) > 20:
                        issues.append(f"[槽2-pillar] {ploc}.title: visual_len {visual_len(ptitle)} > 20 -> {ptitle}")
                    check_outer_text(issues, f"{ploc}.title", ptitle, rules)
                if pgoal:
                    if _is_user_locked(locks, f"{p_lock_prefix}::goal", p.get("goal")):
                        check_local_path_leak(issues, f"{ploc}.goal", pgoal)
                        if "data-hint" in pgoal or "[[" in pgoal or "]]" in pgoal:
                            issues.append(f"[L2.5-问号] {ploc}.goal: 外层槽位严禁挂载 data-hint 或 [[...]] 问号标记 -> {pgoal}")
                    else:
                        gvlen = visual_len(pgoal)
                        if gvlen < 12 or gvlen > 95:
                            issues.append(f"[槽6-goal] {ploc}.goal: visual_len {gvlen} outside [12, 95] -> {pgoal}")
                        check_outer_text(issues, f"{ploc}.goal", pgoal, rules, allow_parens=True)
                if len(children) > 4:
                    issues.append(f"[表A-结构] {ploc}: {len(children)} children > 4")
                for c_idx, ch in enumerate(children, 1):
                    cnum = ch.get("num") or str(c_idx)
                    check_leaf_item(
                        issues,
                        f"{ploc}.child[{cnum}]",
                        ch,
                        rules,
                        all_cards_by_id=all_cards_by_id,
                        lock_prefix=f"{p_lock_prefix}:child:{c_idx - 1}",
                        locks=locks,
                    )

    # Fail-closed on misspelled --tabs / --sections tokens
    if only_tabs is not None:
        for tok in sorted(only_tabs - {"_header"} - matched_tabs):
            issues.append(f"[工程-参数] {cid}: --tabs '{tok}' 未匹配到任何 Tab")
    if only_sections is not None:
        for tok in sorted(only_sections - {"_header", "_tab"} - matched_sections):
            issues.append(f"[工程-参数] {cid}: --sections '{tok}' 未匹配到任何板块")

    if baseline_card:
        for key in ("card_id", "company_id", "layout", "show_trial_flow"):
            if card.get(key) != baseline_card.get(key):
                issues.append(f"[工程-挂载] {cid}: field '{key}' changed")
        if bool(card.get("flow_bar")) != bool(baseline_card.get("flow_bar")):
            issues.append(f"[工程-挂载] {cid}: flow_bar presence changed")
        old_tabs = [t["id"] for t in (baseline_card.get("tabs") or [])]
        new_tabs = [t["id"] for t in (card.get("tabs") or [])]
        if old_tabs != new_tabs:
            issues.append(f"[工程-挂载] {cid}: tab IDs changed {old_tabs} -> {new_tabs}")
        old_refs = collect_ref_keys(baseline_card)
        new_refs = collect_ref_keys(card)
        for rk in ("detail_keys", "overview_detail_key", "visual_keys", "image_refs", "jump_tabs"):
            missing = sorted(old_refs[rk] - new_refs[rk])
            if missing:
                issues.append(f"[工程-挂载] {cid}: missing baseline {rk} -> {missing}")

    return issues


FAQ_ID_RX = re.compile(r"^[a-z0-9][a-z0-9_-]{1,63}$")
FAQ_CHILD_ID_RX = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")


def resolve_faq_locked_field(faq_data: dict, lock_key: str) -> tuple[bool, str | None]:
    """Resolve 'faq::<group_id>::faq::q:<faq_id>[::c:<child_id>]::<field>' inside faq_layer.json."""
    parts = lock_key.split("::", 4)
    if len(parts) != 5 or parts[0] != "faq" or not parts[3].startswith("q:"):
        return False, None
    _, grp_id, _, target, field = parts
    q_spec = target[2:]
    child_spec = ""
    if ":c:" in q_spec:
        qid, child_spec = q_spec.split(":c:", 1)
    else:
        qid = q_spec
    grp = next((g for g in (faq_data.get("groups") or []) if isinstance(g, dict) and g.get("id") == grp_id), None)
    if grp is None:
        return False, None
    q_obj = next((it for it in (grp.get("items") or []) if isinstance(it, dict) and it.get("id") == qid), None)
    if q_obj is None:
        return False, None
    if child_spec:
        children = q_obj.get("children") or []
        ch_obj = next((c for c in children if isinstance(c, dict) and str(c.get("id") or "") == child_spec), None)
        if ch_obj is None and child_spec.isdigit():
            c_idx = int(child_spec)
            if 0 <= c_idx < len(children) and isinstance(children[c_idx], dict):
                ch_obj = children[c_idx]
        if ch_obj is None:
            return False, None
        if field=="intro" and "intro" in ch_obj:return True,ch_obj["intro"]
        if field == "cue" and "cue" not in ch_obj and "intro" in ch_obj:
            return True, ch_obj.get("intro")
        return _resolve_leaf_or_hint_field(ch_obj, field)
    if field == "title":
        if "title" in q_obj:
            return True, q_obj.get("title")
        if "question" in q_obj:
            return True, q_obj.get("question")
        return False, None
    if field == "goal" and "goal" not in q_obj and "cue" in q_obj and q_obj.get("children"):
        return True, q_obj.get("cue")
    return _resolve_leaf_or_hint_field(q_obj, field)


def check_faq_locks(issues: list[str], faq_data: dict, locks: dict) -> None:
    for lock_key, meta in (locks or {}).items():
        if not isinstance(meta, dict) or meta.get("card_id") != "faq":
            continue
        expected = meta.get("locked_value")
        found, actual = resolve_faq_locked_field(faq_data, lock_key)
        lbl = meta.get("label") or lock_key
        if not found:
            issues.append(f"[LOCK-FAQ] {lock_key} ({lbl}): 本人已定稿常见问题字段丢失或分组变更")
        elif actual != expected:
            issues.append(
                f"[LOCK-FAQ] {lock_key} ({lbl}): 本人已定稿常见问题字段被擅自改动！\n"
                f"      locked={expected!r}\n"
                f"      actual={actual!r}"
            )


def lint_faq_layer(
    faq_data: object,
    rules: dict,
    all_cards_by_id: dict[str, dict],
    locks: dict | None = None,
    resume_ids=None,
) -> list[str]:
    issues: list[str] = []
    if not isinstance(faq_data, dict) or not isinstance(faq_data.get("groups"), list):
        return ["[FAQ-SCHEMA] faq_layer.json: 顶层必须包含数组类型的 'groups' 字段"]

    if locks:
        check_faq_locks(issues, faq_data, locks)

    try:
        compile_study(faq_data, all_cards_by_id, resume_ids)
    except StudyContractError as exc:
        issues.extend(exc.issues)

    seen_gids: set[str] = set()
    seen_qids: set[str] = set()
    for g_idx, grp in enumerate(faq_data["groups"], 1):
        if not isinstance(grp, dict):
            issues.append(f"[FAQ-SCHEMA] groups[{g_idx}]: 必须为字典对象")
            continue
        gid = str(grp.get("id") or "").strip()
        gtitle = str(grp.get("title") or "").strip()
        if not gid or not gtitle:
            issues.append(f"[FAQ-SCHEMA] groups[{g_idx}]: 缺少 id 或 title")
            continue
        if gid in seen_gids:
            issues.append(f"[FAQ-SCHEMA] groups[{gid}]: 重复的分组 id")
        seen_gids.add(gid)
        check_local_path_leak(issues, f"faq.{gid}.title", gtitle)
        check_local_path_leak(issues, f"faq.{gid}.description", str(grp.get("description") or ""))

        items = grp.get("items")
        if not isinstance(items, list):
            issues.append(f"[FAQ-SCHEMA] faq.{gid}.items: 必须为数组")
            continue

        for q_idx, it in enumerate(items, 1):
            if not isinstance(it, dict):
                issues.append(f"[FAQ-SCHEMA] faq.{gid}[{q_idx}]: 题目项必须为字典对象")
                continue
            qid = str(it.get("id") or "").strip()
            qloc = f"faq/{gid}[{qid or q_idx}]"
            if not qid or not FAQ_ID_RX.fullmatch(qid):
                issues.append(f"[FAQ-SCHEMA] {qloc}.id: 必须提供唯一英文/数字短横线 id（如 'first-project'），当前={qid!r}")
            elif qid in seen_qids:
                issues.append(f"[FAQ-SCHEMA] {qloc}.id: 重复的问题 id {qid!r}")
            else:
                seen_qids.add(qid)

            q_lock_prefix = f"faq::{gid}::faq::q:{qid}" if qid else ""
            raw_children = it.get("children")
            is_topic = raw_children is not None or bool(it.get('review_card'))
            qtitle = str(it.get("title") or it.get("question") or "").strip()
            if "title" in it and "question" in it and str(it["title"]).strip() != str(it["question"]).strip():
                issues.append(f"[FAQ-SCHEMA] {qloc}: 同时存在不一致的 title 与 question 字段，请统一一致或仅填 title")
            if not qtitle:
                issues.append(f"[FAQ-问题] {qloc}.title: 问题题干不能为空")
            else:
                check_local_path_leak(issues, f"{qloc}.title", qtitle)
                if "data-hint" in qtitle or "[[" in qtitle or "]]" in qtitle:
                    issues.append(f"[FAQ-问题] {qloc}.title: 外层题干严禁挂载 data-hint 或 [[...]]")
                if not _is_user_locked(locks, f"{q_lock_prefix}::title", qtitle):
                    qvlen = visual_len(qtitle)
                    q_max_t = 65 if is_topic else 42
                    q_min_t = 4 if is_topic else 6
                    if qvlen < q_min_t or qvlen > q_max_t:
                        issues.append(f"[FAQ-问题] {qloc}.title: visual_len {qvlen} outside [{q_min_t}, {q_max_t}] -> {qtitle}")
                    if not is_topic:
                        check_banned_terms(issues, f"{qloc}.title", qtitle, rules)
                    m_ic = rules["internal_code_rx"].search(qtitle)
                    if m_ic:
                        issues.append(f"[FAQ-问题] {qloc}.title: 外层题干含内部代号/版本号 {m_ic.group(0)!r} -> {qtitle}")

            def _check_faq_card_links(loc: str, obj: dict) -> None:
                raw_cids = obj.get("card_ids")
                if raw_cids is not None:
                    if not isinstance(raw_cids, list):
                        issues.append(f"[FAQ-关联卡] {loc}.card_ids: 必须为数组")
                    else:
                        for raw_c in raw_cids:
                            cs = str(raw_c or "").strip()
                            sub_t = ""
                            if "/tab/" in cs:
                                cs, sub_t = [x.strip() for x in cs.split("/tab/", 1)]
                            check_jump_tabs(
                                issues,
                                loc,
                                [{"card_id": cs, "tab_id": sub_t}],
                                all_cards_by_id,
                            )
                check_jump_tabs(issues, loc, obj.get("jump_tabs"), all_cards_by_id)

            def _check_faq_answer_body(
                loc: str,
                body_html_val: str,
                raw_hints: object,
                lock_pref: str,
                max_body_vlen: int = 520,
                max_p_vlen: int = 165,
                max_li_vlen: int = 110,
                max_hints_cnt: int = 6,
                max_hint_title_vlen: int = 24,
                max_hint_body_vlen: int = 260,
                skip_banned_terms: bool = False,
            ) -> None:
                if not body_html_val:
                    issues.append(f"[FAQ-回答] {loc}.body_html: 展开回答正文不能为空")
                    return
                check_local_path_leak(issues, f"{loc}.body_html", body_html_val)
                check_html_balance(issues, f"{loc}.body_html", body_html_val)
                if not _is_user_locked(locks, f"{lock_pref}::body_html", body_html_val):
                    for rpat in rules["body_rhetorical"]:
                        if rpat["pattern"] in body_html_val:
                            issues.append(f"[FAQ-回答] {loc}.body_html: 禁用自问自答腔 '{rpat['pattern']}'")
                    plain_body = strip_html(body_html_val)
                    if not skip_banned_terms:
                        check_banned_terms(issues, f"{loc}.body_html", plain_body, rules)
                    if visual_len(plain_body) > max_body_vlen:
                        issues.append(f"[FAQ-回答] {loc}.body_html: visual_len {visual_len(plain_body)} > {max_body_vlen}")
                    for p_i, p_seg in enumerate(re.findall(r"<p\b[^>]*>(.*?)</p>", body_html_val, flags=re.S), 1):
                        plen = visual_len(strip_html(p_seg))
                        if plen > max_p_vlen:
                            issues.append(f"[FAQ-回答] {loc}.body_html: <p> #{p_i} visual_len {plen} > {max_p_vlen}")
                    faq_li_items, faq_max_depth = extract_list_items(body_html_val)
                    if faq_max_depth > 3:
                        issues.append(f"[FAQ-回答] {loc}.body_html: 列表嵌套层级 {faq_max_depth} > 3（最多支持三级列表）")
                    for li_i, (depth, li_txt) in enumerate(faq_li_items, 1):
                        llen = visual_len(li_txt)
                        if llen > max_li_vlen:
                            issues.append(f"[FAQ-回答] {loc}.body_html: <li> #{li_i} (L{depth}) visual_len {llen} > {max_li_vlen}")
                check_item_hints(
                    issues,
                    loc,
                    body_html_val,
                    raw_hints,
                    rules,
                    lock_prefix=lock_pref,
                    locks=locks,
                    max_hints=max_hints_cnt,
                    max_hint_title_vlen=max_hint_title_vlen,
                    max_hint_body_vlen=max_hint_body_vlen,
                    skip_banned_terms=skip_banned_terms,
                )

            if it.get('review_card') and (raw_children is None or raw_children == []):
                # Reading an entire original project needs no invented answer.
                _check_faq_card_links(qloc, it)
                continue
            if raw_children is not None:
                if not isinstance(raw_children, list) or not raw_children:
                    issues.append(f"[FAQ-SCHEMA] {qloc}.children: 多节方法论专题的 children 必须为非空数组")
                else:
                    if it.get("body_html"):
                        issues.append(f"[FAQ-SCHEMA] {qloc}: 多节方法论专题（含 children）顶层禁止同时填写 body_html，请将各分节正文放入 children[*]")
                    tgoal = str(it.get("goal") or it.get("cue") or "").strip()
                    if not tgoal and it.get('review_card'):
                        pass  # The original project supplies its own context.
                    elif not tgoal:
                        issues.append(f"[FAQ-专题总起] {qloc}.goal: 多节方法论专题必须提供一句话总主线（goal）")
                    else:
                        check_local_path_leak(issues, f"{qloc}.goal", tgoal)
                        check_html_balance(issues, f"{qloc}.goal", tgoal)
                        if "data-hint" in tgoal or "[[" in tgoal or "]]" in tgoal:
                            issues.append(f"[FAQ-专题总起] {qloc}.goal: 外层总主线严禁挂载 data-hint 或 [[...]]")
                        goal_locked = (
                            _is_user_locked(locks, f"{q_lock_prefix}::goal", tgoal)
                            or _is_user_locked(locks, f"{q_lock_prefix}::cue", tgoal)
                        )
                        if not goal_locked:
                            gvlen = visual_len(strip_html(tgoal))
                            if gvlen < 10 or gvlen > 220:
                                issues.append(f"[FAQ-专题总起] {qloc}.goal: visual_len {gvlen} outside [10, 220] -> {tgoal}")

                    if len(raw_children) > 12:
                        issues.append(f"[FAQ-SCHEMA] {qloc}.children: 分节数 {len(raw_children)} > 12")
                    seen_cids_in_topic: set[str] = set()
                    for c_idx, ch in enumerate(raw_children, 1):
                        if not isinstance(ch, dict):
                            issues.append(f"[FAQ-SCHEMA] {qloc}.children[{c_idx}]: 分节项必须为字典对象")
                            continue
                        chid = str(ch.get("id") or "").strip()
                        cloc = f"{qloc}.child[{chid or c_idx}]"
                        if not chid or not FAQ_CHILD_ID_RX.fullmatch(chid):
                            issues.append(f"[FAQ-SCHEMA] {cloc}.id: 分节必须提供唯一英文/数字短横线 id（如 'first-metric'），当前={chid!r}")
                        elif chid in seen_cids_in_topic:
                            issues.append(f"[FAQ-SCHEMA] {cloc}.id: 同一专题下重复的分节 id {chid!r}")
                        else:
                            seen_cids_in_topic.add(chid)
                        ch_lock_prefix = f"{q_lock_prefix}:c:{chid}" if (q_lock_prefix and chid) else ""

                        ctitle = str(ch.get("title") or "").strip()
                        if not ctitle:
                            issues.append(f"[FAQ-分节标题] {cloc}.title: 分节标题不能为空")
                        else:
                            check_local_path_leak(issues, f"{cloc}.title", ctitle)
                            if "data-hint" in ctitle or "[[" in ctitle or "]]" in ctitle:
                                issues.append(f"[FAQ-分节标题] {cloc}.title: 外层标题严禁挂载 data-hint 或 [[...]]")
                            if not _is_user_locked(locks, f"{ch_lock_prefix}::title", ctitle):
                                ctvlen = visual_len(ctitle)
                                if ctvlen < 3 or ctvlen > 65:
                                    issues.append(f"[FAQ-分节标题] {cloc}.title: visual_len {ctvlen} outside [3, 65] -> {ctitle}")

                        if (it.get("review_card") and not ch.get("body_html") and not ch.get("cue")
                                and (ch.get("review_source_only") or 'review_answer_ref' in ch)):
                            # The same contract used by the live reader verifies the source.
                            _check_faq_card_links(cloc, ch)
                            continue
                        ccue = str(ch.get("cue") or ch.get("intro") or ch.get("lead") or "").strip()
                        if not ccue:
                            issues.append(f"[FAQ-分节总起] {cloc}.cue: 分节常驻开头总起段（cue）不能为空")
                        else:
                            check_local_path_leak(issues, f"{cloc}.cue", ccue)
                            check_html_balance(issues, f"{cloc}.cue", ccue)
                            if "data-hint" in ccue or "[[" in ccue or "]]" in ccue:
                                issues.append(f"[FAQ-分节总起] {cloc}.cue: 分节总起段不挂 data-hint 或 [[...]]，请将案例问号挂入下方列表正文")
                            if not _is_user_locked(locks, f"{ch_lock_prefix}::cue", ccue):
                                ccvlen = visual_len(strip_html(ccue).replace("**", ""))
                                if ccvlen < 8 or ccvlen > 360:
                                    issues.append(f"[FAQ-分节总起] {cloc}.cue: visual_len {ccvlen} outside [8, 360] -> {ccue}")

                        cbody = str(ch.get("body_html") or "").strip()
                        _check_faq_answer_body(
                            cloc,
                            cbody,
                            ch.get("hints"),
                            ch_lock_prefix,
                            max_body_vlen=3500,
                            max_p_vlen=500,
                            max_li_vlen=360,
                            max_hints_cnt=10,
                            max_hint_title_vlen=60,
                            max_hint_body_vlen=800,
                            skip_banned_terms=True,
                        )
                        _check_faq_card_links(cloc, ch)
                    _check_faq_card_links(qloc, it)
                continue

            cue = str(it.get("cue") or "").strip()
            if not cue:
                issues.append(f"[FAQ-提纲] {qloc}.cue: 一句话破题提纲不能为空")
            else:
                check_local_path_leak(issues, f"{qloc}.cue", cue)
                if "data-hint" in cue or "[[" in cue or "]]" in cue:
                    issues.append(f"[FAQ-提纲] {qloc}.cue: 外层破题提纲严禁挂载 data-hint 或 [[...]]")
                if not _is_user_locked(locks, f"{q_lock_prefix}::cue", cue):
                    cvlen = visual_len(cue)
                    if cvlen < 14 or cvlen > 105:
                        issues.append(f"[FAQ-提纲] {qloc}.cue: visual_len {cvlen} outside [14, 105] -> {cue}")
                    pauses = len(re.findall(r"，|(?<!\d),(?!\d)|；|;", cue))
                    if pauses > 4:
                        issues.append(f"[FAQ-提纲] {qloc}.cue: {pauses} 处停顿（，/；须 ≤ 4） -> {cue}")
                    if "。" in cue[:-1]:
                        issues.append(f"[FAQ-提纲] {qloc}.cue: 句中含句号拆成多句 -> {cue}")
                    if FORBIDDEN_SQUARE_BRACKETS.search(cue):
                        issues.append(f"[FAQ-提纲] {qloc}.cue: 外层禁用方括号 【】/[]（如需列举请用中文圆括号） -> {cue}")
                    check_banned_terms(issues, f"{qloc}.cue", cue, rules)
                    m_ic = rules["internal_code_rx"].search(cue)
                    if m_ic:
                        issues.append(f"[FAQ-提纲] {qloc}.cue: 外层含内部代号/版本号 {m_ic.group(0)!r} -> {cue}")

            body_html = str(it.get("body_html") or "").strip()
            _check_faq_answer_body(
                qloc,
                body_html,
                it.get("hints"),
                q_lock_prefix,
                max_body_vlen=520,
                max_li_vlen=110,
                max_hints_cnt=6,
            )
            _check_faq_card_links(qloc, it)

    return issues
