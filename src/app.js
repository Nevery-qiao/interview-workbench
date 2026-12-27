const N = Notes,
  $ = (id) => document.getElementById(id)
const root = $('root'),
  dlg = $('dialog'),
  key = 'interview-notes.v1'
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const paths = {
  book: 'M4 3h13a2 2 0 0 1 2 2v16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M3 18q0-2 2-2h14M8 7h7M8 10h5',
  archive: 'M3 4h18v5H3zM5 9v11h14V9m-9 4h4',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2.3c-1.3 1-2 1-2 2.7m0 3h.01',
  right: 'M4 12h16m-7-7 7 7-7 7',
  left: 'M20 12H4m7-7-7 7 7 7',
  down: 'M6 9l6 6 6-6',
  up: 'M5 12v7h14v-7M12 15V3M7 8l5-5 5 5',
  file: 'M5 3h10l4 4v14H5zM14 3v5h5M8 12h8m-8 4h6',
  save: 'M4 15v5h16v-5m-8 0V3m-5 7 5 5 5-5',
  safe: 'M12 2 4 5v6q0 6 8 11 8-5 8-11V5zM8 11l3 3 5-5',
  play: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M10 8l6 4-6 4z',
  plus: 'M5 12h14M12 5v14',
  close: 'M6 6l12 12M6 18 18 6',
  star: 'M12 2l2.9 6.6 7.1.9-5.3 5 1.4 7-6.1-3.6-6.1 3.6 1.4-7-5.3-5 7.1-.9z',
  magic: 'M10 3q0 8-8 8 8 0 8 9 0-9 8-9-8 0-8-8zM19 2v6m-3-3h6M18 16v5m-2.5-2.5h5',
  pen: 'M4 20l4-1 12-12-4-4L4 15zM13 6l4 4M12 20h8',
  check: 'M4 12l5 5L20 6',
  copy: 'M9 9h11v12H9zM5 15H3V3h11v2',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  folder: 'M3 6q0-2 2-2h5l2 3h9v12H3z',
  chat: 'M4 4h16v13H9l-5 4V4zm4 5h8m-8 4h5',
}
const icon = (name, size = 17) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[name] +
  '"/></svg>'
const btn = (action, text, cls = '', ic = '', extra = '') =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  action +
  '" ' +
  extra +
  '>' +
  (ic ? icon(ic) : '') +
  text +
  '</button>'
const idAttr = (id) => 'data-id="' + esc(id) + '"'
const go = (action, label) => btn(action, label + icon('right'), 'primary')
const hint = (text) => '<p class="muted">' + text + '</p>'
const lines = (text) => '<p class="line">' + esc(text) + '</p>'
const tag = (text) => '<span class="tag">' + esc(text) + '</span>'
const input = (id, value, ph = '') =>
  '<input id="' +
  id +
  '" value="' +
  esc(value) +
  '" placeholder="' +
  esc(ph) +
  '" autocomplete="off">'
const area = (id, value, ph = '', rows = 4, attrs = '') =>
  '<textarea id="' +
  id +
  '" rows="' +
  rows +
  '" placeholder="' +
  esc(ph) +
  '" ' +
  attrs +
  '>' +
  esc(value) +
  '</textarea>'
const file = (id, accept, label) =>
  '<label class="pick">' +
  icon('up', 15) +
  label +
  '<input type="file" id="' +
  id +
  '" accept="' +
  accept +
  '"></label>'
const block = (label, body) => '<label class="block"><span>' + label + '</span>' + body + '</label>'
const footer = (content) => '<div class="actions">' + content + '</div>'
const logo =
  '<svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="33" height="34" rx="9" fill="#175844"/><path d="M10 10h16a3 3 0 0 1 3 3v17H14a4 4 0 0 1-4-4z" fill="#fffbed"/><path d="M11 27q0-2 3-2h15" stroke="#175844" fill="none" stroke-width="2"/><path d="M21 8v11l3-2 3 2V8" fill="#ffb346"/></svg>'
let db = N.empty(),
  demo = null,
  broken = false,
  unsaved = false,
  conflict = false,
  original = null,
  toastTimer
if (!shared)
  try {
    original = localStorage.getItem(key)
    if (original) db = N.backup(original)
    else {
      localStorage.setItem(key, JSON.stringify(db))
      original = JSON.stringify(db)
    }
  } catch {
    broken = Boolean(original)
    unsaved = true
  }
let selfMode = false
let page = db.active ? 'session' : db.projects.length ? 'library' : 'new',
  tab = 'card',
  pid = '',
  libId = '',
  previous = null
