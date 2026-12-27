"""One read-only admission check for the authoring CLI and the desktop loader.

Input is the published or staged FAQ layer, the actual card map and the
active resume ids. No disk writes and no dependency on a running server.
"""
from __future__ import annotations

import re
from html.parser import HTMLParser

IDENT = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*\Z')


class StudyContractError(ValueError):
    def __init__(self, issues):
        self.issues = issues
        super().__init__('\n'.join(issues))


def _sections(page):
    if page.get('sections'):
        return page['sections']
    return [{'id': name, 'items': page[key]} for name, key in
            [('work', 'pillars'), ('tradeoffs', 'tradeoffs'), ('outcomes', 'outcomes')] if page.get(key)]


def _part(value):
    return str(value).replace('%', '%25').replace('/', '%2F')


def _row_id(row):
    return row.get('ref_id') or row.get('id') or row.get('num') or row.get('title')


def _sources(cards, groups):
    """Match the stable paths in the reference reader, never array offsets."""
    sources = {}
    def add(key, obj):
        sources[key] = obj if key not in sources else None
        for label, hint in (obj.get('hints') or {}).items():
            sources[key + '/hint/' + _part(label)] = hint

    def add_row(key, obj):
        token = _row_id(obj)
        path = key + '/' + _part(token)
        add(path, obj)
        return path

    for cid, card in cards.items():
        for page in card.get('tabs') or [card]:
            base = f"card/{cid}/{page.get('id') or 'root'}"
            add(base, page)
            for section in _sections(page):
                for row in section.get('pillars') or section.get('items') or []:
                    key = add_row(base + '/' + section['id'], row)
                    for child in row.get('children', []):
                        add_row(key + '/child', child)
    for gid, group in groups.items():
        for item in group.get('items', []):
            base = f"faq/{gid}/{item['id']}"
            for q in item.get('children') or [item]:
                add(base if q is item else base + '/' + q['id'], q)
    return sources


def _project_pages(item, cards, fail):
    cid = item.get('review_card')
    if cid not in cards:
        fail(f"review_card 找不到原卡 {cid}")
        return {}
    base = cards[cid]
    stages = item.get('review_pages')
    custom = stages is not None
    if not custom:
        stages = [{'id': tab['id'], 'card': cid, 'tab': tab['id'], 'short': tab.get('short') or tab.get('title')}
                  for tab in base.get('tabs', [])] or [{'id': 'root', 'card': cid, 'short': '项目总览'}]
    if not isinstance(stages, list) or not stages:
        fail('review_pages 必须列出至少一张完整原卡，单卡可省略该字段')
        return {}
    pages = {}
    seen = set()
    for stage in stages:
        if not isinstance(stage, dict):
            fail('review_pages 每项须为对象')
            continue
        key = stage.get('id')
        card_id = stage.get('card', cid)
        if not isinstance(key, str) or not IDENT.fullmatch(key) or not isinstance(stage.get('short'), str) or not stage['short'].strip():
            fail('页签缺少稳定 id 或 short')
            continue
        if set(stage) - {'id', 'card', 'tab', 'short'}:
            fail(f'{key} 页签只接受 id、short、card、tab，须完整引用原卡')
        if card_id not in cards:
            fail(f'{key} 指向不存在的原卡 {card_id}')
            continue
        card = cards[card_id]
        tid = stage.get('tab') or ''
        tabs = card.get('tabs') or []
        if (tabs and tid not in {t['id'] for t in tabs}) or (not tabs and tid):
            fail(f'{key} 无效原卡页签 {card_id}/{tid or "未指定"}')
            continue
        nested = custom and len(tabs) > 1
        rows = tabs if nested else [next((t for t in tabs if t['id'] == tid), card)]
        for row in rows:
            source_tab = row.get('id', '') if tabs else ''
            alt = nested and tid != source_tab
            token = key + '--' + source_tab if alt else key
            source = 'card/' + card_id + '/' + (source_tab or 'root')
            if token in pages or source in seen:
                fail(f'{token} 页签或来源重复 {source}')
                continue
            seen.add(source)
            sections = [s['id'] for s in _sections(row)]
            if not sections or len(sections) != len(set(sections)):
                fail(f'{token} 段落缺失或重复')
            pages[token] = dict(id=token, short=stage['short'], card=card_id, tab=source_tab,
                                source=source, sections=sections, family=key if nested else '', alternate=alt)
    if cid not in {p['card'] for p in pages.values()}:
        fail(f'review_pages 未包含主卡 {cid}')
    return pages


