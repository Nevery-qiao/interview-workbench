const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const N = require('../src/core')
const coach = require('../src/coach')

test('standalone script parses and contains both published skills', () => {
  const root = path.resolve(__dirname, '..')
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  const chunks = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g))
  assert.equal(chunks.length, 1)
  new vm.Script(chunks[0][1])
  for (const name of ['notes-project-review', 'notes-interview-prep']) {
    const raw = fs.readFileSync(path.join(root, '.agents', 'skills', name, 'SKILL.md'), 'utf8')
    const prompt = raw.split('<!-- prompt -->')[1].split('<!-- /prompt -->')[0].trim()
    assert.ok(html.includes(JSON.stringify(prompt)))
  }
})
test('empty source is rejected without mutating the library', () => {
  const db = N.empty()
  assert.throws(() => N.create(db, { title: '实习', resume: '  ', jd: '' }))
  assert.deepEqual(db, N.empty())
})
test('recognize headings and preserve ordinary line breaks', () => {
  assert.deepEqual(N.split('项目一：甲\r\n原文\n项目二：乙\n\n丙'), [
    '项目一：甲\n原文',
    '项目二：乙',
    '丙',
  ])
})
test('specific job language can outrank a generic adjacent term', () => {
  const db = N.empty()
  const s = N.create(db, {
    title: '运营',
    jd: '读者首次借阅转化，运营实验',
    resume: '活动报名\n\n新读者首次借阅优化',
  })
  assert.equal(N.byId(db.projects, s.entries[0].id).source, '新读者首次借阅优化')
  assert.equal(s.entries.filter((x) => x.main).length, 1)
})
test('sample question is attached to its source even if the order changes', () => {
  const db = N.sample(),
    s = db.sessions[0]
  s.entries.reverse()
  const e = N.ordered(s)[0],
    p = N.byId(db.projects, e.id)
  assert.match(p.source, /41%/)
  assert.match(N.questions(s, p, e)[0], /41%/)
})
test('same project is shared, practice, assumptions and feedback stay local', () => {
  const db = N.empty()
  const first = N.create(db, { title: '甲', jd: '', resume: '库存系统' })
  const p = db.projects[0]
  first.recap = '下次再问'
  first.entries[0].history.push({ q: '为什么', a: '回答甲' })
  const other = N.create(db, { title: '乙', jd: '', resume: '库存系统', selected: [p.id] })
  p.role = '我做了出库校验'
  assert.equal(db.projects.length, 1)
  assert.ok(N.review(db, first).includes(p.role) && N.review(db, other).includes(p.role))
  assert.doesNotMatch(N.review(db, other), /下次再问|回答甲/)
  assert.deepEqual(N.backup(JSON.stringify(db)), db)
})
test('backup must have valid references, unique IDs and recognized structure', () => {
  for (const breakIt of [
    (d) => (d.sessions[0].entries[0].id = 'missing'),
    (d) => d.projects.push(d.projects[0]),
    (d) => d.sessions[0].entries.forEach((e) => (e.main = false)),
    (d) => (d.active = 'missing'),
    (d) => (d.version = 42),
    (d) => (d.projects[0].source = {}),
    (d) => d.sessions[0].entries[0].history.push({ q: 4, a: 2 }),
  ]) {
    const db = N.sample()
    breakIt(db)
    assert.throws(() => N.backup(JSON.stringify(db)))
  }
})
test('AI reply cannot silently change another project, source or interview', () => {
  const db = N.sample(),
    s = db.sessions[0],
    p = db.projects[0]
  const payload = {
    target: N.target(s, p),
    source: 'invented',
    role: '我负责访谈',
    questions: ['困难', '困难', ''],
  }
  const raw = '```json\n' + JSON.stringify(payload) + '\n```'
  assert.deepEqual(N.proposal(raw, s, p), { role: payload.role, questions: ['困难'] })
  assert.throws(() => N.proposal(raw, s, db.projects[1]))
  assert.throws(() => N.proposal(raw, { ...s, id: 'other' }, p))
  assert.throws(() => N.proposal(JSON.stringify({ ...payload, questions: 'bad' }), s, p))
  assert.throws(() => N.proposal('{}', s, p))
})
test('task contains only opted-in material and uses the selected skill', () => {
  const db = N.sample(),
    p = db.projects[0],
    s = db.sessions[0],
    e = s.entries[0]
  e.history.push({ q: '测试', a: '历史回答' })
  const skills = {
    'notes-project-review': 'PROJECT_SKILL',
    'notes-interview-prep': 'INTERVIEW_SKILL',
  }
  const text = coach('project', s, p, e, {}, skills)
  assert.match(text, /PROJECT_SKILL/)
  for (const piece of [s.jd, p.role, '历史回答', db.projects[1].source.split('\n')[0]])
    assert.ok(!text.includes(piece))
  const training = coach('practice', s, p, e, { history: true, card: true, jd: true }, skills)
  for (const piece of [s.jd, p.role, '历史回答', 'INTERVIEW_SKILL'])
    assert.ok(training.includes(piece))
})
test('practice responds to a number, group claim or individual choice', () => {
  assert.match(N.follow('结果达到了 53%', '具体结果'), /53%/)
  assert.match(N.follow('我们讨论后一起做', '讲讲过程'), /亲自/)
  assert.match(N.follow('决定重做', '选了什么'), /依据/)
})