const data = () => demo || db
const current = () => N.byId(data().sessions, data().active)
const card = (id) => N.byId(data().projects, id)
const active = () => N.byId(current().entries, pid) || N.ordered(current())[0]
const project = () => card(active()?.id)
function banner() {
  $('notice').innerHTML =
    (demo
      ? '<div class="banner demo">正在体验虚构示例，退出后会丢弃示例改动。' +
        btn('exit', '退出示例', 'link', 'close') +
        '</div>'
      : '') +
    (!demo && (broken || unsaved || conflict)
      ? '<div class="banner error">' +
        (conflict
          ? '另一个页面更新了记录。当前页暂停保存，请先导出本页备份，再刷新页面。'
          : broken
            ? '原记录无法读取，已暂停覆盖。请先备份原始数据。'
            : '浏览器没有保存成功。请先导出备份，避免关闭页面后丢失。') +
        btn('data', '数据管理', 'link') +
        '</div>'
      : '')
}
function persist() {
  if (demo || broken || conflict) return
  if (shared) return saveShared()
  try {
    if (localStorage.getItem(key) !== original) {
      conflict = true
      banner()
      return
    }
    const raw = JSON.stringify(db)
    localStorage.setItem(key, raw)
    original = raw
    unsaved = false
  } catch {
    unsaved = true
  }
  banner()
  if ($('status')) $('status').textContent = unsaved || conflict ? '待备份' : '已自动保存'
}
window.addEventListener('storage', (ev) => {
  if (!shared && (ev.key === key || ev.key === null) && ev.newValue !== original) {
    conflict = true
    banner()
  }
})
function toast(text) {
  clearTimeout(toastTimer)
  $('toast').textContent = text
  $('toast').className = 'show'
  toastTimer = setTimeout(() => ($('toast').className = ''), 3000)
}
dlg.addEventListener('close', () => {
  if (!dlg.open) dlg.replaceChildren()
})
function modal(title, body, wide = false) {
  dlg.className = wide ? 'wide' : ''
  dlg.innerHTML =
    '<div class="modal-head"><h2 id="dialogName">' +
    esc(title) +
    '</h2>' +
    btn('close', '', 'mini', 'close', 'aria-label="关闭"') +
    '</div><div class="modal-body">' +
    body +
    '<p class="error-msg" id="err" role="alert"></p></div>'
  if (!dlg.open) dlg.showModal()
  dlg.scrollTop = 0
}
function error(msg) {
  const node = dlg.open ? $('err') : $('formError')
  if (node) {
    node.className = 'error-msg'
    node.textContent = msg
    node.scrollIntoView({ block: 'nearest' })
  } else toast(msg)
}
function render(scroll = true) {
  if (page !== 'session' || tab !== 'practice') selfMode = false
  if (dlg.open) dlg.close()
  if (page === 'session' && !current()) page = 'new'
  const reading = ['library', 'faq', 'session', 'new'].includes(page)
  document.body.classList.toggle('reading', reading)
  $('bar').hidden = reading
  if (reading) {
    $('bar').innerHTML = ''
    banner()
    Reader.mount(scroll)
    return
  }
  Reader.leave()
  const item = (action, label, on) =>
    btn(action, label, 'nav' + (on ? ' selected' : ''), '', on ? 'aria-current="page"' : '')
  $('bar').innerHTML =
    '<div class="wrap top">' +
    btn('start', logo + '面试手记', 'brand') +
    '<nav>' +
    (!demo ? item('start', '首页', page === 'new') : '') +
    item('interviews', '面试备战', page === 'manual' || page === 'session') +
    item('library', '经历库', page === 'library') +
    (shared && !demo ? item('materials', '材料箱', page === 'materials') : '') +
    '</nav><div class="utils">' +
    (!demo
      ? btn(
          'guide',
          shared ? '<span id="connection">本机资料库</span>' : '连接 Agent',
          'plain guide',
          'magic',
        )
      : '') +
    btn('data', '数据管理', 'plain', 'archive') +
    btn('help', '使用帮助', 'plain', 'help') +
    '</div></div>'
  banner()
  root.innerHTML = page === 'materials' ? materialsPage() : manualPage()
  if (scroll) window.scrollTo(0, 0)
  if (page === 'materials') fetchMaterials().catch((err) => toast(err.message))
}
function manualPage() {
  const d = data().draft,
    again = data().sessions.length > 0
  const selection = data()
    .projects.map(
      (p) =>
        '<label class="option"><input name="picked" type="checkbox" value="' +
        p.id +
        '" ' +
        (d.selected.includes(p.id) ? 'checked' : '') +
        '><span>' +
        esc(p.title) +
        '</span></label>',
    )
    .join('')
  return (
    '<div class="wrap start manual">' +
    btn('start', '返回首页', 'link', 'left') +
    '<div class="workhead"><h1>手动准备面试</h1><div class="buttons">' +
    (again ? btn('home', '返回当前场次', 'plain', 'folder') : '') +
    (!demo ? btn('new', '改用 Agent', 'secondary', 'chat') : '') +
    '</div></div>' +
    '<div class="paper startform">' +
    '<div class="cols"><section><h2><span class="number">01</span>你在面试什么岗位？</h2>' +
    block(
      '目标岗位（可自动识别）',
      input('title', d.title || N.jobTitle(d.jd), '直接粘贴下方 JD，或手动填写'),
    ) +
    block(
      '岗位描述（JD）',
      area('jd', d.jd, '粘贴招聘信息，或写几条最重要的职责。\n没有完整 JD 也可以开始。', 5),
    ) +
    '</section><section><h2><span class="number">02</span>你有什么相关经历？</h2>' +
    (selection
      ? '<details class="picked" open><summary>从经历库复用</summary><span class="sub">只填 JD 时，自动从全部已有经历中挑选重点。</span><div>' +
        selection +
        '</div></details>'
      : '') +
    '<div class="row"><label for="resume">' +
    (selection ? '补充新项目（选填）' : '简历或项目片段（选填）') +
    '</label>' +
    file('txt', '.txt,.md,text/plain,text/markdown', '导入文本') +
    '</div>' +
    area(
      'resume',
      d.resume,
      '粘贴简历，或先写一句你做过的事。\n\n例如，负责校园二手书平台的搜索改版，改善了同学们找书的体验。',
      selection ? 4 : 9,
    ) +
    '<div class="sub" id="segments">' +
    segments(d.resume) +
    '</div></section></div>' +
    '<p class="error-msg" id="formError" role="alert"></p><div class="formbottom"><span>' +
    icon('safe', 18) +
    (shared
      ? '与 Agent 共用本机资料库，网页不会调用模型。</span>'
      : '内容保存在当前浏览器，网页不会上传资料。</span>') +
    go('create', '开始备战') +
    '</div></div>' +
    '<div class="smallbottom">换了设备或文件位置？' +
    btn('data', '从备份恢复', 'link') +
    '</div></div>'
  )
}
function segments(v) {
  const n = N.split(v).length
  return n > 0
    ? '按空行或项目标题分为 ' + n + ' 段，可在下一步调整。'
    : '多个项目请用空行分开。建议删去姓名、电话等隐私信息。'
}
function emptySession(s) {
  return (
    '<h1>' +
    esc(s.title) +
    '</h1>' +
    btn('editSession', '编辑岗位', 'link', 'pen') +
    (s.focus ? lines(s.focus) : '') +
    '<h2>岗位描述</h2>' +
    lines(s.jd) +
    '<h2>让 Agent 帮你选项目</h2>' +
    openerBody({
      title: '为这场面试选项目',
      text: pickProjectText(s),
      manual: 'manualAdd',
      fallback: '手动选择或添加',
    })
  )
}
const status = () =>
  '<span class="status" id="status">' +
  (demo
    ? '仅示例可见'
    : unsaved || conflict || broken
      ? '待备份'
      : saving || dirty
        ? '保存中…'
        : '已自动保存') +
  '</span>'