class _TextNodes(HTMLParser):
    """Text a reader can select as an inline source. Never wrap another link."""
    def __init__(self, body):
        super().__init__()
        self.texts = []
        self.blocked = 0
        self.feed(body)
        self.close()

    def handle_starttag(self, tag, attrs):
        if tag in ('a', 'button', 'script', 'style'):
            self.blocked += 1

    def handle_endtag(self, tag):
        if tag in ('a', 'button', 'script', 'style'):
            self.blocked = max(0, self.blocked - 1)

    def handle_data(self, text):
        if not self.blocked:
            self.texts.append(text)


def _check_links(q, sources, path, fail):
    """Evidence is a link on the requesting answer, never a new project page."""
    for jump in q.get('jump_tabs', []):
        if not isinstance(jump, dict) or 'source' not in jump:
            continue
        page = f"card/{jump.get('card_id')}/{jump.get('tab_id') or 'root'}/"
        if not sources.get(jump['source']) or not jump['source'].startswith(page):
            fail(path, f'相关依据与原卡或页签不匹配 {jump["source"]}')
    used, labels, anchors = set(), set(), []
    for i, ref in enumerate(q.get('references') or []):
        if not isinstance(ref, dict) or not ('anchor' in ref or 'label' in ref):
            continue
        key = ref.get('source')
        name = ref.get('anchor', ref.get('label'))
        if (not isinstance(name, str) or not name.strip() or ('anchor' in ref and 'label' in ref)
                or ref.get('part') != 'full' or i == q.get('review_answer_ref')
                or q.get('review_source_only') or q.get('review_part')):
            fail(path, '原文链接需单独指定 label 或 anchor，不能把主答、拆分题或原卡定位再作链接')
            continue
        if not sources.get(key) or key == 'faq/' + path or key in used or name in labels:
            fail(path, f'原文链接指向自身、重复或无效 {key}')
        used.add(key)
        labels.add(name)
        if 'anchor' in ref:
            anchors.append(name)
    if anchors:
        texts = _TextNodes(q.get('body_html', '')).texts
        for anchor in anchors:
            if ('review_answer_ref' in q or sum(t.count(anchor) for t in texts) != 1
                    or any(other != anchor and anchor in other for other in anchors)):
                fail(path, f'anchor 必须在本题正文中唯一可定位 {anchor}')


