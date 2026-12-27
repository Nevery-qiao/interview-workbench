// Bridge between the notebook store and the original workbench components.
const Reader = (() => {
  const W = Workbench
  let index,
    p,
    s,
    e,
    faq,
    faqId = '',
    stage = '',
    requested = null,
    liveKey = '',
    editor = null
  const locations = new Map(),
    stack = []
  const label = (r) => r?.title || r?.q || r?.label || ''
  const menu = (action, title, id = '', cls = 'wb-action') =>
    '<button class="' +
    cls +
    '" data-read="' +
    action +
    '" data-id="' +
    esc(id) +
    '">' +
    esc(title) +
    '</button>'
  const action = (a, t) => btn(a, esc(t), 'wb-action')
  const pathOf = (project, row) => Book.link(project, row.id)
  const path = (currentNode) => pathOf(p, currentNode)
  const linksTo = (project, row) => index.uses.get(pathOf(project, row)) || []
  function catalog() {
    const orgs = []
    data().projects.forEach((x, i) => {
      const name = x.company || '项目经历'
      let org = orgs.find((o) => o.name === name)
      if (!org) {
        org = { id: 'org' + orgs.length, name, groups: [], period: x.period || '' }
        orgs.push(org)
      }
      if (org.period !== x.period) org.period = ''
      const title = x.group || '其他经历'
      let group = org.groups.find((g) => g.title === title)
      if (!group) {
        group = { id: org.id + '-' + org.groups.length, title, cards: [] }
        org.groups.push(group)
      }
      group.cards.push({
        id: x.id,
        code: x.code || String(i + 1).padStart(2, '0'),
        short: x.title,
        subgroup: x.subgroup,
      })
    })
    return orgs
  }
  function md(text) {
    return W.plainDraftToHtml(String(text || ''))
  }
  function body(row, scope = p) {
    const hints = Object.fromEntries(
      Object.entries(row.hints || {}).map(([k, value]) => [k, { title: k, body_html: md(value) }]),
    )
    return W.decorateBodyHints(
      md(row.body || row.overview || row.goal || row.a),
      hints,
      scope?.id + '/' + row.id,
    )
  }
  const refs = (arr, project) =>
    (arr || [])
      .map((ref) => {
        const key = project ? Book.link(project, ref) : ref,
          target = index.byPath.get(key)
        if (!target) return '<small>未找到对应原文</small>'
        return menu(
          target.kind === 'docs' ? 'doc' : 'peek',
          (target.p === p ? '' : target.p.title + ' · ') + label(target.node) + ' ↗',
          key,
          'wb-link',
        )
      })
      .join('')
  function organic(row, project = p) {
    const links = refs([...(row.sources || []), ...(row.refs || [])], project)
    const uses = linksTo(project, row)
    const html =
      links +
      (uses.length ? menu('uses', '被引用 ' + uses.length, pathOf(project, row), 'wb-link') : '')
    return html ? '<div class="wb-refs">' + html + '</div>' : ''
  }
  const nodeId = (q) => 'q-' + q.id
  function followup(row) {
    const items = (e?.followups || []).filter((q) => q.at === row.id)
    if (!items.length) return ''
    return (
      '<div class="section-questions">' +
      items
        .map(
          (q) =>
            '<details class="wb-ask" data-node="' +
            esc(nodeId(q)) +
            '"><summary><span>本场追问</span> ' +
            esc(q.q) +
            (q.gap ? ' <small>待讨论</small>' : '') +
            '</summary>' +
            (q.a ? md(q.a) : '') +
            refs(q.refs, p) +
            menu('peek', '查看项目原文', path(row), 'wb-link') +
            (q.gap ? hint('待讨论 · ' + esc(q.gap)) : '') +
            '<div class="wb-question-ops">' +
            menu('practice', '练这道题', q.id) +
            menu('editQuestion', '修改追问', q.id) +
            '</div></details>',
        )
        .join('') +
      '</div>'
    )
  }
  function edit(row) {
    if (row.legacy) return ''
    return menu('edit', '修改', path(row), 'wb-edit')
  }
  const currentLabel = () => faq?.title || p?.title || s?.title || '个人资料库'
  let lastOrigin = null
  function rememberOrigin() {
    lastOrigin = {
      demo: !!demo,
      page,
      libId,
      pid,
      tab,
      stage,
      faqId,
      session: s?.id,
      title: currentLabel(),
    }
  }
  function backToOrigin() {
    if (!lastOrigin) return
    const old = lastOrigin
    if (old.session && !N.byId(data().sessions, old.session)) return toast('这场面试已移除')
    if (old.session) data().active = old.session
    page = old.page
    libId = old.libId
    pid = old.pid
    tab = old.tab
    faqId = old.faqId
    lastOrigin = null
    requested = { stage: old.stage }
    render(false)
  }
  function points(project) {
    const main = project.sections || [],
      panes = project.tabs || []
    const legacy = [
      ['goal', '业务背景与目标'],
      ['role', '我负责什么'],
      ['decision', '方案取舍与迭代'],
      ['result', '成果与当前阶段'],
    ]
    const sections = main.map((x) => ({ ...x }))
    for (const [field, title] of legacy) {
      const v = project[field]
      if (!v?.trim()) continue
      const original = sections.find(
        (x) =>
          x.id === field || x.id === (field === 'goal' ? 'background' : field) || x.label === title,
      )
      if (!original && !main.length && !panes.length)
        sections.push({ id: 'old-' + field, label: title, overview: v, legacy: true })
    }
    const tabs = sections.length ? [{ id: '', label: '总览', sections }, ...panes] : panes
    const selected = N.byId(tabs, stage) || tabs[0]
    stage = selected?.id || ''
    return { tabs, selected, sections: selected?.sections || [] }
  }
  function savePlace() {
    if (!liveKey || !$('main-wrap')) return
    const el = $('app')
    const opened = [...el.querySelectorAll('.is-open[data-node],details[open][data-node]')].map(
      (x) => x.dataset.node,
    )
    locations.set(liveKey, { top: $('main-wrap').scrollTop, side: $('sb-nav').scrollTop, opened })
    if (locations.size > 95) locations.delete(locations.keys().next().value)
  }
  function recall(place) {
    if (!place) return
    const container = $('main-wrap')
    for (const id of place.opened) {
      const el = $('app').querySelector('[data-node="' + CSS.escape(id) + '"]')
      if (el?.matches('details')) el.open = true
      else if (el?.matches('.leaf')) W.setAnswerOpen(el, true)
    }
    $('app').querySelectorAll('.sec-block').forEach(W.syncSectionToggleLabel)
    container.scrollTop = place.top
    $('sb-nav').scrollTop = place.side
    container.onscroll()
  }
  function go(target) {
    if (dlg.open) dlg.close()
    requested = target
    if (target.faq) {
      page = 'faq'
      faqId = target.faq
    } else if (target.session) {
      if (!N.byId(data().sessions, target.session)) return toast('找不到这场面试')
      data().active = target.session
      page = 'session'
      pid = target.project || ''
      tab = 'card'
    } else {
      page = 'library'
      libId = target.project || ''
    }
    render()
  }
  function projectGo(id, ref) {
    go({ project: id, ref, session: s?.entries.some((x) => x.id === id) ? s.id : '' })
  }
  function visitQuestion(sid, projectId, id) {
    go({ session: sid, project: projectId, question: id })
  }
  function address(ref = '', question = '') {
    if (!shared && !demo) return
    const params = new URLSearchParams()
    if (shared) params.set('key', sessionKey)
    if (demo) params.set('example', '1')
    if (faq) params.set('faq', faq.id)
    else if (s) {
      params.set('session', s.id)
      if (e) params.set('entry', e.id)
    } else if (p) params.set('project', p.id)
    if (ref) params.set('ref', ref)
    if (question && p) params.set('ask', p.id + '/' + question.id)
    try {
      window.history.replaceState(null, '', '#' + params.toString())
    } catch {}
  }
  function refocus(ref, q) {
    if (!ref) return
    const item = index.byPath.get(p.id + '/' + ref)
    if (!item) return toast('未找到这段原文，请从目录重新选择。')
    if (item.kind === 'docs') return showDoc(item.path)
    if (item.kind === 'tabs') return
    W.reveal(ref)
    if (q) {
      const el = $('app').querySelector('[data-node="' + CSS.escape(nodeId(q)) + '"]')
      if (el) {
        el.open = true
        el.scrollIntoView({ block: 'center' })
      }
    }
  }
  function interviewSide() {
    const cats = [true, false]
      .map((main) => {
        const items = s.entries.filter((en) => en.main === main)
        if (!items.length) return ''
        return (
          '<div class="wb-subtitle">' +
          (main ? '重点复习' : '简历备查') +
          '</div>' +
          items
            .map((en) => {
              const x = card(en.id)
              return (
                menu(
                  'project',
                  x.title + (en.gap ? ' · 待讨论' : ''),
                  x.id,
                  'wb-index' + (p === x ? ' chosen' : ''),
                ) +
                (en.followups || [])
                  .map((q) =>
                    menu('question', q.q, JSON.stringify([s.id, en.id, q.id]), 'wb-index sub'),
                  )
                  .join('')
              )
            })
            .join('')
        )
      })
      .join('')
    return (
      '<div class="wb-rows">' +
      action('editSession', '岗位与投递材料') +
      (s.resume ? menu('resume', '参考简历') : '') +
      cats +
      '<div class="wb-gap">' +
      action('addProject', '补充项目') +
      action('recap', '面后复盘' + (s.recap ? ' · 已记录' : '')) +
      action('new', '新建面试') +
      action('sessions', '全部场次') +
      '</div></div>'
    )
  }
  function topicSide() {
    const groups = new Map()
    for (const f of data().faqs || []) {
      const key = f.category || '通用问答'
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(menu('faq', f.title, f.id, 'wb-index' + (f === faq ? ' chosen' : '')))
    }
    return [...groups.entries()]
      .map(([k, rows]) => '<div class="wb-subtitle">' + esc(k) + '</div>' + rows.join(''))
      .join('')
  }
  function inSidebar(orgs, tree) {
    $('scene-head').innerHTML =
      page === 'new' && !current()
        ? btn('interviews', '用 Agent 准备面试 →', 'current-scene')
        : s
          ? btn('sessions', esc(s.title) + icon('down'), 'current-scene')
          : current()
            ? btn(
                'home',
                '← 返回' + esc(current().title.split(/[·｜]/)[0].trim()) + '面试',
                'current-scene',
              )
            : btn('interviews', '准备一场面试 →', 'current-scene')
    const modes = $('wb').querySelector('.sb-mode')
    modes.hidden = !!s
    $('mode-cards').setAttribute('aria-selected', String(page === 'library'))
    $('mode-faq').setAttribute('aria-selected', String(page === 'faq'))
    const chips = $('study-nav')
    if (page === 'library' && orgs.length > 1) {
      chips.hidden = false
      chips.innerHTML =
        '<div class="company-switch">' +
        orgs
          .map((o) =>
            menu(
              'company',
              o.name,
              o.id,
              o.groups.some((g) => g.cards.some((c) => c.id === p?.id)) ? 'chosen' : '',
            ),
          )
          .join('') +
        '</div>'
    }
    $('sb-nav').innerHTML = s ? interviewSide() : page === 'faq' ? topicSide() : tree
    $('library-actions').innerHTML =
      (s
        ? action('library', '个人资料库')
        : page === 'faq'
          ? menu('newFaq', '和 Agent 梳理问题')
          : action('addExperience', '梳理新经历')) +
      (!demo && shared ? action('materials', '材料箱') : '') +
      action('help', '使用说明') +
      (!demo ? action('start', '首页') + action('data', '数据管理') : action('exit', '退出示例'))
    $('sb-search-btn').onclick = () => openSearch()
    $('library-actions').insertAdjacentHTML(
      'beforeend',
      (shared && !demo
        ? btn('guide', '<span id="connection">本机资料库</span>', 'wb-action')
        : '') + status(),
    )
  }
  function renderFAQ() {
    if (!faq)
      return blankPanel(
        '常见问题',
        '把换一家公司依然成立的判断放在这里。可以从一个项目的具体决定开始。',
        menu('newFaq', '和 Agent 梳理一个问题'),
      )
    return (
      '<div class="top-meta"><span class="kicker">' +
      esc(faq.category || '常见问题') +
      '</span>' +
      menu('editFaq', '修改答法') +
      '</div><h1>' +
      esc(faq.title) +
      '</h1>' +
      (faq.cue ? '<div class="overview">' + esc(faq.cue) + '</div>' : '') +
      '<div class="wb-prose">' +
      md(faq.body) +
      '</div>' +
      (faq.refs?.length
        ? '<h2>项目依据</h2><div class="wb-refs">' + refs(faq.refs) + '</div>'
        : '') +
      pendingPanel([{ node: faq, kind: 'faqs' }]) +
      menu('newFaq', '和 Agent 继续梳理')
    )
  }
  function blankPanel(title, copy, links) {
    return '<h1>' + esc(title) + '</h1>' + hint(copy) + links
  }
  function documentTitle() {
    const list = p.docs || []
    const total = Book.walk(p).filter(
      ({ node, kind }) => kind !== 'docs' && (node.refs?.length || linksTo(p, node).length),
    ).length
    return (
      (total ? menu('refs', '关联资料 (' + total + ')', '', 'snb-act-btn is-doc') : '') +
      menu('docs', '关联底稿 (' + (list.length + 1) + ')', '', 'snb-act-btn is-doc')
    )
  }
  function renderProject(orgs) {
    const { tabs, selected, sections } = points(p)
    const code = p.code || String(data().projects.indexOf(p) + 1).padStart(2, '0')
    const kicker = [p.group || p.company || '项目经历', code].join(' · ')
    const tools = documentTitle()
    const lead =
      (s && e.main && s.focus
        ? '<div class="wb-study-focus"><b>本场复习重点</b>' + lines(s.focus) + '</div>'
        : '') +
      (e?.gap || p.gap
        ? hint('待讨论 · ' + esc([p.gap, e?.gap].filter(Boolean).join(' / ')))
        : '') +
      (selected?.overview ? '<div class="overview">' + lines(selected.overview) + '</div>' : '')
    const view = W.build(
      orgs,
      p.id,
      { title: p.title, kicker, sections },
      { tools, lead, body, edit, actionsFor: organic, followup },
    )
    const paneNav =
      tabs.length > 1
        ? '<div class="tabs-wrap"><div class="wb-tabs">' +
          tabs
            .map((t) => menu('stage', t.label, t.id, 'tab-btn' + (t === selected ? ' chosen' : '')))
            .join('') +
          '</div></div>'
        : ''
    const top =
      '<div class="top-meta"><span class="kicker">' +
      esc(kicker) +
      '</span><div class="wb-meta-actions">' +
      tools +
      menu('more', '更多') +
      '</div></div>' +
      '<div class="title-row"><h1>' +
      esc(p.title) +
      '<button class="wb-info" aria-label="查看时间与项目归属" data-read="info">' +
      W.ICO_INFO +
      '</button></h1></div>'
    const pending =
      pendingPanel([...Book.walk(p), ...Book.walk(e || {}, ['followups'])]) + pendingFields(p)
    const switcher = s
      ? '<div class="wb-session-tabs">' +
        ['card', 'practice', 'review']
          .map((k, i) =>
            btn(
              'tab',
              ['项目复盘', '追问练习', '复习提词'][i],
              k === tab ? 'wb-action chosen' : 'wb-action',
              '',
              idAttr(k),
            ),
          )
          .join('') +
        action('coach', 'AI 陪练') +
        action('export', '导出复习页') +
        '</div>'
      : ''
    const compact = !p.sections?.length && !p.tabs?.length
    const bottom =
      '<div class="wb-bottom">' +
      (s
        ? action('coachProject', '和 Agent 继续复盘') + action('manageProject', '调整本场项目')
        : action('refine', '和 Agent 继续梳理') + action('reuse', '用它准备新面试')) +
      menu('original', '查看项目原文') +
      menu('fields', '手动修改') +
      '</div>'
    const brief = compact ? '<div class="wb-original">' + lines(p.source) + '</div>' : ''
    const oldFields = compact
      ? []
      : N.fields.filter(
          ([k]) => p[k] && !Book.walk(p).some(({ node }) => Book.text(node).includes(p[k])),
        )
    const legacy = oldFields.length
      ? '<details class="wb-legacy"><summary>已有的项目提词</summary>' +
        oldFields.map(([k, t]) => '<strong>' + t + '</strong>' + lines(p[k])).join('') +
        '</details>'
      : ''
    const reading =
      pending +
      brief +
      paneNav +
      view.text +
      legacy +
      bottom +
      (!s ? related() : s.recap ? '<h2>面后复盘</h2>' + lines(s.recap) : '')
    const content =
      s && tab === 'practice'
        ? practice(s, p, e)
        : s && tab === 'review'
          ? reviewPage(s, p, e)
          : reading
    return { tree: view.tree, html: top + switcher + content }
  }
  function related() {
    const list = data().sessions.filter((item) => N.byId(item.entries, p.id))
    return list.length
      ? '<h2>相关面试</h2>' +
          list
            .map(
              (t) =>
                '<div class="related">' +
                btn('visit', esc(t.title), 'wb-action', '', idAttr(t.id)) +
                (t.recap ? lines(t.recap) : '') +
                answerHistory(N.byId(t.entries, p.id)) +
                '</div>',
            )
            .join('')
      : ''
  }
  function mount(scroll) {
    savePlace()
    const target = requested || {}
    requested = null
    const orgs = catalog()
    index = Book.index(data())
    s = page === 'session' ? current() : null
    e = s ? active() : null
    faq = page === 'faq' ? N.byId(data().faqs || [], faqId) || data().faqs?.[0] : null
    if (page === 'library' && !card(libId)) libId = data().projects[0]?.id || ''
    p = page === 'library' ? card(libId) : e ? card(e.id) : null
    const follow = target.question ? N.byId(e?.followups || [], target.question) : null
    const ref = follow?.at || target.ref
    if (lastOrigin && lastOrigin.demo !== !!demo) lastOrigin = null
    const viewKey = [demo ? 'demo' : 'real', page, s?.id, p?.id, faq?.id, tab].join(':')
    if (ref && p) stage = index.byPath.get(p.id + '/' + ref)?.stage || ''
    else if ('stage' in target) stage = target.stage
    else if (!liveKey.startsWith(viewKey + ':')) stage = ''
    const view =
      page === 'new'
        ? {
            tree: orgs.length
              ? W.build(orgs, '', null, {}).tree
              : '<div class="wb-subtitle">示例导读 · 虚构项目</div>' +
                btn('demo', '01　顺着主线看项目', 'wb-index') +
                btn('demo', '02　打开 3.2 核对数字', 'wb-index', '', idAttr('numbers')) +
                btn('demo', '03　回到一面看追问', 'wb-index', '', idAttr('question')),
            html: conversationHome(),
          }
        : p
          ? renderProject(orgs)
          : {
              tree: '',
              html:
                page === 'faq'
                  ? renderFAQ()
                  : s
                    ? emptySession(s)
                    : blankPanel(
                        '工作总表',
                        '没有面试也能先积累经历。把这段话发给你常用的 Agent。',
                        openerBody(openers.experience),
                      ),
            }
    liveKey = viewKey + ':' + stage

    const back =
      lastOrigin &&
      (lastOrigin.title !== currentLabel() || lastOrigin.tab !== tab || lastOrigin.page !== page)
        ? menu('return', '← 返回' + lastOrigin.title, '', 'wb-return')
        : ''
    root.innerHTML =
      '<div id="wb"><div class="app-shell" id="app-shell">' +
      $('sidebar-template').innerHTML +
      '<div class="main-wrap" id="main-wrap"><article class="page with-study-tools" id="app">' +
      menu('mobile', '☰ 目录', '', 'wb-mobile') +
      back +
      view.html +
      '</article></div></div></div>'
    inSidebar(orgs, view.tree)
    W.bind()
    if (!ref) recall(locations.get(liveKey))
    const currentRow = $('sb-nav').querySelector('.nav-item.is-active, .wb-index.chosen')
    if (currentRow) {
      const nav = $('sb-nav'),
        r = currentRow.getBoundingClientRect(),
        n = nav.getBoundingClientRect()
      if (r.bottom > n.bottom || r.top < n.top) nav.scrollTop += r.top - n.top - 40
    }
    if (ref && p) refocus(ref, follow)
    address(ref, follow)
    $('app').addEventListener('click', (ev) => {
      const leaf = ev.target.closest('.leaf-btn')?.closest('.leaf')
      if (leaf) address(leaf.classList.contains('is-open') ? leaf.dataset.node : '')
      const row = ev.target.closest('[data-jump-sec]')
      if (row)
        address(
          $('app').querySelector('[data-sec-anchor="' + row.dataset.jumpSec + '"]')?.dataset.node,
        )
      if (ev.target.closest('[data-scroll-top]')) address()
    })
    if (target.docs) showDocs()
  }
  function panel(title, html, inner = false) {
    if (inner && dlg.open && $('wb-panel')) {
      stack.push({
        title: $('dialogName').textContent,
        html: $('wb-panel').innerHTML,
        scroll: dlg.scrollTop,
        query: $('finder')?.value,
      })
    } else stack.length = 0
    modal(
      title,
      '<div id="wb-panel">' + (stack.length ? menu('back', '← 返回上一层') : '') + html + '</div>',
      true,
    )
    dlg.classList.add('wb-drawer')
  }
  function showDoc(key) {
    const dest = index.byPath.get(key)
    if (!dest) return
    const r = dest.node
    const table = r.table
      ? '<div class="tbl-wrap"><table>' +
        r.table
          .map(
            (row, i) =>
              '<tr>' +
              row
                .map((cell) => (i ? '<td>' + esc(cell) + '</td>' : '<th>' + esc(cell) + '</th>'))
                .join('') +
              '</tr>',
          )
          .join('') +
        '</table></div>'
      : ''
    panel(
      r.title,
      hint(esc(dest.p.title)) +
        md(r.body) +
        table +
        (r.file
          ? shared && !demo
            ? menu('originalFile', '查看原件副本', key, 'wb-link')
            : hint('原件保存在原设备的材料箱中。')
          : '') +
        menu('edit', '修改记录', key),
      true,
    )
  }
  async function originalFile(key) {
    const { node } = index.byPath.get(key)
    const files = (await request('/materials')).files
    const file = N.byId(files, node.file)
    if (!file) throw Error('材料箱中找不到该副本，已记录的文字仍然保留。')
    const result = await fetch('/original?id=' + encodeURIComponent(file.id), {
      headers: { 'X-Notes-Key': sessionKey },
      cache: 'no-store',
      redirect: 'error',
    })
    if (!result.ok) throw Error('原件副本不可用。')
    const blob = await result.blob()
    const ext = file.name.split('.').pop().toLowerCase()
    const imageType = { png: 'png', jpg: 'jpeg', jpeg: 'jpeg', webp: 'webp' }[ext]
    if (imageType && typeof imageType === 'string') {
      const url = URL.createObjectURL(blob.slice(0, blob.size, 'image/' + imageType))
      panel(file.name, '<img class="wb-image" alt="关联原图" src="' + url + '">', true)
      dlg.addEventListener('close', () => URL.revokeObjectURL(url), { once: true })
    } else download(file.name, blob, 'application/octet-stream')
  }
  const rowLink = (act, title, id, desc = '') =>
    '<button class="wb-list" data-read="' +
    act +
    '" data-id="' +
    esc(id) +
    '"><b>' +
    esc(title) +
    '</b><small>' +
    esc(desc) +
    '</small></button>'
  function showDocs() {
    panel(
      '关联底稿',
      rowLink('original', '项目原文', '', N.shorten(p.source, 80)) +
        (p.docs || [])
          .map((d) => rowLink('doc', d.title, path(d), N.shorten(d.body || '查看材料')))
          .join(''),
    )
  }
  function targetLinks(uses) {
    return uses
      .map((u) =>
        u.faq
          ? rowLink('faq', u.faq.title, u.faq.id, '常见问题')
          : u.s
            ? rowLink('question', u.q.q, JSON.stringify([u.s.id, u.e.id, u.q.id]), u.s.title)
            : rowLink('goto', label(u.node), pathOf(u.p, u.node), u.p.title),
      )
      .join('')
  }
  function peek(key) {
    const row = index.byPath.get(key)
    if (!row) return
    if (row.kind === 'docs') return showDoc(key)
    const r = row.node
    panel(
      label(r),
      hint(esc(row.p.title)) +
        '<div class="wb-prose">' +
        body(r, row.p) +
        '</div>' +
        refs([...(r.sources || []), ...(r.refs || [])], row.p) +
        footer(menu('goto', '定位到项目原文 →', key, 'wb-link')),
      true,
    )
  }
  function searchRecords() {
    const rows = []
    const add = (title, sub, more, act, id, weight = 0) =>
      rows.push({ title, sub, more, act, id, weight })
    for (const session of data().sessions)
      for (const en of session.entries) {
        const x = card(en.id),
          name = session.title + ' · ' + x.title
        for (const q of en.followups || [])
          add(
            q.q,
            name,
            q.a || q.gap || '',
            'question',
            JSON.stringify([session.id, x.id, q.id]),
            s === session ? 8 : 0,
          )
        for (const h of en.history)
          add(h.q, name, h.a, 'history', JSON.stringify([session.id, x.id]), s === session ? 4 : 0)
        for (const q of en.questions)
          add(
            q,
            name,
            '',
            'practiceAt',
            JSON.stringify([session.id, x.id, q]),
            s === session ? 5 : 0,
          )
        if (session.recap || session.focus)
          add(
            session.title,
            x.title,
            session.recap + ' ' + session.focus,
            'visitEntry',
            JSON.stringify([session.id, x.id]),
          )
      }
    for (const item of data().faqs || [])
      add(item.title, '常见问题', Book.text(item), 'faq', item.id)
    for (const x of data().projects) {
      const company = [x.company, x.group].filter(Boolean).join(' · ')
      add(
        x.title,
        company,
        [x.source, ...N.fields.map(([k]) => x[k]), x.gap].join(' '),
        'project',
        x.id,
      )
      for (const { node: r, kind } of Book.walk(x)) {
        add(
          label(r),
          x.title + ' · ' + (r.cue || r.goal || r.label || '原文'),
          Book.text(r),
          kind === 'docs' ? 'doc' : 'goto',
          pathOf(x, r),
          x === p ? 2 : 0,
        )
      }
    }
    return rows
  }
  function openSearch(query = '') {
    panel(
      '搜项目、数字或问法',
      '<input type="search" id="finder" aria-label="搜索项目、数字或问法" placeholder="输入一段原话、一个数字或面试官的问题"><div id="wb-hits"></div>',
    )
    const rows = searchRecords()
    const box = $('finder')
    box.value = query
    function update() {
      const normalize = (t) => W.normalizeSearch(t).replace(/[，。、？！?：,:；;！“”「」]/g, '')
      const term = normalize(box.value)
      const hits = rows
        .map((r) => {
          const t = normalize(r.title),
            all = normalize([r.title, r.sub, r.more].join(' '))
          const score = !term
            ? 1
            : t === term
              ? 100
              : t.includes(term)
                ? 70
                : all.includes(term)
                  ? 50
                  : term.length >= 3 && [...term].every((c) => all.includes(c))
                    ? 12
                    : 0
          return { ...r, score: score ? score + r.weight : 0 }
        })
        .filter((h) => h.score)
        .sort((a, b) => b.score - a.score)
      $('wb-hits').innerHTML =
        hits
          .slice(0, 80)
          .map((h) => rowLink(h.act, h.title, h.id, h.sub))
          .join('') || hint('没有匹配内容。可以改搜项目里的一个词或数字。')
    }
    box.oninput = update
    box.onkeydown = (event) => {
      if (event.key === 'Enter' && !event.isComposing) $('wb-hits').querySelector('button')?.click()
    }
    box.focus()
    update()
  }
  let editing = null
  function pendingPanel(rows) {
    const props = rows.filter((x) => Object.keys(x.node.pending || {}).length)
    if (!props.length) return ''
    return (
      '<details class="wb-pending"><summary>有 ' +
      props.length +
      ' 处修改建议，原文保留</summary>' +
      props
        .map(({ node: r, kind }) =>
          menu('suggest', label(r), JSON.stringify([kind, r.id]), 'wb-link'),
        )
        .join('') +
      '</details>'
    )
  }
  function editable(kind, id) {
    if (kind === 'faqs') return N.byId(data().faqs, id)
    if (kind === 'followups') return N.byId(e.followups, id)
    return index.byPath.get(p.id + '/' + id)?.node
  }
  function compare(value) {
    const [kind, id] = JSON.parse(value),
      r = editable(kind, id)
    editing = r
    const show = (v) => lines(typeof v === 'string' ? v : JSON.stringify(v || '', null, 2))
    modal(
      '核对建议 · ' + label(r),
      Object.entries(r.pending || {})
        .map(
          ([k, v]) =>
            '<h3>' +
            esc(Book.fields[k] || k) +
            '</h3>' +
            hint('现有原文') +
            show(r[k]) +
            hint('修改建议') +
            show(v),
        )
        .join('') + footer(menu('keep', '全部保留原文') + menu('accept', '采用这组建议')),
    )
  }
  function checkChanges(change, undo) {
    change()
    try {
      Book.validate(data())
    } catch (err) {
      undo()
      error('校验没有通过。请核对正文中 [[词|键]] 与词旁解释、引用和标题。')
      return
    }
    persist()
    render(false)
  }
  function editNode(row, kind) {
    editing = row
    const keys =
      kind === 'faqs'
        ? ['category', 'title', 'cue', 'body']
        : kind === 'followups'
          ? ['q', 'a', 'gap']
          : kind === 'sections' || kind === 'tabs'
            ? ['label', 'overview']
            : row.children?.length
              ? ['num', 'title', 'goal']
              : kind === 'docs'
                ? ['title', 'body']
                : ['title', 'cue', 'body']
    const controls = keys
      .map((k) =>
        block(
          Book.fields[k],
          k === 'body' || k === 'a' || k === 'overview' || k === 'goal'
            ? area('node-' + k, row[k] || '', '', 6)
            : input('node-' + k, row[k] || ''),
        ),
      )
      .join('')
    const hints = Object.keys(row.hints || {})
      .map((k, i) => block('词旁解释 · ' + esc(k), area('hint-' + i, row.hints[k], '', 2)))
      .join('')
    modal(
      '修改这一段',
      controls +
        hints +
        hint('只改当前段落。保留词旁标记和引用编号，其他场次会看到更新后的原文。') +
        footer(btn('close', '取消', 'secondary') + menu('save', '保存修改', '', 'primary')),
      true,
    )
    editor = keys
  }
  function saveNode() {
    const next = {},
      r = editing,
      old = { ...r }
    for (const k of editor) {
      const val = $('node-' + k).value
      if (['title', 'label', 'q'].includes(k) && !val.trim()) return error('请保留标题。')
      if ((r[k] || '') !== val) next[k] = val
    }
    if (r.hints) {
      const pairs = Object.keys(r.hints).map((k, i) => [k, $('hint-' + i).value])
      if (pairs.some(([k, v]) => r.hints[k] !== v)) next.hints = Object.fromEntries(pairs)
    }
    const combined = { ...r, ...next }
    if (
      combined.body !== undefined &&
      !combined.body.trim() &&
      !combined.refs?.length &&
      !combined.table &&
      !combined.file
    )
      return error('请保留正文或来源引用。')
    if (
      combined.overview !== undefined &&
      !combined.overview.trim() &&
      !combined.items?.length &&
      !combined.pillars?.length &&
      !combined.sections?.length
    )
      return error('请保留章节总述。')
    next.protected = [...new Set([...(r.protected || []), ...Object.keys(next)])]
    checkChanges(
      () => Object.assign(r, next),
      () => {
        for (const k of Object.keys(next)) delete r[k]
        Object.assign(r, old)
      },
    )
  }
  function menuMore() {
    const fields = action('editSource', '编辑项目名称与原文')
    modal(
      '项目与资料',
      (s
        ? action('manageProject', '管理当前项目') +
          action('editSession', '岗位与投递材料') +
          action('export', '导出复习页')
        : fields) +
        menu('fields', '修改原有提词') +
        menu('group', '调整目录归属') +
        (s
          ? action('coachProject', '和 Agent 复盘项目')
          : action('refine', '和 Agent 继续梳理') +
            action('reuse', '用它准备新面试') +
            action('deleteProject', '删除这份经历')) +
        footer(action('help', '使用说明') + action('close', '关闭')),
    )
  }
  function command(act, id) {
    switch (act) {
      case 'mobile':
        $('wb').classList.toggle('show-dir')
        return
      case 'back': {
        const prev = stack.pop()
        if (prev.query !== undefined) return openSearch(prev.query)
        $('dialogName').textContent = prev.title
        $('wb-panel').innerHTML = prev.html
        dlg.scrollTop = prev.scroll
        return
      }
      case 'company': {
        const co = catalog().find((c) => c.id === id)
        if (co) projectGo(co.groups[0].cards[0].id)
        return
      }
      case 'stage':
        requested = { stage: id }
        render()
        return
      case 'project':
        return projectGo(id)
      case 'faq':
        if (dlg.open) rememberOrigin()
        return go({ faq: id })
      case 'question':
        if (dlg.open) rememberOrigin()
        return visitQuestion(...JSON.parse(id))
      case 'return':
        return backToOrigin()
      case 'goto': {
        if (dlg.open || tab === 'review') rememberOrigin()
        const row = index.byPath.get(id)
        if (row) {
          if (row.kind === 'docs') return showDoc(row.path)
          projectGo(row.p.id, row.node.id)
        }
        return
      }
      case 'resume':
        return panel('参考简历 · ' + s.title, lines(s.resume))
      case 'info':
        return panel(
          p.title,
          lines([p.company, p.period, p.group, p.subgroup].filter(Boolean).join(' · ')) +
            lines(p.role || '职责请参阅项目正文。') +
            menu('group', '调整目录归属'),
        )
      case 'more':
        return menuMore()
      case 'docs':
        return showDocs()
      case 'doc':
        return showDoc(id)
      case 'originalFile':
        return originalFile(id).catch((err) => error(err.message))
      case 'original':
        return panel(
          '项目原文',
          lines(p.source) + (!s ? action('editSource', '编辑原文与标题') : ''),
          true,
        )
      case 'refs':
        return panel(
          '关联资料',
          Book.walk(p)
            .filter((r) => r.kind !== 'docs')
            .map(({ node: r }) => {
              const content = refs(r.refs, p) + targetLinks(linksTo(p, r))
              return content ? '<h3>' + esc(label(r)) + '</h3>' + content : ''
            })
            .join(''),
        )
      case 'uses':
        return panel('引用这段原文的位置', targetLinks(index.uses.get(id) || []), true)
      case 'peek':
        return peek(id)
      case 'practice':
        return chooseQuestion(N.byId(e.followups, id).q)
      case 'history':
      case 'visitEntry':
      case 'practiceAt': {
        const [sid, key, q] = JSON.parse(id)
        go({ session: sid, project: key })
        if (q) return chooseQuestion(q)
        if (act === 'history') return panel('练习记录', answerHistory(active()))
        return
      }
      case 'newFaq':
        return openerDialog({
          title: '常见问题与个人判断',
          text: '请结合我的经历，帮我梳理一个跨岗位也能用的判断。先问清我的想法，再把确认的答法放进面试手记的常见问题，引用具体项目原文。',
        })
      case 'editFaq':
        return editNode(faq, 'faqs')
      case 'editQuestion':
        return editNode(N.byId(e.followups, id), 'followups')
      case 'edit': {
        const row = index.byPath.get(id)
        return editNode(row.node, row.kind)
      }
      case 'save':
        return saveNode()
      case 'suggest':
        return compare(id)
      case 'accept':
      case 'keep': {
        const r = editing,
          old = { ...r }
        return checkChanges(
          () => {
            if (act === 'accept') Object.assign(r, r.pending)
            delete r.pending
          },
          () => {
            Object.assign(r, old)
          },
        )
      }
      case 'fields': {
        modal(
          '修改项目提词',
          N.fields.map(([k, l, ph]) => block(l, area('legacy-' + k, p[k], ph, 2))).join('') +
            block('待核对', area('legacy-gap', p.gap || '', '', 2)) +
            hint(shareHint(p)) +
            footer(menu('saveFields', '保存修改', '', 'primary')),
          true,
        )
        return
      }
      case 'saveFields': {
        for (const key of [...N.fields.map((row) => row[0]), 'gap']) {
          const val = $('legacy-' + key).value
          if ((p[key] || '') !== val) {
            p[key] = val
            p.protected = [...new Set([...(p.protected || []), key])]
          }
        }
        persist()
        render(false)
        return
      }
      case 'group':
        return modal(
          '目录归属',
          Book.meta.map((k) => block(Book.fields[k], input('meta-' + k, p[k] || ''))).join('') +
            footer(menu('saveGroup', '保存', '', 'primary')),
        )
      case 'saveGroup':
        for (const key of Book.meta) p[key] = value('meta-' + key)
        persist()
        render(false)
        return
    }
  }
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('button')
    if ($('wb')?.classList.contains('show-dir') && !ev.target.closest('.sidebar')) {
      $('wb').classList.remove('show-dir')
      return
    }
    if (!el) return
    if (el.dataset.cardId) return projectGo(el.dataset.cardId)
    if (el.id === 'mode-faq') return go({ faq: 'current' })
    if (el.id === 'mode-cards') return go({ project: libId })
    if (el.dataset.hintScope) {
      const r = index.byPath.get(el.dataset.hintScope)
      const key = el.dataset.hintKey
      if (r) panel(key, md(r.node.hints[key]), true)
      return
    }
    if (el.dataset.read) command(el.dataset.read, el.dataset.id)
  })
  document.addEventListener('keydown', (event) => {
    if (!$('wb') || event.isComposing) return
    if (event.key === 'Escape' && dlg.open) {
      event.preventDefault()
      dlg.close()
      return
    }
    if (
      !dlg.open &&
      !event.target.matches('input,textarea,select') &&
      (event.key === '/' || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k'))
    ) {
      event.preventDefault()
      openSearch()
    }
  })
  function initial(params) {
    if (params.get('faq')) {
      faqId = params.get('faq')
      page = 'faq'
    }
    const [projectId, question] = (params.get('ask') || params.get('entry') || '').split('/')
    if (projectId && page === 'session' && N.byId(current()?.entries || [], projectId))
      pid = projectId
    requested = { ref: params.get('ref') || '', question }
  }
  function leave() {
    savePlace()
    if (liveKey && (shared || demo)) {
      try {
        window.history.replaceState(null, '', shared ? '#key=' + sessionKey : location.pathname)
      } catch {}
    }
    liveKey = ''
    lastOrigin = null
  }
  function reset() {
    liveKey = ''
    lastOrigin = null
    stage = ''
    faqId = ''
    locations.clear()
    stack.length = 0
  }

  return { mount, initial, leave, openSearch, go, reset }
})()