const shareHint = (p) => {
  const n = data().sessions.filter((s) => N.byId(s.entries, p.id)).length
  return n > 1
    ? '这份经历由 ' + n + ' 场面试共用，修改会同步到这些场次。'
    : '项目内容会保留在经历库，下次面试可直接复用。'
}
const quote = (p) =>
  '<details class="quote" open><summary>项目原文</summary>' + lines(p.source) + '</details>'
function practice(s, p, e) {
  const qs = N.questions(s, p, e),
    q = e.current || qs[e.step % qs.length]
  return (
    '<div class="row"><span class="kicker">第 ' +
    (e.history.length + 1) +
    ' 次练习</span>' +
    btn('changeQ', '换一题', 'link', 'right') +
    '</div>' +
    '<h2 class="question">' +
    esc(q) +
    '</h2>' +
    (btn('questionTalk', '和 Agent 练这道题', 'primary', 'chat') +
      '<details id="selfPractice" class="self-practice" ' +
      (e.answer || selfMode ? 'open' : '') +
      '><summary>自己练习 · 手动记录回答</summary>') +
    area(
      'answer',
      e.answer,
      '先试着说一遍，再记下回答要点。保存后根据你的用词继续追问。',
      6,
      'aria-label="我的回答"',
    ) +
    '<div class="row note">' +
    btn('customQ', '自己录入一道问题', 'link', 'plus') +
    '</div>' +
    footer(btn('review', '查看提词', 'secondary', 'book') + go('answer', '保存并追问')) +
    '</details>' +
    '<div class="history"><h3>练习记录 · ' +
    e.history.length +
    '</h3>' +
    answerHistory(e) +
    '</div>'
  )
}
function answerHistory(e) {
  return (
    e.history
      .slice()
      .reverse()
      .map(
        (h, i) =>
          '<details class="record"><summary>' +
          esc(h.q) +
          '</summary>' +
          lines(h.a) +
          btn('removeAnswer', '删除这次记录', 'link danger', '', idAttr(e.history.length - i - 1)) +
          '</details>',
      )
      .join('') || hint('作答后可以在这里回看。')
  )
}
function cues(p) {
  if (p.sections?.length || p.tabs?.length) {
    return (
      '<div class="wb-outline">' +
      Book.walk(p)
        .filter(({ kind }) => kind !== 'docs')
        .map(({ node: r, kind }) => {
          const heading = kind === 'sections' || kind === 'tabs'
          const text = r.cue || r.goal || r.overview
          return (
            '<button data-read="goto" data-id="' +
            esc(p.id + '/' + r.id) +
            '" class="' +
            (heading ? 'outline-head' : 'outline-point') +
            '"><strong>' +
            esc([r.num, r.title || r.label].filter(Boolean).join(' ')) +
            '</strong>' +
            (text ? '<span>' + esc(text) + '</span>' : '') +
            '</button>'
          )
        })
        .join('') +
      '</div>'
    )
  }
  const body = N.fields
    .filter(([k]) => p[k].trim())
    .map(
      ([k, label]) =>
        '<details class="cue"><summary><strong>' +
        label +
        '</strong><span>' +
        esc(N.shorten(p[k], 62)) +
        '</span></summary>' +
        lines(p[k]) +
        '</details>',
    )
    .join('')
  return body || hint('还没有项目提词。可以让 Agent 帮你梳理这段经历。')
}
function reviewPage(s, p, e) {
  const qs = N.questions(s, p, e)
  return (
    (e.main && s.focus ? '<div class="lead">' + lines(s.focus) + '</div>' : '') +
    quote(p) +
    cues(p) +
    (e.gap ? '<p class="gap">待核对 · ' + esc(e.gap) + '</p>' : '') +
    '<h3>可能的追问</h3>' +
    qs.map((q, i) => btn('ask', esc(q) + icon('right', 14), 'ask', '', idAttr(i))).join('') +
    '<h3>练习记录</h3>' +
    answerHistory(e) +
    (s.recap ? '<h3>面后复盘</h3>' + lines(s.recap) : '') +
    footer(
      btn('practice', '查看练习题', 'secondary') + btn('coach', '和 Agent 试讲', 'primary', 'chat'),
    )
  )
}
function sessionList() {
  modal(
    '全部面试',
    data()
      .sessions.map((s) =>
        btn(
          'openSession',
          '<span>' +
            esc(s.title) +
            '</span>' +
            tag(s.id === data().active ? '当前场次' : s.entries.length + ' 个项目'),
          'listbtn',
          '',
          idAttr(s.id),
        ),
      )
      .join('') + footer(btn('new', '新建面试', 'primary', 'plus')),
  )
}
function editSession() {
  const s = current()
  modal(
    '本场面试',
    block('公司、岗位与轮次', input('sTitle', s.title)) +
      block('岗位描述', area('sJd', s.jd)) +
      (s.resume
        ? '<details class="quote"><summary>最初粘贴的材料</summary>' +
          lines(s.resume) +
          '</details>'
        : '') +
      block('本场复习重点', area('focus', s.focus, '这场要讲清楚什么？', 2)) +
      (active()
        ? block('当前项目待核对', area('gap', active().gap, '还有哪句需要确认？', 2))
        : '') +
      footer(
        btn('deleteSession', '删除这场面试', 'plain danger') +
          btn('saveSession', '保存', 'primary'),
      ),
  )
}
function addProject() {
  const other = data().projects.filter((p) => !N.byId(current().entries, p.id))
  modal(
    '添加到本场',
    (other.length
      ? '<h3>复用经历库</h3>' +
        other
          .map((p) => btn('attach', esc(p.title) + icon('plus'), 'listbtn', '', idAttr(p.id)))
          .join('')
      : '') +
      block('记录新项目', area('source', '', '粘贴或写下一段经历')) +
      footer(btn('insert', '添加项目', 'primary', 'plus')),
  )
}
function sourceDialog(manage) {
  const p = manage ? project() : card(libId)
  modal(
    '编辑项目',
    hint(shareHint(p)) +
      block('项目名称', input('pTitle', p.title)) +
      block('项目原文', area('source', p.source, '', 6)) +
      (manage
        ? '<label class="option"><input type="checkbox" id="main" ' +
          (active().main ? 'checked' : '') +
          '>列为本场重点复习</label>' +
          hint('至少保留一个重点项目。也可以先把其他项目设为重点。')
        : '') +
      footer(
        (manage && current().entries.length > 1
          ? btn('detach', '从本场移除', 'plain danger')
          : '') + btn('saveSource', '保存', 'primary'),
      ),
  )
}
let mode = 'plan',
  proposed = {},
  share = {}