def _check_question(q, pages, sources, error):
    tab = q.get('review_tab')
    section = q.get('review_section')
    if not tab or tab not in pages:
        error(f"review_tab 缺失或无效 {tab!r}，可用 {', '.join(pages)}")
    if not section or tab in pages and section not in pages[tab]['sections']:
        error(f"review_section 缺失或无效 {section!r}，可用 {', '.join(pages.get(tab, {}).get('sections', []))}")
    if 'review_after' in q:
        parent = pages.get(tab, {}).get('source', '')
        anchor = q['review_after']
        source = f'{parent}/{section}/{_part(anchor)}'
        rows = next((s.get('pillars') or s.get('items') or []
                     for s in _sections(sources.get(parent) or {}) if s['id'] == section), [])
        ids = [_row_id(row) for row in rows]
        if q.get('review_source_only'):
            error('原卡定位直接展开 references 指向的原段，不插入追问。去掉 review_after，保留 review_tab 和 review_section')
        elif not isinstance(anchor, str) or not anchor or anchor not in ids or not sources.get(source):
            choices = '、'.join(str(key) for key in ids if key) or '无'
            error(f'review_after 须选择本段一级条目，当前 {source}，可选 {choices}。省略则置于段末')
    split = q.get('review_part')
    pointer = q.get('review_source_only', False)
    idx = q.get('review_answer_ref')
    if ('review_answer_ref' in q and idx is None) or ('review_part' in q and split is None):
        error('引用下标和分段信息不能为空')
    if not isinstance(q.get('title'), str) or not q['title'].strip():
        error('缺少可读的追问题目')
    if pointer and q.get('hints'):
        error('原卡定位不应另写问号')
    if q.get('body_html') and not isinstance(q['body_html'], str):
        error('body_html 必须是正文字符串')
    if not isinstance(pointer, bool) or sum([bool(pointer), idx is not None, bool(split)]) > 1:
        error('原卡定位、整题引用和拆分追问只能选择一种')
    refs = q.get('references', [])
    if not isinstance(refs, list):
        error('references 应为数组')
        return
    for ref in refs:
        source = ref.get('source') if isinstance(ref, dict) else ref
        if not isinstance(source, str) or sources.get(source) is None:
            error(f'引用无效或不唯一 {source}')
    if pointer:
        if not refs:
            error('原卡定位缺少 references')
        located = False
        for ref in refs:
            key = ref.get('source', '') if isinstance(ref, dict) else ''
            if (not key.startswith(pages.get(tab, {}).get('source', '-') + '/') or '/hint/' in key
                    or len(key.split('/')) not in (5, 7) or ref.get('part') != 'full'):
                error(f'原卡定位必须指向当前页可展开的原段 {key}')
            elif key.split('/')[3] == section:
                located = True
        if not located:
            error('原卡定位必须有一条来源落在指定段落')
    elif idx is not None:
        ref = refs[idx] if type(idx) is int and 0 <= idx < len(refs) else None
        key = ref.get('source', '') if isinstance(ref, dict) else ''
        original = sources.get(key)
        if (not original or not key.startswith('faq/') or '/hint/' in key or ref.get('part') != 'full'
                or not original.get('body_html') or original.get('review_answer_ref') is not None
                or original.get('review_source_only') or original.get('review_part')):
            error('review_answer_ref 应直达一份可读的已发布原答，不能引用自身、转引或形成循环')
    elif not q.get('body_html') or not q.get('cue'):
        error('没有可阅读的原答、原卡定位或已确认正文')
    if 'review_point' in q:
        owner = original if idx is not None else q
        points = (owner or {}).get('review_points', {}).get('items', [])
        if not any(p.get('num') == q['review_point'] for p in points):
            error('review_point 不对应原答的要点')
    if 'review_excerpt' in q:
        if not isinstance(q['review_excerpt'], bool) or idx is None or not q.get('review_point'):
            error('review_excerpt 需要原答和可独立阅读的 review_point')
        elif q['review_excerpt'] and original:
            chunks = re.split(r'<p><strong>(\d{2})\s+[^<]+</strong></p>', original['body_html'])
            if (chunks[1::2] != [p['num'] for p in points]
                    or not all(body.strip() for body in chunks[2::2])):
                error('review_excerpt 无法在原答中定位完整编号段落')
    if split is not None:
        if not isinstance(split, dict):
            error('review_part 必须为对象')
            return
        sid = split.get('tab', tab)
        if split.get('section') not in pages.get(sid, {}).get('sections', []):
            error('review_part 第二个落点无效')
        if not all(split.get(k) for k in ('title', 'cue')) or 'data-review-part="more"' not in q.get('body_html', ''):
            error('review_part 缺少题名、提示或实际分段内容')


def _discussion(meta, scopes, fail):
    """Resolve the actual destination without putting prep status into an answer."""
    statuses, pending = {}, []
    seen = set()
    for key, raw in meta.get('discussion', {}).items():
        note = raw if isinstance(raw, dict) else {'status': raw}
        status = note.get('status')
        if key not in scopes or status not in ('待讨论', '已讨论'):
            fail(f'讨论状态的项目或页签无效 {key}')
            continue
        statuses[key] = status
        if status == '已讨论':
            continue
        if (set(note) - {'status', 'label', 'reason', 'question'} or
                not all(isinstance(note.get(k), str) and note[k].strip() not in ('', '待讨论')
                        for k in ('label', 'reason')) or note['reason'].strip() == note['label'].strip()):
            fail(f'{key} 待讨论要写具体议题 label 和未确认原因 reason，可用 question 指向已有题目')
            continue
        project, _, tab = key.partition('/')
        question = note.get('question')
        if 'question' in note:
            if not isinstance(question, str) or question not in scopes[key] or question in seen:
                fail(f'{key} 待讨论 question 必须指向本项目对应章节的唯一入口')
                continue
            seen.add(question)
            tab = scopes[key][question]
        pending.append(dict(project=project, tab=tab, question=question,
                            label=note['label'].strip(), reason=note['reason'].strip()))
    return statuses, pending


