// The same records power the directory, project page, search and interview references.
const Book = (() => {
  const fields = {
    company: '公司或组织',
    period: '时间',
    group: '业务板块',
    subgroup: '子板块',
    code: '项目编号',
    title: '标题',
    label: '章节名',
    cue: '收起时的提词',
    body: '展开正文',
    num: '序号',
    overview: '总述',
    goal: '工作目标',
    q: '追问',
    a: '回答',
    gap: '待核对',
    category: '分类',
    refs: '引用',
    table: '数据表',
    hints: '词旁解释',
    sources: '关联底稿',
    file: '原件',
  }
  const children = { tabs: ['sections'], sections: ['items', 'pillars'], pillars: ['children'] }
  const meta = ['company', 'period', 'group', 'subgroup', 'code']
  function walk(obj, kinds = ['sections', 'tabs', 'docs'], stage = '', rows = []) {
    for (const kind of kinds) {
      const list = obj[kind] ?? []
      if (!Array.isArray(list)) throw Error('项目层级无效')
      for (const node of list) {
        const pane = kind === 'tabs' ? node.id : stage
        rows.push({ node, kind, stage: pane })
        if (children[kind]) walk(node, children[kind], pane, rows)
      }
    }
    return rows
  }
  const link = (p, ref) => (ref.includes('/') ? ref : p.id + '/' + ref)
  const text = (r) =>
    [
      r.title,
      r.label,
      r.overview,
      r.goal,
      r.cue,
      r.body,
      r.q,
      r.a,
      r.gap,
      ...Object.values(r.hints || {}),
      ...(r.table || []).flat(),
    ]
      .filter(Boolean)
      .join(' ')
  function index(db) {
    const byPath = new Map(),
      uses = new Map()
    const use = (key, src) => {
      if (!uses.has(key)) uses.set(key, [])
      uses.get(key).push(src)
    }
    for (const p of db.projects) {
      for (const row of walk(p)) {
        const path = link(p, row.node.id)
        if (byPath.has(path)) throw Error('重复段落编号 ' + path)
        byPath.set(path, { ...row, p, path })
        for (const ref of [...(row.node.refs || []), ...(row.node.sources || [])])
          use(link(p, ref), { p, node: row.node })
      }
    }
    for (const f of db.faqs || []) for (const ref of f.refs || []) use(ref, { faq: f })
    for (const s of db.sessions)
      for (const e of s.entries)
        for (const q of e.followups || []) {
          for (const ref of new Set([q.at, ...(q.refs || [])])) use(link(e, ref), { s, e, q })
        }
    return { byPath, uses }
  }
  function validate(db) {
    const require = (t) => {
      if (!t) throw Error('项目、追问或引用不完整。请检查对应编号。')
    }
    function valid(r, kind) {
      require(
        r &&
          typeof r === 'object' &&
          typeof r.id === 'string' &&
          /^[a-z0-9][a-z0-9_-]{0,79}$/.test(r.id),
      )
      for (const k of [
        'title',
        'label',
        'overview',
        'kind',
        'cue',
        'num',
        'goal',
        'body',
        'mode',
        'q',
        'a',
        'at',
        'gap',
        'category',
        'file',
      ])
        if (k in r) require(typeof r[k] === 'string')
      require(
        (kind === 'followups'
          ? r.q
          : kind === 'sections' || kind === 'tabs'
            ? r.label
            : r.title
        )?.trim(),
      )
      for (const k of ['refs', 'sources', 'protected'])
        if (k in r) require(Array.isArray(r[k]) && r[k].every((x) => typeof x === 'string'))
      if (r.hints)
        require(
          !Array.isArray(r.hints) &&
            typeof r.hints === 'object' &&
            Object.values(r.hints).every((v) => typeof v === 'string' && v.trim()),
        )
      if (r.table)
        require(
          Array.isArray(r.table) &&
            r.table.length &&
            r.table.every(
              (row) =>
                Array.isArray(row) &&
                row.length === r.table[0].length &&
                row.every((x) => typeof x === 'string'),
            ),
        )
      if (r.file) require(/^[a-f0-9]{24}$/.test(r.file))
      if (r.pending)
        require(
          typeof r.pending === 'object' &&
            Object.keys(r.pending).every(
              (k) => Object.hasOwn(fields, k) || k === 'mode' || k === 'kind',
            ),
        )
      if (kind === 'sections')
        require(
          !(r.pillars?.length && r.items?.length) &&
            (r.overview || r.pillars?.length || r.items?.length),
        )
      if (kind === 'tabs') require(r.sections?.length)
      if (kind === 'docs') require(r.body || r.table || r.file)
      if (kind === 'faqs') require(r.body || r.refs?.length)
      if (['items', 'pillars', 'children'].includes(kind)) {
        require(r.body || r.children?.length || r.refs?.length)
        const tags = new Set(
          Array.from((r.body || '').matchAll(/\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]/g), (m) =>
            (m[2] || m[1]).trim().replace(/^\*\*|\*\*$/g, ''),
          ),
        )
        const keys = Object.keys(r.hints || {})
        require(keys.length === tags.size && keys.every((k) => tags.has(k)))
      }
    }
    for (const p of db.projects) {
      for (const key of meta) require(typeof (p[key] ?? '') === 'string')
      for (const { node, kind } of walk(p)) {
        valid(node, kind)
        for (const id of node.sources || []) require(p.docs?.some((x) => x.id === id))
      }
    }
    function checkList(parent, key) {
      const rows = parent[key] ?? []
      require(Array.isArray(rows) && new Set(rows.map((r) => r.id)).size === rows.length)
      rows.forEach((r) => valid(r, key))
    }
    checkList(db, 'faqs')
    for (const s of db.sessions)
      for (const e of s.entries) {
        checkList(e, 'followups')
        for (const q of e.followups || []) require(q.at && !q.at.includes('/'))
      }
    const registry = index(db)
    for (const ref of registry.uses.keys()) require(registry.byPath.has(ref))
  }
  function exportSections(p, db) {
    const out = [],
      idx = index(db)
    for (const { node: r, kind } of walk(p)) {
      if (kind === 'docs') continue
      out.push(
        (kind === 'sections' || kind === 'tabs' ? '### ' : '#### ') +
          [r.num, r.title || r.label].filter(Boolean).join(' '),
        '',
      )
      const copy = r.overview || r.goal || r.body || r.cue
      if (copy) out.push(copy, '')
      for (const [word, detail] of Object.entries(r.hints || {}))
        out.push('> ' + word + ' · ' + detail, '')
      for (const key of r.refs || []) {
        const dest = idx.byPath.get(link(p, key))
        if (dest)
          out.push(
            '> ' + dest.p.title + ' · ' + (dest.node.title || dest.node.label),
            '',
            dest.node.body || dest.node.overview || '',
            '',
          )
      }
    }
    return out
  }
  return { fields, meta, walk, index, link, validate, text, exportSections }
})()
if (typeof module !== 'undefined') module.exports = Book
