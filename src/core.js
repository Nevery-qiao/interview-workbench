// Local data model. One project can participate in many interviews.
const Notes = (() => {
  const fields = [
    ['goal', '项目目标', '当时谁遇到了什么问题？你们希望看到什么变化？'],
    ['role', '我的贡献', '哪一件事由你负责？你亲自做了什么？'],
    ['decision', '关键取舍', '当时还有什么可选方案？哪条依据改变了决定？'],
    ['result', '结果与依据', '后来怎样了？保留数字的比较对象、时间，或真实反馈。'],
  ]
  const byId = (list, id) => list.find((x) => x.id === id)
  const empty = () => ({
    version: 1,
    sessions: [],
    projects: [],
    active: '',
    draft: { title: '', jd: '', resume: '', selected: [] },
  })
  const uid = () =>
    Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('-')
  const shorten = (s, n = 45) => {
    const line = s.trim().replace(/\s+/g, ' ')
    return line.length > n ? line.slice(0, n - 1) + '…' : line
  }
  const split = (input) =>
    input
      .trim()
      .replace(/\r/g, '')
      .split(
        /\n[ \t]*\n+|\n(?=\s*(?:#{1,4}\s|【[^】\n]{2,40}】|项目(?:名称|[一二三四五六七八九十0-9]+)?\s*[：:]))/,
      )
      .map((x) => x.trim())
      .filter(Boolean)
  const project = (source) => ({
    id: uid(),
    title: shorten(
      source
        .split('\n')[0]
        .replace(/^(?:[-*•# ]+|项目(?:名称|[一二三四五六七八九十0-9]+)?\s*[：:])\s*/, '') || source,
      26,
    ),
    source,
    goal: '',
    role: '',
    decision: '',
    result: '',
  })
  const themes = [
    [
      '增长转化',
      [
        '增长',
        '转化',
        '漏斗',
        '激活',
        '拉新',
        '获客',
        '注册',
        '下单',
        '留存',
        '付费',
        '复购',
        '流失',
        '召回',
        '实验',
        'A/B',
      ],
      '你怎么找到最值得先改的环节？如何排除同期其他因素的影响？',
    ],
    [
      '用户研究',
      ['体验', '用户研究', '访谈', '调研', '需求分析', '可用性', '反馈', '洞察', '痛点', '原型'],
      '哪条用户反馈让你改变了原来的判断？',
    ],
    [
      '协作交付',
      [
        '协作',
        '跨部门',
        '推动',
        '交付',
        '排期',
        '流程',
        '项目管理',
        '协调',
        '资源',
        '进度',
        '延期',
        '上线',
      ],
      '哪一次分歧最影响交付？你亲自推动了什么？',
    ],
    [
      '稳定性与性能',
      [
        '性能',
        '延迟',
        '响应时间',
        '高并发',
        '缓存',
        '降级',
        '稳定',
        '故障',
        '并发',
        '可用性',
        '监控',
        '吞吐',
        '架构',
        '后端',
        '数据库',
      ],
      '你用什么证据定位问题，又怎样判断改动没有引入新风险？',
    ],
    [
      '智能应用',
      [
        '大模型',
        'AI',
        'LLM',
        '智能',
        'RAG',
        '模型',
        '评测',
        '算法',
        '标注',
        '准确率',
        '召回率',
        '提示词',
      ],
      '哪类错误最影响用户？你如何判断新方案值得上线？',
    ],
    [
      '运营策略',
      ['运营', '活动', '内容', '社群', '渠道', '投放', '分层', '策略', '营销', '预算'],
      '为什么先选这群用户？如果资源减半，你会保留哪一步？',
    ],
    [
      '数据分析',
      ['指标', '分析', '数据', '统计', '报表', '归因', '埋点', 'SQL', '看板', '口径'],
      '哪个指标影响了决策？换一个统计口径，结论还成立吗？',
    ],
    [
      '成本效率',
      ['效率', '成本', '提效', '工时', '自动化', '人效', '时长', '耗时', '节省', '提速'],
      '节省了谁的时间？是否把工作转移给了另一个人？',
    ],
  ]
  function signals(s, p) {
    const jd = (s.title + ' ' + s.jd).toLowerCase()
    const body = [p.title, p.source, ...fields.map(([k]) => p[k])].join(' ').toLowerCase()
    return themes
      .map(([label, words, q]) => {
        const job = words.filter((x) => jd.includes(x.toLowerCase()))
        const related = words.filter((x) => body.includes(x.toLowerCase()))
        const same = job.filter((x) => related.includes(x))
        return {
          label,
          job,
          related,
          same,
          q,
          score: job.length ? 5 * same.length + Math.min(3, related.length) : 0,
        }
      })
      .filter((item) => item.job.length)
      .sort((a, b) => b.score - a.score || b.job.length - a.job.length)
  }
  function entry(id) {
    return {
      id,
      main: false,
      questions: [],
      history: [],
      current: '',
      answer: '',
      step: 0,
      gap: '',
    }
  }
  // Longer shared phrases also work for roles outside the small theme dictionary.
  function overlap(s, p) {
    const body = (p.title + ' ' + p.source).toLowerCase()
    const terms = new Set()
    for (const token of (s.title + ' ' + s.jd)
      .toLowerCase()
      .match(/[\u4e00-\u9fff]+|[a-z0-9+#.]+/g) || []) {
      if (/^[a-z]/.test(token) && token.length > 2 && body.includes(token)) terms.add(token)
      else
        for (let i = 0; i + 3 <= token.length; i++) {
          const part = token.slice(i, i + 3)
          if (body.includes(part)) terms.add(part)
        }
      if (terms.size >= 8) break
    }
    return Math.min(8, terms.size)
  }
  function jobTitle(text) {
    const lines = text
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean)
    const explicit = lines
      .map((x) =>
        x.match(
          /^(?:(?:招聘|目标|应聘)?(?:岗位|职位|职务)(?:名称)?|job title|position)\s*[:：]\s*(.+)/i,
        ),
      )
      .find(Boolean)
    if (explicit) return shorten(explicit[1], 60)
    return (
      lines.find(
        (x) =>
          x.length < 40 &&
          /经理|总监|专员|工程师|设计师|分析师|负责人|实习生|开发|运营|顾问|编辑|研究员|engineer|manager|designer/i.test(
            x,
          ),
      ) || ''
    )
  }
  function create(db, { title, jd, resume, selected = [], parts }) {
    const blocks = parts || split(resume)
    const ids = new Set(selected.filter((id) => byId(db.projects, id)))
    for (const source of blocks) {
      let p = db.projects.find((x) => x.source === source)
      if (!p) {
        p = project(source)
        db.projects.push(p)
      }
      ids.add(p.id)
    }
    if (!ids.size && !jd.trim()) throw Error('请粘贴岗位描述，或写下一个项目。')
    const s = {
      id: uid(),
      title: title.trim() || jobTitle(jd) || '待确认岗位',
      jd: jd.trim(),
      resume: resume.trim(),
      focus: '',
      date: new Date().toISOString().slice(0, 10),
      recap: '',
      entries: [],
    }
    s.entries = Array.from(ids, (id) => entry(id))
    const ratings = new Map(
      s.entries.map((e) => {
        const p = byId(db.projects, e.id)
        return [e.id, 4 * overlap(s, p) + signals(s, p).reduce((n, a) => n + a.score, 0)]
      }),
    )
    s.entries.sort((a, b) => ratings.get(b.id) - ratings.get(a.id))
    if (s.entries.length) s.entries[0].main = true
    db.sessions.unshift(s)
    db.active = s.id
    return s
  }
  const metric = (str) =>
    str.match(
      /\d+(?:\.\d+)?\s*(?:%|％|倍|个百分点|小时|天|分钟|秒|万元|万人|万次|毫秒|人次|ms|[万亿])/,
    )?.[0]
  function questions(s, p, e) {
    const quote = shorten(
      p.source
        .split('\n')
        .filter(Boolean)
        .find((x) => metric(x)) || p.source,
      54,
    )
    const num = metric(p.result + ' ' + p.source)
    const theme = signals(s, p)[0]
    return [
      ...new Set([
        ...e.questions,
        '你提到「' + quote + '」。其中哪一步是你本人做的？',
        ...(num ? ['你说的「' + num + '」是怎么统计的？对比的两组有什么不同？'] : []),
        ...(theme ? [theme.q] : []),
        p.decision
          ? '你提到「' + shorten(p.decision, 38) + '」。当时放弃了什么？'
          : '如果回到当时，你还有什么选择？为什么没有选它？',
        '这个项目遇到的最大阻力是什么？你具体做了什么？',
        '拿掉你负责的部分，结果可能会有什么不同？你怎么判断？',
        '如果换到「' + shorten(s.title, 30) + '」，哪些经验可以沿用，哪些前提需要重新确认？',
      ]),
    ]
  }
  function follow(answer, previous) {
    const num = metric(answer),
      quote = shorten(answer, 32)
    if (num && !/统计|对比|比较|口径/.test(previous))
      return '刚才说到「' + num + '」，比较基准是什么？怎么判断这次改变的影响？'
    if (/我们|团队|大家|同事/.test(answer) && !/亲自/.test(previous))
      return '你刚才提到团队一起做。在「' + quote + '」里，你亲自做了哪个决定？'
    if (/改成|放弃|选择|优先|决定|采用|先做/.test(answer) && !/依据/.test(previous))
      return '你刚才说「' + quote + '」。当时支持这个选择最关键的依据是什么？'
    return ''
  }
  function review(db, s) {
    const lines = ['# ' + s.title, '', s.focus || s.jd, '']
    for (const e of ordered(s)) {
      const p = byId(db.projects, e.id)
      lines.push('## ' + (e.main ? '重点' : '备查') + ' · ' + p.title, '', p.source, '')
      for (const [key, label] of fields) if (p[key]) lines.push('### ' + label, '', p[key], '')
      if (e.gap) lines.push('待核对 · ' + e.gap, '')
      if (e.history.length)
        lines.push('### 练习记录', '', ...e.history.flatMap((h) => [h.q, '', h.a, '']))
      const qs = questions(s, p, e).filter((q) => !e.history.some((h) => h.q === q))
      if (qs.length)
        lines.push(
          '### 可继续练习',
          '',
          ...qs.slice(0, Math.max(e.questions.length, 3)).map((q) => '- ' + q),
          '',
        )
    }
    if (s.recap) lines.push('## 面后复盘', '', s.recap, '')
    return lines.join('\n')
  }
  const ordered = (s) => s.entries.slice().sort((a, b) => Number(b.main) - Number(a.main))
  function sample() {
    const db = empty()
    const s = create(db, {
      title: '晴谷书屋 · 增长产品经理 · 一面',
      jd: '负责读者的首次借阅转化，用漏斗数据定位流失环节，协同运营设计小规模实验。',
      resume:
        '新读者首次借阅优化\n负责新手引导改版，试点期首次借阅率从 32% 升至 41%。\n\n书友会报名工具\n访谈 6 位领读人，设计活动报名与候补流程。',
    })
    const p = db.projects[0]
    Object.assign(p, {
      goal: '新读者找到了想读的书，却在填写取书信息时退出。先让更多人走完第一次借阅。',
      role: '我拆了借阅漏斗，回访中途退出的读者，负责取书页方案和试点复盘。',
      decision:
        '先展示可取书的门店和时间，再请读者填写信息。访谈发现大家担心白跑一趟，发优惠券解决不了这个问题。',
      result:
        '两家试点店改版前后各看两周。注册后 7 天内完成首次借阅的比例从 32% 升至 41%。同期做了开学季活动，不能把全部变化归给改版。',
    })
    s.focus = '面试官可能顺着首次借阅率追问，重点讲清你怎么找到问题，以及结果能说明什么。'
    const chosen = byId(s.entries, p.id)
    for (const item of s.entries) item.main = item === chosen
    chosen.questions = [
      '首次借阅率从 32% 到 41%，怎么判断其中有多少来自这次改版？',
      '你怎么知道读者担心白跑一趟？为什么不先发优惠券？',
    ]
    chosen.gap = '如果再做一次试点，如何把开学季活动的影响分开？'
    return db
  }
  function backup(raw) {
    const db = JSON.parse(raw)
    const assert = (ok) => {
      if (!ok) throw Error('备份结构不完整，请选择面试手记导出的完整 JSON 文件。')
    }
    const str = (x) => typeof x === 'string'
    const strings = (obj, keys) => assert(keys.every((k) => str(obj[k])))
    const list = (arr) => assert(Array.isArray(arr) && arr.every(str))
    const ids = (arr) => {
      assert(
        Array.isArray(arr) && arr.every((o) => o && str(o.id) && /^[a-z0-9-]{1,80}$/.test(o.id)),
      )
      assert(new Set(arr.map((o) => o.id)).size === arr.length)
    }
    assert(db?.version === 1 && db.draft)
    ids(db.projects)
    ids(db.sessions)
    assert(db.sessions.length ? byId(db.sessions, db.active) : db.active === '')
    strings(db.draft, ['title', 'jd', 'resume'])
    list(db.draft.selected)
    for (const p of db.projects) {
      const keys = ['title', 'source', ...fields.map(([k]) => k)]
      strings(p, keys)
      assert(str(p.gap ?? ''))
      list(p.protected || [])
      assert(
        !p.pending ||
          (typeof p.pending === 'object' &&
            Object.entries(p.pending).every(([k, v]) => [...keys, 'gap'].includes(k) && str(v))),
      )
    }
    for (const s of db.sessions) {
      strings(s, ['title', 'jd', 'resume', 'date', 'focus', 'recap'])
      ids(s.entries)
      assert(!s.entries.length || s.entries.some((e) => e.main))
      for (const e of s.entries) {
        assert(
          byId(db.projects, e.id) &&
            typeof e.main === 'boolean' &&
            Number.isSafeInteger(e.step) &&
            e.step >= 0,
        )
        strings(e, ['current', 'answer', 'gap'])
        list(e.questions)
        assert(Array.isArray(e.history))
        for (const record of e.history) strings(record, ['q', 'a'])
      }
    }
    return db
  }
  const target = (s, p) => s.id + '/' + p.id
  function proposal(raw, s, p) {
    const json = raw.match(/```(?:json)?\s*([\s\S]+?)\s*```/i)?.[1] || raw
    let data
    try {
      data = JSON.parse(json.trim())
    } catch {
      throw Error(
        '还没读到完整结果。请让 AI 按任务末尾的格式重新输出，再复制整个大括号内外的内容。',
      )
    }
    if (data?.target !== target(s, p))
      throw Error('编号与当前场次或项目不符。请打开原项目，或用当前任务重新整理。')
    const result = {}
    for (const k of [...fields.map(([k]) => k), 'focus', 'gap', 'questions']) {
      const v = data[k]
      if (v == null || v === '') continue
      if (k === 'questions') {
        if (!Array.isArray(v) || v.some((q) => typeof q !== 'string'))
          throw Error('请让 AI 把 questions 写成问题文本组成的数组。')
        const qs = [...new Set(v.map((q) => q.trim()).filter(Boolean))]
        if (qs.length) result[k] = qs
      } else {
        if (typeof v !== 'string') throw Error('请让 AI 把每个提词字段写成一段文字。')
        if (v.trim()) result[k] = v.trim()
      }
    }
    if (!Object.keys(result).length) throw Error('没有可预览的内容。可以让 AI 先整理已知信息。')
    return result
  }
  return {
    jobTitle,
    fields,
    byId,
    empty,
    shorten,
    split,
    project,
    signals,
    entry,
    create,
    questions,
    follow,
    review,
    ordered,
    sample,
    backup,
    target,
    proposal,
  }
})()
if (typeof module !== 'undefined') module.exports = Notes