def _retired_routes(session, aliases, groups, projects, cards, fail):
    """Map obsolete local addresses to existing entries without creating search results."""
    primary = session['groups'][0]
    targets, live, routes = {}, set(), {}
    for gid in session['groups']:
        for item in groups[gid]['items']:
            root = f"#faq/group/{gid}/item/{item['id']}"
            live.add(root)
            live.update(root+'/tab/'+page['id'] for page in projects.get(item['id'], []))
            for q in item.get('children', []):
                addr = root+'/question/'+q['id']
                live.add(addr)
                targets[q['id']] = root+'/tab/'+q['review_tab']+'?ask='+q['id'] if q.get('review_tab') else addr
    for old, target in aliases.items():
        path = f'#faq/group/{primary}/item/{old}'
        if path in live or not re.fullmatch(r'[a-z0-9-]+(?:/(?:tab|question)/[a-z0-9-]+)?', old):
            fail(primary, f'旧地址无效或遮挡有效入口 {old}')
        elif target.startswith('card/') and target[5:] in cards:
            card = cards[target[5:]]
            routes[path] = f"#prep/{session['id']}/project/{target[5:]}"
            if '/' not in old:
                # A whole project moved to the reserve list. A bookmarked
                # native chapter still opens that exact chapter in this scene.
                for tab in card.get('tabs', []):
                    suffix = '/tab/' + tab['id']
                    routes[path+suffix] = routes[path]+suffix
                if not card.get('tabs'):
                    routes[path+'/tab/root'] = routes[path]
        elif target in targets:
            routes[path] = targets[target]
        else:
            fail(primary, f'旧地址 {old} 必须直达本场已有题目或原卡，不能转往 {target}')
    return routes