function coach(kind) {
  const existing = dlg.open && $('reply') ? $('reply').value : ''
  mode = kind
  const s = current(),
    p = project(),
    e = active()
  const shareField = (k, label) =>
    '<label class="option"><input type="checkbox" name="share" value="' +
    k +
    '" ' +
    (share[k] ? 'checked' : '') +
    '>' +
    label +
    '</label>'
  modal(
    'AI 陪练',
    '<p>选一个目标，复制任务到你常用的 AI 对话。聊完发送「带回手记」，把回复贴回这里。</p>' +
      '<div class="seg">' +
      [
        ['plan', '分析岗位'],
        ['project', '梳理项目'],
        ['practice', '模拟面试'],
      ]
        .map(([v, label]) => btn('mode', label, v === mode ? 'primary' : 'plain', '', idAttr(v)))
        .join('') +
      '</div>' +
      '<h3>1　确认要分享的内容</h3>' +
      hint(
        '任务会包含岗位名称和「' +
          esc(p.title) +
          '」的项目原文。请先删掉敏感信息，粘贴到其他工具后由对方处理。',
      ) +
      '<div class="buttons">' +
      (s.jd ? shareField('jd', '岗位描述') : '') +
      shareField('card', '已有提词与项目正文') +
      (e.history.length ? shareField('history', '练习记录') : '') +
      (s.entries.length > 1 ? shareField('others', '本场其他项目原文') : '') +
      '</div>' +
      area(
        'prompt',
        coachPrompt(mode, s, p, e, share, skills),
        '',
        5,
        'aria-label="交给 AI 的任务"',
      ) +
      footer(
        btn('savePrompt', '保存为文本', 'plain', 'save') +
          btn('copy', '复制任务', 'primary', 'copy'),
      ) +
      '<hr><h3>2　带回讨论结果</h3>' +
      area(
        'reply',
        existing,
        '把 AI 按要求输出的结果粘贴到这里。可关闭此窗口，稍后在同一个项目中继续。',
        3,
        'aria-label="AI 回复"',
      ) +
      footer(file('jsonIn', '.txt,.md,.json', '导入回复') + go('preview', '预览结果')),
    true,
  )
}
const owner = (k) =>
  k === 'focus' ? current() : ['gap', 'questions'].includes(k) ? active() : project()
