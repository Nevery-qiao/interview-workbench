// This file is bundled for both editions. The file:// edition never tries to connect.
const shared = document.documentElement.dataset.shared === 'true'
const fragment = new URLSearchParams(location.hash.slice(1))
const sessionKey = fragment.get('key')
let revision = -1,
  saving = false,
  refreshBusy = false,
  dirty = false
let materialList = [],
  uploading = false
async function request(path, body) {
  const res = await fetch(path, {
    method: body == null ? 'GET' : 'POST',
    headers: { 'X-Notes-Key': sessionKey || '' },
    body,
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
  })
  const packet = await res.json()
  if (!res.ok) {
    const ex = new Error(packet.error || '链接已失效，请让 Agent 重新打开工作台。')
    ex.conflict = res.status === 409
    throw ex
  }
  return packet
}
function updateStatus() {
  if ($('status'))
    $('status').textContent =
      unsaved || conflict ? '待备份' : saving || dirty ? '保存中…' : '已自动保存'
}
async function saveShared() {
  dirty = true
  if (saving || conflict || revision < 0) return
  saving = true
  updateStatus()
  try {
    while (dirty) {
      dirty = false
      const promise = request('/state', JSON.stringify({ revision, data: db }))
      const reply = await promise
      revision = reply.revision
      unsaved = false
    }
  } catch (err) {
    unsaved = true
    dirty = true
    if (err.conflict) conflict = true
    toast(err.message)
  } finally {
    saving = false
    banner()
    updateStatus()
  }
}
function acceptShared(state, first) {
  const incoming = N.backup(JSON.stringify(state.data))
  const previousCount = db.projects.length
  const prior = current()?.id
  db = incoming
  revision = state.revision
  if (first) {
    if (fragment.has('example')) {
      previous = {
        page: db.active ? 'session' : db.projects.length ? 'library' : 'new',
        tab,
        pid,
        libId,
      }
      demo = N.sample()
    }
    const requested = fragment.get('project'),
      session = fragment.get('session')
    if (requested && card(requested)) {
      page = 'library'
      libId = requested
    } else if (session && N.byId(data().sessions, session)) {
      data().active = session
      page = 'session'
    } else page = db.active ? 'session' : db.projects.length ? 'library' : 'new'
    Reader.initial(fragment)
    if ((requested && !card(requested)) || (session && !N.byId(data().sessions, session)))
      toast('关联记录已移除，已打开当前工作台。')
  } else {
    if (!card(libId)) libId = ''
    if (
      page === 'new' &&
      db.active &&
      db.active !== prior &&
      !db.draft.resume &&
      !db.draft.jd &&
      !db.draft.title
    )
      page = 'session'
    else if (
      page === 'new' &&
      !db.active &&
      db.projects.length > previousCount &&
      !db.draft.resume &&
      !db.draft.jd &&
      !db.draft.title
    )
      page = 'library'
    if (page === 'session' && prior !== current()?.id) pid = ''
    toast('已读取本机最新内容')
  }
  render(first)
}
function canRefresh() {
  return !(
    demo ||
    saving ||
    dirty ||
    conflict ||
    dlg.open ||
    document.hidden ||
    document.activeElement?.matches('input,textarea,select')
  )
}
async function refreshShared(force = false) {
  if (refreshBusy || !canRefresh()) return
  const at = revision
  refreshBusy = true
  try {
    const state = await request('/state?since=' + at)
    if (revision === at && canRefresh() && state.data) acceptShared(state, false)
    if (force && !state.data) toast('已是最新内容')
    if ($('materials') && !uploading) await fetchMaterials()
    if ($('connection')) $('connection').textContent = '本机资料库'
  } catch (err) {
    if ($('connection')) $('connection').textContent = '连接中断'
    if (force) toast(err.message)
  } finally {
    refreshBusy = false
  }
}
async function boot() {
  if (!shared) {
    if (fragment.has('example')) {
      previous = { page, tab, pid, libId }
      demo = N.sample()
      const id = fragment.get('project')
      page = fragment.has('session') ? 'session' : 'library'
      libId = card(id)?.id || demo.projects[0].id
      Reader.initial(fragment)
    }
    render()
    return
  }
  root.innerHTML = '<div class="empty">正在读取本机经历库…</div>'
  try {
    const state = await request('/state')
    acceptShared(state, true)
    setInterval(refreshShared, 2200)
    window.addEventListener('focus', () => refreshShared())
    window.addEventListener('beforeunload', (ev) => {
      if (dirty || saving || uploading) {
        ev.preventDefault()
        ev.returnValue = ''
      }
    })
  } catch {
    root.innerHTML =
      '<div class="empty"><h2>没有连上你的经历库</h2><p>请对刚才的 Agent 说「重新打开面试手记」，使用它返回的完整链接。</p></div>'
  }
}
function connectionGuide() {
  const text =
    '请帮我安装面试手记。先读 https://github.com/Nevery-qiao/interview-workbench 的 README 和 docs/install.md，按我正在用的本机 Agent 配置两个技能和独立经历库，验证读写入口，把工作台链接发给我。'
  modal(
    '把面试手记交给 Agent',
    shared
      ? '<h3>你已打开本机资料库</h3>' +
          hint(
            '直接在装了技能的 Agent 里发截图、PDF 或一段对话，它可以写入这里。工作台不会自己启动模型。',
          ) +
          '<div class="well">把我们刚聊过的项目整理进面试手记。保留我的原话，告诉我哪里还缺信息。</div>' +
          hint(
            '也可以把文件放入材料箱，对 Agent 说「帮我整理材料箱里的文件」。链接只在本机使用，请勿分享。',
          ) +
          footer(btn('refresh', '读取最新内容', 'secondary') + go('materials', '打开材料箱'))
      : '<h3>1　把这段话发给本地 Agent</h3>' +
          hint('需要可在电脑上运行命令的 Agent，例如 Codex 或 Claude Code。') +
          area('setup', text, '', 5, 'readonly aria-label="安装指令"') +
          footer(btn('copySetup', '复制安装指令', 'primary', 'copy')) +
          '<h3>2　打开它给你的工作台链接</h3>' +
          hint(
            '双击打开的是浏览器独立版。这里的旧记录不会自动发送给 Agent。要迁移，先下载备份，再到新工作台恢复。恢复会替换目标资料，请先核对。',
          ) +
          footer(btn('data', '管理备份', 'secondary', 'archive')),
  )
}
function materialsPage() {
  return (
    '<div class="wrap work narrow"><div class="workhead"><div><h1>材料箱</h1>' +
    hint('也可以直接把材料发给 Agent，省去这一步。') +
    '</div>' +
    btn('guide', '如何使用', 'secondary', 'help') +
    '</div><div class="paper sheetcontent">' +
    '<label class="drop" id="drop">' +
    icon('up', 30) +
    '<strong>拖入原件、粘贴截图，或点这里选择文件</strong><span>简历、JD、项目资料都可以。支持 PDF、办公文档、图片与文本，每份不超过 32 MB。</span><input type="file" id="uploads" multiple></label>' +
    '<div class="row"><label>这批材料用于　<select id="kind"><option value="auto">让 Agent 判断</option><option value="project">整理经历</option><option value="job">面试备战</option></select></label></div>' +
    '<p class="sub">选中的文件会复制到本机材料箱，原文件不变。工作台不读图、不发送给模型。请确认文件适合交给你使用的 Agent。</p>' +
    openerBody({
      title: '整理材料箱',
      text: '请用面试手记读取材料箱里待处理的文件，整理项目或准备面试，写好后发我查看链接。',
    }) +
    '<p id="uploadStatus" role="status"></p><div id="materials" aria-live="polite"></div></div></div>'
  )
}
async function fetchMaterials() {
  const reply = await request('/materials')
  if (!$('materials')) return
  materialList = reply.files
  const body = materialList
    .map(
      (f) =>
        '<div class="row material"><span>' +
        icon('file') +
        ' ' +
        esc(f.name) +
        '</span>' +
        tag(f.processed ? '已整理' : '待整理') +
        btn('removeMaterial', '移除副本', 'plain danger', '', idAttr(f.id)) +
        '</div>',
    )
    .join('')
  if ($('materials').dataset.sig !== JSON.stringify(materialList)) {
    $('materials').dataset.sig = JSON.stringify(materialList)
    $('materials').innerHTML = body || hint('还没有材料。添加原件后，Agent 可按你的要求读取。')
  }
}
async function uploadFiles(files) {
  if (!files.length || uploading || demo || !shared) return
  if (!$('materials')) actions.materials()
  const kind = $('kind').value
  const issues = []
  let count = 0
  uploading = true
  for (const f of files) {
    if ($('uploadStatus')) $('uploadStatus').textContent = '正在保存 ' + f.name
    try {
      if (!f.size || f.size > 32 * 1024 * 1024) throw Error('文件为空或超过 32 MB')
      await request('/materials?name=' + encodeURIComponent(f.name) + '&kind=' + kind, f)
      count++
    } catch (ex) {
      issues.push(f.name + ' · ' + ex.message)
    }
  }
  uploading = false
  if ($('uploadStatus'))
    $('uploadStatus').textContent =
      '已存入 ' + count + ' 份。' + (issues.length ? issues.join(' / ') : '请让 Agent 读取材料箱。')
  await fetchMaterials().catch((err) => toast(err.message))
}
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'uploads') {
    const files = Array.from(ev.target.files)
    ev.target.value = ''
    uploadFiles(files)
  }
})
for (const event of ['dragover', 'drop', 'paste']) {
  document.addEventListener(event, (ev) => {
    const content = ev.dataTransfer || ev.clipboardData
    if (!content?.types.includes('Files')) return
    ev.preventDefault()
    if (event !== 'dragover') {
      if (!shared || demo) return toast('请直接把原件发给 Agent，或先连接本机资料库。')
      if (dlg.open) return toast('先关闭弹窗，再把材料拖到工作台。')
      uploadFiles(Array.from(content.files))
    }
  })
}
window.addEventListener('hashchange', () => {
  const next = new URLSearchParams(location.hash.slice(1))
  if (!shared && !next.has('example') && !demo) return
  if (saving || dirty || conflict || uploading || dlg.open) {
    toast('请先完成当前编辑，再打开新链接。')
    return
  }
  location.reload()
})

function agentTalk(mode) {
  const s = current(),
    p = project()
  const text =
    '请读取面试手记的「' +
    s.title +
    '」和「' +
    p.title +
    '」。' +
    (mode === 'project'
      ? '根据我的原话带我复盘项目，一次只问最关键的一处。把已明确的内容补进经历库，保留我的手改。'
      : '请以本轮面试官身份只问一个具体问题，等我回答再追问。练完帮我把真实回答和待补的地方留在本场。')
  openerDialog({
    title: mode === 'project' ? '和 Agent 复盘项目' : '和 Agent 练习面试',
    text,
    manual: 'externalCoach',
    fallback: '用其他聊天工具',
  })
}