def _compile(faq, cards, resume_ids):
    issues = []
    def fail(path, message):
        issues.append(f'[备战接入] {path} · {message}')
    groups = {group['id']: group for group in faq['groups']}
    if not isinstance(faq['groups'], list):
        raise StudyContractError(['[备战接入] 缺少分组数组'])
    if len(groups) != len(faq['groups']):
        fail('groups', '分组 ID 重复')
    sources = _sources(cards, groups)
    out = dict(sessions=[], projects={}, references={}, briefs={}, applications={}, questionLabels={}, redirects={})
    slots = faq.get('inline_references', [])
    for slot in slots:
        target = slot.get('target')
        if not sources.get(target) or not slot.get('sources'):
            fail(str(target), '随文引用缺少真实目标或来源')
            continue
        body = sources[target].get('body_html', '')
        if 'label' in slot:
            if (not isinstance(slot['label'], str) or not slot['label'].strip() or len(slot['sources']) != 1
                    or not body or slot.get('part') != 'full' or 'anchor' in slot or 'heading' in slot):
                fail(target, '题内依据需要正文、明确的 label 和唯一完整来源')
        if 'sourcePart' in slot or 'anchor' in slot:
            anchor = slot.get('anchor')
            origin = sources.get(slot['sources'][0]) or {}
            if (len(slot['sources']) != 1 or not origin.get('review_part') or
                    slot.get('sourcePart') not in ('main','more') or
                    not isinstance(anchor, str) or not anchor.strip() or
                    sum(t.count(anchor) for t in _TextNodes(body).texts) != 1):
                fail(target, '局部问号需唯一正文原词 anchor 和已拆分原题的 sourcePart')
        heading = slot.get('heading') or slot.get('contextAfter')
        if heading and body.count('<li><strong>'+heading+'</strong>') != 1:
            fail(target, f'随文引用必须对应唯一的原文标题 {heading}')
        for source in slot['sources']:
            if not sources.get(source) or target == source:
                fail(str(target), f'随文引用来源无效 {source}')
        if slot.get('reviewPart') and not sources[target].get('review_part'):
            fail(str(target), '拆分引用需要原题中的 review_part')
    out['inlineReferences'] = slots
    terms = faq.get('lookup_terms', {})
    for target, words in terms.items():
        if not sources.get(target) or not isinstance(words, str):
            fail(str(target), '检索词没有对应的原文或内容格式错误')
    out['lookupTerms'] = terms
    owners = {}
    plans = {}
    for gid, group in groups.items():
        meta = group.get('prep_plan')
        if meta is None:
            continue
        if not isinstance(meta, dict):
            fail(gid, 'prep_plan 必须为场次对象')
            continue
        sid = meta.get('id', '')
        if not IDENT.fullmatch(sid) or sid in plans or not all(isinstance(meta.get(k), str) and meta[k].strip() for k in ('name','role')):
            fail(gid, 'prep_plan 须有唯一英文短横线 id、name、role')
            continue
        if set(meta) - {'id','name','role','round','resume','brief','discussion','extra_groups','redirects'}:
            fail(gid, 'prep_plan 含未支持字段，重点项目直接放入 items')
        extra = meta.get('extra_groups', [])
        if not isinstance(extra, list) or not isinstance(meta.get('round', ''), str):
            fail(gid, 'extra_groups 必须是数组，round 必须是文字')
            continue
        members = [gid, *extra]
        for member in members:
            if member in owners or groups.get(member, {}).get('kind') != 'topic' or not groups[member].get('items'):
                fail(gid, f'场次分组缺失、为空、重复归属或不是 topic：{member}')
            owners[member] = sid
        if meta.get('resume'):
            if resume_ids is not None and meta['resume'] not in resume_ids:
                fail(gid, f"未找到现役参考简历 {meta['resume']}")
            out['references'][gid] = meta['resume']
        out['sessions'].append(dict(id=sid, name=meta['name'], role=meta['role'],
                                    round=meta.get('round',''), groups=members))
        plans[sid] = meta

    per_scene = {sid: set() for sid in plans}
    scopes = {sid: {} for sid in plans}
    for gid, group in groups.items():
        sid = owners.get(gid)
        if sid and not IDENT.fullmatch(gid):
            fail(gid, '场次分组 ID 应使用小写英数与短横线')
        if not sid and (gid.startswith('prep-') or any('review_card' in item for item in group['items'])):
            fail(gid, '有面试材料却未登记场次，请在组上填写 prep_plan 或由本场 extra_groups 收入')
        for item in group['items']:
            key = item['id']
            path = gid + '/' + key
            children = item.get('children', [])
            if not isinstance(children, list):
                fail(path, 'children 必须是数组，零追问可省略')
                continue
            for q in children or [item]:
                _check_links(q, sources, path+'/'+q['id'] if children else path, fail)
            if 'prep_plan' in item:
                fail(path, 'prep_plan 应放在场次组上，不能藏在个别题目里')
            if sid:
                if key in per_scene[sid]:
                    fail(path, '本场章节 ID 重复')
                per_scene[sid].add(key)
                for child in children:
                    if child['id'] in per_scene[sid]:
                        fail(path, f"本场题目标识重复 {child['id']}")
                    per_scene[sid].add(child['id'])
                if item.get('study_role') == 'application':
                    out['applications'][key] = '岗位推演'
                if item.get('study_role') not in (None,'application','question'):
                    fail(path,'未知的 study_role')
                for q in children or [item]:
                    if q.get('nav_label'):
                        if not isinstance(q['nav_label'], str) or not q['nav_label'].strip():
                            fail(path, 'nav_label 必须为简短文字')
                        else:
                            out['questionLabels'][q['id']] = q['nav_label']
            if sid:
                if not isinstance(item.get('title'), str) or not item['title'].strip():
                    fail(path, '缺少项目或问答标题')
                if not all(isinstance(item.get(k,''), str) for k in ('short','project_label','goal')):
                    fail(path, '项目目录名和复习提示应为文字')
            if 'review_card' not in item:
                if 'review_pages' in item or any(any(k in q for k in ('review_section','review_tab','review_answer_ref','review_source_only')) for q in children):
                    fail(path,'项目追问缺少所属项目的 review_card')
                continue
            if item.get('review_home') or item.get('single_article') or item.get('study_role') or item.get('body_html'):
                fail(path,'项目不得同时充当独立问答、推演或笔记')
            pages = _project_pages(item, cards, lambda msg: fail(path, msg))
            if sid:
                scopes[sid][key] = {}
                scopes[sid].update({key+'/'+tab: {} for tab,p in pages.items() if not p['alternate']})
            if key in out['projects']:
                fail(path,'项目 ID 重复')
            out['projects'][key] = list(pages.values())
            keys = set()
            for q in children:
                qid = q['id']
                loc = path + '/' + qid
                if not IDENT.fullmatch(qid) or not q.get('title'):
                    fail(loc, '追问需要稳定 id 和原题名')
                _check_question(q, pages, sources, lambda msg: fail(loc, msg))
                for token in [qid] + ([qid+'-more'] if q.get('review_part') else []):
                    if token in keys:
                        fail(loc,'追问或拆分后的入口 ID 重复')
                    keys.add(token)
                    if sid:
                        tab = q.get('review_tab') if token == qid else q['review_part'].get('tab', q.get('review_tab'))
                        if tab in pages:
                            parent = pages[tab]['family'] or tab
                            scopes[sid][key][token] = scopes[sid][key+'/'+parent][token] = tab
    for sid, meta in plans.items():
        if not scopes[sid]:
            fail(sid, '没有重点项目，请至少指定一张原卡。允许零追问')
        session = next(row for row in out['sessions'] if row['id'] == sid)
        session['discussion'], session['pending'] = _discussion(meta, scopes[sid], lambda msg: fail(sid, msg))
        if meta.get('redirects'):
            out['redirects'].update(_retired_routes(session, meta['redirects'], groups, out['projects'], cards, fail))
        brief = meta.get('brief', {})
        for name, targets in [('focus',per_scene[sid]), ('also', cards)]:
            for key, text in brief.get(name, []):
                if key not in targets or not isinstance(text, str) or not text.strip():
                    fail(sid, f'brief.{name} 的入口无效 {key}')
        if brief:
            out['briefs'][sid] = brief
    if issues:
        raise StudyContractError(issues)
    return out