function preview() {
  proposed = N.proposal($('reply').value, current(), project())
  const parts = []
  for (const [k, label] of [
    ...N.fields,
    ['focus', '本场复习重点'],
    ['gap', '本项目待核对'],
    ['questions', '加入本场追问'],
  ]) {
    if (!proposed[k]) continue
    const old = owner(k)[k]
    if (k === 'questions') {
      proposed[k] = proposed[k].filter((q) => !old.includes(q))
      if (!proposed[k].length) continue
    } else if (proposed[k] === old) continue
    const conflict = k !== 'questions' && old.trim()
    parts.push(
      '<div class="proposal"><label class="option"><input type="checkbox" name="decision" value="' +
        k +
        '" ' +
        (conflict ? '' : 'checked') +
        '><strong>' +
        label +
        '</strong>' +
        tag(owner(k) === project() ? '经历库共享' : '仅本场') +
        '</label>' +
        (conflict ? '<div class="old">已有内容 · 默认保留' + lines(old) + '</div>' : '') +
        (k === 'questions'
          ? proposed[k].map((q) => lines(q)).join('')
          : area('v-' + k, proposed[k], '', 3, 'aria-label="' + label + '候选"')) +
        '</div>',
    )
  }
  if (!parts.length) throw Error('这些内容已经存在，未做更改。')
  modal(
    '核对后再保存',
    hint(shareHint(project()) + ' 只采用勾选的内容，可以直接修改候选文字。') +
      parts.join('') +
      footer(btn('close', '取消', 'secondary') + btn('accept', '保存勾选内容', 'primary', 'check')),
    true,
  )
}
function dataModal() {
  if (demo) {
    modal(
      '示例空间',
      hint('示例和真实记录分开。退出示例后可备份或恢复你的资料。') +
        footer(btn('exit', '退出示例', 'primary')),
    )
    return
  }
  modal(
    '数据管理',
    '<h3>' +
      db.sessions.length +
      ' 场面试　' +
      db.projects.length +
      ' 份经历</h3>' +
      hint(
        shared
          ? '这里和 Agent 共用本机经历库。备份和恢复只涉及经历、面试与草稿，材料箱原件副本请单独管理。'
          : '资料只保存在当前浏览器。清理浏览数据、切换浏览器、移动或升级网页文件，都可能看不到之前的记录。请定期导出备份。',
      ) +
      '<div class="well">' +
      btn('backup', '下载完整备份', 'primary', 'save') +
      hint('备份包含个人原文、输入草稿与练习内容，是未加密的 JSON 文件，请妥善保管。') +
      '</div>' +
      (broken ? btn('raw', '下载原始记录', 'secondary') : '') +
      (shared ? '<h3>恢复到本机经历库</h3>' : '<h3>恢复到当前浏览器</h3>') +
      hint('选择以前导出的完整备份，核对数量后再决定是否替换。') +
      file('restore', '.json,application/json', '选择备份文件') +
      (db.sessions.length || db.projects.length || db.draft.resume || db.draft.jd || db.draft.title
        ? '<hr>' + btn('clear', shared ? '清空经历和面试记录' : '清空本机记录', 'plain danger')
        : ''),
  )
}
function help() {
  const edition = demo
    ? '你正在看虚构示例，退出示例后会回到自己的资料。'
    : shared
      ? '你打开的是本机连接版。Agent 写好后，点它返回的链接检阅，或回到这里查看。'
      : '这是免安装版。记录保存在当前浏览器。要让 Agent 直接写入，请使用安装后返回的本机链接。'
  modal(
    '怎样用面试手记',
    hint(edition) +
      (!demo
        ? footer(
            btn('demo', '先看一个完整项目', 'secondary', 'play') +
              btn('guide', shared ? '本机连接说明' : '获取安装指令', 'primary', 'magic'),
          )
        : '') +
      '<h3>第一步　把手头的材料交给 Agent</h3>' +
      '<p>在你本来就在用的对话里说就行。现在没有面试，也可以先存项目。</p>' +
      '<blockquote>把刚才讨论的项目整理进面试手记。先看我做了哪些决定，为什么这么做，哪里不清楚就问我。</blockquote>' +
      '<p>只有简历时，直接把 PDF 发给能够读文件的助手。新对话未必知道你以前聊过什么，需要时把相关材料一并发过去。</p>' +
      '<h3>第二步　打开工作总表，先看主线</h3>' +
      '<p>左边按公司和业务找项目。点「主要工作」，只读标题和提词试着讲一次。再点开某一条，核对过程、自己负责的部分和结果。重点看数字的比较口径。</p>' +
      '<p>试试示例里的 3.2。用 / 或 ⌘K 搜 41%，展开「首次借阅率」旁的问号，点「试点复盘」看分母。按 Esc 回到原处。想修改时，把指针移到段落标题，点「修改」。</p>' +
      '<h3>第三步　拿到面试邀请，再挑重点</h3>' +
      '<blockquote>这是岗位截图和投递简历。帮我选主讲项目，把最可能被问到的问题放在原话旁边，先陪我练一题。</blockquote>' +
      '<p>本场左栏点问题，正文会展开对应段落。练过后记录实际回答。把下次还能用的判断交给 Agent 放到「常见问题」，引用这次的项目原文。</p>' +
      '<h3>保存和找回</h3>' +
      '<p>网页不会替你发送消息。助手的权限和读图能力由你使用的工具决定。没有自动写入时，先检查打开的是不是它返回的本机链接。页面打不开时，让它读回刚才的记录，只恢复链接。</p>' +
      '<p>手动填写可从首页的开场白下方进入。旧项目可以继续补充。升级或换设备前请下载完整备份，材料箱原件另存。不要把本机链接、个人资料或备份发到公开区域。</p>' +
      footer(btn('data', '管理备份', 'secondary', 'archive') + btn('close', '知道了', 'primary')),
    true,
  )
}
function download(name, content, type = 'text/plain') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type: type + ';charset=utf-8' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
const stamp = () => new Date().toISOString().slice(0, 19).replaceAll(':', '-')
const saveBackup = () =>
  download('面试手记-备份-' + stamp() + '.json', JSON.stringify(db, null, 2), 'application/json')
let confirmed = null
function ask(title, message, action, label = '确认删除') {
  confirmed = action
  modal(
    title,
    lines(message) +
      footer(btn('close', '取消', 'secondary') + btn('confirm', label, 'primary destructive')),
  )
}
function home() {
  page = current() ? 'session' : data().projects.length ? 'library' : 'new'
  pid = ''
  tab = 'card'
  render()
}
function openProject(id, at = 'card') {
  page = 'session'
  pid = id
  tab = at
  render()
}
function chooseQuestion(q) {
  const e = active()
  const change = () => {
    e.current = q
    e.answer = ''
    persist()
    openProject(e.id, 'practice')
  }
  if (e.answer.trim())
    ask('换一道追问？', '换题会丢弃当前尚未提交的回答。', change, '放弃回答并换题')
  else change()
}
const value = (id) => $(id).value.trim()
const checked = (name) =>
  [...document.querySelectorAll('input[name="' + name + '"]:checked')].map((el) => el.value)
const actions = {
  start() {
    if (demo) return actions.exit()
    page = 'new'
    render()
  },
  interviews() {
    if (current()) return home()
    actions.new()
  },
  addExperience() {
    openerDialog(openers.experience)
  },
  new() {
    openerDialog(interviewInfo())
  },
  addProject() {
    sessionOpener('add')
  },
  recap() {
    sessionOpener('recap')
  },
  reuse() {
    projectOpener('reuse')
  },
  refine() {
    projectOpener('refine')
  },
  manualAdd: addProject,
  questionTalk: questionOpener,
  selfPractice() {
    dlg.close()
    $('selfPractice').open = true
    $('answer').focus()
  },
  copyOpener(_, button) {
    return copyOpener(button)
  },
  guide: connectionGuide,
  materials() {
    if (shared && !demo) {
      page = 'materials'
      render()
    }
  },
  refresh() {
    dlg.close()
    refreshShared(true)
  },
  removeMaterial(id) {
    ask(
      '移除材料箱副本？',
      '只删除本机材料箱里的这一份文件，原文件和已整理的项目会保留。',
      async () => {
        dlg.close()
        try {
          await request('/remove', id)
          await fetchMaterials()
        } catch (err) {
          toast(err.message)
        }
      },
      '确认移除',
    )
  },
  async copySetup() {
    const el = $('setup')
    el.select()
    try {
      await navigator.clipboard.writeText(el.value)
      toast('已复制，请粘贴给本地 Agent')
      $('err').textContent = '已复制，可发给本地 Agent。'
    } catch {
      error('已选中安装指令，请按 ⌘C 或 Ctrl+C 复制。')
    }
  },
  manualExperience() {
    modal(
      '新增经历',
      block('项目名称（可选）', input('experienceName', '', '例如，校园借阅小程序')) +
        block(
          '记录你做过的事',
          area('experienceSource', '', '先写下一件事，随时可以补充细节。', 6),
        ) +
        hint('可以先建经历，以后再关联面试。') +
        footer(go('createProject', '保存到经历库')),
    )
  },
  createProject() {
    const source = value('experienceSource')
    if (!source) return error('请写下一段经历。')
    let p = data().projects.find((x) => x.source === source)
    if (!p) {
      p = N.project(source)
      p.title = value('experienceName') || p.title
      data().projects.unshift(p)
      persist()
    }
    page = 'library'
    libId = p.id
    render()
  },
  decide(id, node) {
    const p = page === 'library' ? card(libId) : project()
    if (node.dataset.accept) p[id] = p.pending[id]
    delete p.pending[id]
    persist()
    render(false)
  },
  home,
  help,
  close: () => dlg.close(),
  data: dataModal,
  sessions: sessionList,
  editSession,
  demo(id) {
    if (!demo) previous = { page, tab, pid, libId }
    demo = N.sample()
    libId = demo.projects[0].id
    tab = 'card'
    pid = ''
    if (id === 'question')
      Reader.go({ session: demo.active, project: libId, question: 'ask-proof' })
    else Reader.go({ project: libId, ref: id === 'numbers' ? 'w32' : '' })
  },
  exit() {
    Reader.leave()
    demo = null
    try {
      window.history.replaceState(null, '', shared ? '#key=' + sessionKey : location.pathname)
    } catch {}
    ;({ page, tab, pid, libId } = previous)
    render()
  },
  manualInterview() {
    page = 'manual'
    render()
  },
  create() {
    const d = data().draft
    if (!d.title.trim() && !d.jd.trim()) return error('请填一个目标岗位，或粘贴岗位描述。')
    const parts = N.split(d.resume)
    if (parts.length > 1) {
      modal(
        '这些是要准备的项目吗？',
        hint('每段建立一份经历。去掉联系方式或无关段落，点「合并」把同一个项目的描述放在一起。') +
          '<div id="parts">' +
          parts
            .map(
              (part, i) =>
                '<div class="part"><div class="row"><label class="option"><input type="checkbox" checked>保留这段</label>' +
                (i ? btn('join', '合并到上一段', 'link') : '') +
                '</div><textarea rows="3" aria-label="项目片段">' +
                esc(part) +
                '</textarea></div>',
            )
            .join('') +
          '</div>' +
          footer(btn('close', '返回编辑', 'secondary') + go('confirmParts', '确认并开始')),
        true,
      )
      return
    }
    actions.confirmParts()
  },
  join(_, node) {
    const row = node.closest('.part'),
      before = row.previousElementSibling
    before.querySelector('textarea').value += '\n' + row.querySelector('textarea').value
    before.querySelector('input').checked = true
    row.remove()
  },
  confirmParts() {
    const d = data().draft
    const parts =
      dlg.open && $('parts')
        ? [...$('parts').querySelectorAll('.part')]
            .filter((row) => row.querySelector('input').checked)
            .map((row) => row.querySelector('textarea').value.trim())
            .filter(Boolean)
        : N.split(d.resume)
    const selected =
      !d.selected.length && !parts.length ? data().projects.map((p) => p.id) : d.selected
    N.create(data(), { ...d, selected, parts, resume: parts.join('\n\n') })
    data().draft = N.empty().draft
    persist()
    home()
  },
  openSession(id) {
    data().active = id
    persist()
    home()
  },
  saveSession() {
    if (!value('sTitle')) return error('请保留场次名称。')
    Object.assign(current(), { title: value('sTitle'), jd: value('sJd'), focus: value('focus') })
    if (active()) active().gap = value('gap')
    persist()
    render(false)
  },
  deleteSession() {
    const s = current()
    ask(
      '删除这场面试？',
      '「' + s.title + '」的岗位、练习与面后复盘将被删除。项目经历保留在经历库中。',
      () => {
        data().sessions = data().sessions.filter((x) => x !== s)
        data().active = data().sessions[0]?.id || ''
        persist()
        home()
      },
    )
  },
  switch: (id) => openProject(id),
  tab(id) {
    tab = id
    render(false)
  },
  practice() {
    tab = 'practice'
    render()
  },
  review() {
    tab = 'review'
    render()
  },
  manageProject() {
    sourceDialog(true)
  },
  editSource() {
    sourceDialog(false)
  },
  saveSource() {
    const p = page === 'library' ? card(libId) : project()
    if (!value('pTitle') || !value('source')) return error('请保留项目名称和原文。')
    if ($('main')) {
      if (!$('main').checked && !current().entries.some((e) => e !== active() && e.main))
        return error('请先把另一个项目设为重点。')
      active().main = $('main').checked
    }
    p.source = value('source')
    p.title = value('pTitle')
    persist()
    render(false)
  },
  insert() {
    if (!value('source')) return error('请先写下一段经历。')
    const old = data().projects.find((p) => p.source === value('source'))
    if (old) return actions.attach(old.id)
    const p = N.project(value('source'))
    data().projects.push(p)
    actions.attach(p.id)
  },
  attach(id) {
    if (!N.byId(current().entries, id)) {
      const e = N.entry(id)
      e.main = !current().entries.length
      current().entries.push(e)
    }
    persist()
    openProject(id)
  },
  detach() {
    const e = active(),
      s = current()
    ask(
      '从本场移除项目？',
      '项目仍留在经历库，本场与它相关的练习、追问会一并删除。',
      () => {
        s.entries = s.entries.filter((x) => x !== e)
        if (!s.entries.some((x) => x.main)) s.entries[0].main = true
        persist()
        home()
      },
      '移除',
    )
  },
  library() {
    libId = page === 'session' && current() ? active()?.id || '' : card(libId) ? libId : ''
    page = 'library'
    render()
  },
  openProject(id) {
    libId = id
    render()
  },
  visit(id) {
    data().active = id
    persist()
    openProject(libId, 'card')
  },
  manualReuse() {
    if (!data().draft.selected.includes(libId)) data().draft.selected.push(libId)
    persist()
    actions.manualInterview()
  },
  deleteProject() {
    const refs = Book.index(data()).uses
    if (
      Book.walk(card(libId)).some(({ node }) =>
        refs.get(libId + '/' + node.id)?.some((u) => u.faq || (u.p && u.p.id !== libId)),
      )
    )
      return modal(
        '项目有原文引用',
        hint('常见问题或其他项目还在引用这段经历。请先从「关联资料」核对去向。'),
      )
    const related = data().sessions.filter((s) => N.byId(s.entries, libId))
    if (related.length)
      return modal(
        '项目仍在使用',
        hint('请先在以下面试中移除这段经历，或删除不再需要的场次。') +
          related
            .map((s) => btn('visit', esc(s.title) + icon('right'), 'listbtn', '', idAttr(s.id)))
            .join(''),
      )
    ask('删除经历？', '「' + card(libId).title + '」的内容将从经历库删除。', () => {
      data().projects = data().projects.filter((p) => p.id !== libId)
      data().draft.selected = data().draft.selected.filter((id) => id !== libId)
      persist()
      actions.library()
    })
  },
  export() {
    const s = current()
    const name = N.shorten(s.title, 35).replace(/[\\/:*?"<>|]/g, '-')
    download('面试复习-' + name + '.md', N.review(data(), s), 'text/markdown')
  },
  manualRecap() {
    modal(
      '面后复盘',
      hint('记下对方的原话、你当时怎么答、下次准备补哪一点。这份记录只属于本场。') +
        area('recap', current().recap, '面试官追问了什么？', 9, 'aria-label="面后记录"') +
        footer(btn('saveRecap', '保存复盘', 'primary')),
    )
  },
  saveRecap() {
    current().recap = value('recap')
    persist()
    render(false)
  },
  answer() {
    const e = active(),
      a = value('answer')
    if (!a) return toast('请先写一点回答要点。')
    const qs = N.questions(current(), project(), e)
    const q = e.current || qs[e.step % qs.length]
    selfMode = true
    e.history.push({ q, a })
    e.answer = ''
    if (qs.includes(q)) e.step = qs.indexOf(q) + 1
    const next = N.follow(a, q)
    e.current =
      next && next !== q && !e.history.some((h) => h.q === next) ? next : qs[e.step % qs.length]
    persist()
    render(false)
    toast('已记录，试试下一问')
  },
  changeQ() {
    const e = active(),
      qs = N.questions(current(), project(), e)
    const pos = e.current ? qs.indexOf(e.current) : e.step % qs.length
    chooseQuestion(qs[((pos < 0 ? e.step - 1 : pos) + 1) % qs.length])
  },
  customQ() {
    modal(
      '练习自己的问题',
      block('面试官的问法', area('ownQ', '', '输入你想练习的原问题', 3)) +
        footer(btn('setQ', '开始练习', 'primary')),
    )
  },
  setQ() {
    const q = value('ownQ')
    if (!q) return error('请写下问题。')
    const e = active()
    if (!e.questions.includes(q)) e.questions.push(q)
    persist()
    chooseQuestion(q)
  },
  ask(id) {
    chooseQuestion(N.questions(current(), project(), active())[id])
  },
  removeAnswer(i) {
    const e = active()
    ask('删除这次回答？', '将删除这个问题对应的一条练习记录。', () => {
      e.history.splice(Number(i), 1)
      persist()
      render(false)
    })
  },
  coach() {
    share = { jd: true, card: true, history: false }
    agentTalk('practice')
  },
  coachProject() {
    share = { jd: false, card: true, history: false }
    agentTalk('project')
  },
  externalCoach() {
    coach(share.jd ? (tab === 'practice' ? 'practice' : 'plan') : 'project')
  },
  mode(id) {
    if ($('prompt').value !== $('prompt').defaultValue)
      return error('切换目标会重置你手动改过的任务。请先复制，或关闭后重新打开。')
    coach(id)
  },
  async copy() {
    try {
      await navigator.clipboard.writeText($('prompt').value)
      $('prompt').select()
      $('err').className = 'good'
      $('err').textContent = '已复制，打开常用 AI 对话粘贴即可。'
      document.querySelector('[data-act="copy"]').textContent = '已复制 ✓'
    } catch {
      $('prompt').select()
      error('浏览器未允许复制，任务已选中。按 ⌘C 或 Ctrl+C 复制。')
    }
  },
  savePrompt() {
    download('面试手记-任务.txt', $('prompt').value)
  },
  preview,
  accept() {
    const list = checked('decision')
    if (!list.length) return error('还没有勾选要保存的内容。')
    for (const k of list) {
      if (k === 'questions') active().questions = [...proposed.questions, ...active().questions]
      else if (value('v-' + k)) owner(k)[k] = value('v-' + k)
    }
    persist()
    tab = 'card'
    render()
    toast('已采纳选中项，追问可在复习提词里查看')
  },
  backup: saveBackup,
  raw: () => download('面试手记-原始记录.json', original, 'application/json'),
  clear() {
    if (broken || conflict) return error('请先保留备份，再刷新或恢复。')
    ask(
      '清空本机记录？',
      '将删除这份资料库中的面试、经历和草稿，材料箱不受影响。若需要保留，请先导出备份。',
      () => {
        Reader.reset()
        db = N.empty()
        persist()
        home()
      },
      '全部清空',
    )
  },
  confirm() {
    const fn = confirmed
    confirmed = null
    fn()
  },
}
document.addEventListener('click', (ev) => {
  const node = ev.target.closest('[data-act]')
  if (!node) return
  try {
    actions[node.dataset.act](node.dataset.id, node)
  } catch (e) {
    error(e.message)
  }
})
document.addEventListener('input', (ev) => {
  const el = ev.target
  if (['title', 'jd', 'resume'].includes(el.id)) {
    data().draft[el.id] = el.value
    if (el.id === 'jd' && !data().draft.title.trim()) $('title').value = N.jobTitle(el.value)
    if (el.id === 'resume') $('segments').textContent = segments(el.value)
  } else if (el.name === 'picked') data().draft.selected = checked('picked')
  else if (el.dataset.field) {
    const p = page === 'library' ? card(libId) : project()
    p[el.dataset.field] = el.value
    p.protected = [...new Set([...(p.protected || []), el.dataset.field])]
  } else if (el.id === 'answer') {
    const e = active(),
      qs = N.questions(current(), project(), e)
    if (!e.current) e.current = qs[e.step % qs.length]
    e.answer = el.value
  } else if (el.id === 'prompt') {
    document.querySelector('[data-act="copy"]').textContent = '复制任务'
    $('err').textContent = ''
    return
  } else if (el.name === 'share') {
    if ($('prompt').value !== $('prompt').defaultValue) {
      el.checked = !el.checked
      return error('你已手动修改分享内容。请直接在任务里编辑，或关闭后重新选择。')
    }
    share[el.value] =
      el.value === 'others'
        ? el.checked
          ? current()
              .entries.filter((e) => e.id !== project().id)
              .map((e) => card(e.id).source)
          : null
        : el.checked
    const raw = coachPrompt(mode, current(), project(), active(), share, skills)
    $('prompt').value = raw
    $('prompt').defaultValue = raw
    $('prompt').dispatchEvent(new Event('input', { bubbles: true }))
    return
  } else return
  if ($('formError')) $('formError').textContent = ''
  persist()
})
document.addEventListener('change', async (ev) => {
  const el = ev.target,
    f = el.files?.[0]
  if (!f || el.id === 'uploads') return
  el.value = ''
  try {
    if (f.size > 8 * 1024 * 1024) throw Error('文件过大，请选用 8 MB 以内的文本。')
    const raw = await f.text()
    if (el.id === 'txt') {
      if (!/\.(txt|md)$/i.test(f.name) || raw.includes('\u0000'))
        throw Error('支持 TXT 和 Markdown 文件。其他文档请复制文字。')
      $('resume').value = [$('resume').value.trim(), raw.trim()].filter(Boolean).join('\n\n')
      $('resume').dispatchEvent(new Event('input', { bubbles: true }))
    } else if (el.id === 'jsonIn') {
      $('reply').value = raw
      preview()
    } else if (el.id === 'restore') {
      if (conflict) return error('请先导出本页备份并刷新。')
      const next = N.backup(raw)
      ask(
        '恢复这份备份？',
        '包含 ' +
          next.sessions.length +
          ' 场面试和 ' +
          next.projects.length +
          ' 份经历。恢复会替换当前资料库的项目、面试和草稿，请先备份现有内容。',
        () => {
          Reader.reset()
          db = next
          broken = false
          persist()
          home()
        },
        '替换并恢复',
      )
    }
  } catch (e) {
    error(e instanceof SyntaxError ? '文件无法识别，请选用面试手记导出的 JSON 备份。' : e.message)
  }
})
function pendingFields(p) {
  const keys = Object.keys(p.pending || {})
  if (!keys.length) return ''
  const labels = Object.fromEntries([
    ...N.fields,
    ...Book.meta.map((k) => [k, Book.fields[k]]),
    ['source', '项目原文'],
    ['title', '项目名称'],
    ['gap', '项目待核对'],
  ])
  return (
    '<div class="lead"><strong>Agent 的修改建议 · 原文已保留</strong>' +
    keys
      .map(
        (k) =>
          '<h3>' +
          esc(labels[k]) +
          '</h3>' +
          hint('已有内容') +
          lines(p[k] || '已留空') +
          hint('建议改为') +
          lines(p.pending[k]) +
          footer(
            btn('decide', '保留原文', 'secondary', '', idAttr(k)) +
              btn('decide', '采用建议', 'primary', '', idAttr(k) + ' data-accept="1"'),
          ),
      )
      .join('') +
    '</div>'
  )
}
boot()