def compile_study(faq, cards, resume_ids=None):
    """Reject incomplete associations before publication. Does not mutate inputs."""
    try:
        return _compile(faq, cards, resume_ids)
    except StudyContractError:
        raise
    except (TypeError, ValueError, AttributeError, KeyError, IndexError) as exc:
        raise StudyContractError([f'[备战接入] 数据类型或结构不正确：{exc}']) from exc


def organization_review(plan, groups, scene):
    """List decisions for a human reviewer. A count alone never selects a chapter."""
    projects = [item for gid in scene['groups'] for item in groups[gid]['items'] if item.get('review_card')]
    uses = {}
    for project in projects:
        for page in plan['projects'][project['id']]:
            uses.setdefault(page['card'], set()).add(project['id'])
    for project in projects:
        pages = plan['projects'][project['id']]
        print('  项目', project.get('project_label') or project.get('short') or project['title'])
        for page in pages:
            if page['alternate']:
                continue
            tabs = {p['id'] for p in pages if (p['family'] or p['id']) == page['id']}
            questions = [q for q in project.get('children', []) if q['review_tab'] in tabs]
            leads = [q['title'] for q in questions]
            leads.extend(q['review_part']['title'] for q in project.get('children', [])
                         if q.get('review_part') and q['review_part'].get('tab', q['review_tab']) in tabs)
            flags = []
            if len(uses[page['card']]) > 1:
                flags.append('同场重复整卡')
            if page['card'] != project['review_card']:
                flags.append('跨卡')
            if len(leads) <= 1:
                flags.append('无追问' if not leads else '单个入口')
            if questions and all(q.get('review_source_only') for q in questions):
                flags.append('仅定位')
            print('    ', page['short'], page['card'], '、'.join(flags), ' / '.join(leads))
    print('  逐项判断：去掉该题后是否仍需顺读整章？改为原文引用后会失去哪一步？标记只提示复核。')
