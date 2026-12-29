// Standalone example and local connected edition use the same desktop client.
const connected = document.documentElement.dataset.shared === 'true'
const onlineExample = !connected && ['http:', 'https:'].includes(location.protocol)
const params = new URLSearchParams(location.hash.slice(1))
const mode = new URLSearchParams(location.search)
const demo = !connected || params.has('example') || (!params.has('key') && mode.has('example'))
const preview = demo ? '' : (params.has('key') ? params.get('preview') : mode.get('preview')) || ''
const workspacePrefix =
  'notes.' + (demo ? 'example' : preview ? 'preview.' + preview : 'library') + '.'
const creds = connected ? params.get('key') || sessionStorage.getItem('notes.connection') : ''
const example = JSON.parse(document.querySelector('#sample-data').textContent)
const draftCache = {}
let draftBase = {},
  draftToken = '',
  acceptedVersion,
  livePayload
const byID = (id) => document.getElementById(id)
const escapeText = (t) =>
  String(t ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
function response(value, status = 200) {
  return new Response(JSON.stringify(value), { status })
}
function deskRequest(url, options = {}) {
  return fetch(url, {
    ...options,
    headers: { ...options.headers, 'X-Notes-Key': creds },
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
  })
}
async function deskFetch(url, options = {}) {
  const u = new URL(url, 'http://local.invalid')
  if (demo) {
    if (u.pathname === '/api/workbench') {
      livePayload = example
      return response(example)
    }
    if (u.pathname === '/api/health') return response({ built_at: example.built_at })
    if (u.pathname === '/api/search') {
      const term = (u.searchParams.get('q') || '').toLowerCase()
      const hits = []
      for (const doc of example.docs_meta) {
        const fragment = document.createElement('div')
        fragment.innerHTML = doc.html
        const words = doc.title + ' ' + fragment.textContent
        const pos = words.toLowerCase().indexOf(term)
        const card = example.cards.find((x) => x.doc_ids?.includes(doc.id))
        if (pos >= 0 && card)
          hits.push({
            doc_id: doc.id,
            card_id: card.card_id,
            tag: doc.tag,
            title: doc.title,
            snippet: words.slice(Math.max(pos - 30, 0), pos + 65),
          })
      }
      return response({ draft_hits: hits })
    }
    if (u.pathname === '/api/doc')
      return response(example.docs_meta.find((x) => x.id === u.searchParams.get('id')))
    if (u.pathname === '/api/drafts') {
      if (options.method === 'POST') {
        const draft = JSON.parse(options.body)
        draft.fields = Object.fromEntries(
          Object.entries(draft.fields).filter(([, pair]) => pair.before !== pair.after),
        )
        draft.updated_at = '仅本次体验'
        draftCache[draft.key] = draft
        return response({ edit: draft })
      }
      if (options.method === 'DELETE') {
        if (u.searchParams.has('key')) delete draftCache[u.searchParams.get('key')]
        else Object.keys(draftCache).forEach((k) => delete draftCache[k])
      }
      return response({ edits: draftCache, count: Object.keys(draftCache).length })
    }
    return response({ cards: [], details: [], docs: [], faq: [], resume: [] })
  }
  if (preview) {
    if (u.pathname === '/api/workbench') u.searchParams.set('preview', preview)
    if (u.pathname === '/api/drafts')
      return response(
        options.method ? { error: '候选为只读预览，请回到正式页面暂存。' } : { edits: {} },
        options.method ? 403 : 200,
      )
  }
  if (u.pathname === '/api/drafts') {
    if (options.method === 'POST') {
      const item = JSON.parse(options.body)
      item.base = draftBase[item.key] || null
      item.revision = acceptedVersion
      options.body = JSON.stringify(item)
    } else if (options.method === 'DELETE') {
      u.searchParams.set('base', draftBase[u.searchParams.get('key')] || '')
      u.searchParams.set('at', draftToken)
    }
    const result = await deskRequest(u.pathname + u.search, options)
    if (result.ok) {
      const saved = options.method
        ? await (await deskRequest('/api/drafts')).json()
        : await result.clone().json()
      draftBase = Object.fromEntries(Object.entries(saved.edits).map(([k, v]) => [k, v.token]))
      draftToken = saved.token
    }
    return result
  }
  const res = await deskRequest(u.pathname + u.search, options)
  if (res.ok && u.pathname === '/api/workbench') {
    const v = await res.clone().json()
    if (!livePayload) acceptedVersion = Number(v.built_at)
    livePayload = v
  }
  return res
}
function oldData() {
  if (connected || onlineExample) return null
  try {
    return localStorage.getItem('interview-notes.v1')
  } catch {
    return null
  }
}
function startup() {
  if (connected && params.has('key')) sessionStorage.setItem('notes.connection', creds)
  if (params.has('key') || params.has('example') || !location.hash || (demo && location.hash === '#practice')) {
    const address = params.get('to') || (demo ? 'start' : '')
    const selected =
      connected && demo ? '?example=1' : preview ? '?preview=' + encodeURIComponent(preview) : ''
    history.replaceState(null, '', location.pathname + selected + (address ? '#' + address : ''))
  }
}
function popup(title, content) {
  const modal = byID('notes-dialog')
  modal.innerHTML =
    '<header><h2>' +
    escapeText(title) +
    '</h2><button id="dismiss-notes">关闭 ×</button></header><section>' +
    content +
    '</section>'
  byID('dismiss-notes').onclick = () => modal.close()
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function opener(text, label = '复制开场白') {
  return (
    '<div class="starter"><p>' +
    escapeText(text) +
    '</p><button data-copy>' + escapeText(label) + '</button></div>'
  )
}
const install =
  '请在这台电脑上安装面试手记\nhttps://github.com/Nevery-qiao/interview-workbench\n先读 AGENTS.md 和 docs/install.md。检查已有安装，保留我的资料和其他技能。验证两份技能和工作台后，把本机链接发给我。等我明确同意收录并通过审阅后再写入。'
const startProject = '我想整理一个项目。请先看我们刚才聊的内容，帮我分清我做的决定和团队的工作。缺什么先问最重要的一处。'
const startInterview = '这是岗位描述和投递简历。请先和我聊业务和岗位。等我确认重点后，再一起挑项目、准备追问。'
function installation() {
  popup(
    '让你的 AI 助手安装面试手记',
    '<div class="setup-install"><p>把这段话发给能在这台电脑上运行命令的助手，例如 Codex 或 Claude Code。需要 Python 3.9 或更高版本。</p>' +
    opener(install,'复制安装说明') +
    '</div><h3>收到本机链接后</h3><p>第一次安装会看到空的工作总表。回到刚才的对话，挑一个项目聊，或者直接发岗位截图和简历。你不用先填表。</p>' +
    '<p>「项目整理」帮你记下做过的事，「面试备战」帮你选项目、练回答。你同意收录后，助手会分别请两位读者核对事实和表达。缺少审阅意见时先看草稿。</p>' +
    '<p>这里的书屋是示例。个人材料只交给你信任的助手。</p>' +
    '<a href="https://github.com/Nevery-qiao/interview-workbench/blob/main/docs/guide.md">查看图文指南 ↗</a>'
  )
}
function guide() {
  const sample = demo ?
    '<p>这是面试手记的示例工作台。书屋经历是为演示编写的。试改的内容刷新后清空。</p>' +
    '<h3>顺着一件事看下去</h3><p>先看书屋为什么暂缓推广。展开原文，按 / 搜 41%，核对两批读者人数。回到一面，在「全部资料」里查项目和方法。</p>' +
    '<button data-go="book?ref=work%2Fstage3%2Fchild%2Fw32">查看试点决定 →</button> ' +
    '<button data-go="prep/first">打开一面 →</button> <button data-go="start">回到示例首页 →</button>' +
    '<h3>开始整理自己的经历</h3><p>把下面这段发给能在你电脑上运行命令的 AI 助手。装好后打开它发来的本机链接。</p>' +
    opener(install,'复制安装说明') :
    '<p>这是你的本机工作台。把下面任意一句发给帮你安装的 AI 助手。你也可以直接发简历、岗位截图或项目材料。</p>'
  popup(
    '怎样使用面试手记',
    sample +
    '<h3>平时用「项目整理」记经历</h3>' + opener(startProject) +
    '<p>由你决定收录哪些段落。助手负责核对结构与引用，再分别请两位读者检查事实和表达。通过后写入工作总表，发回对应段落。在网页上改字后点「暂存」，回到对话告诉助手要收录哪一句。</p>' +
    '<h3>有岗位就用「面试备战」</h3>' + opener(startInterview) +
    '<p>请助手保存进度后，可从「备战总账」接着聊。确认收录这场面试后，点「全部面试」选场次。左栏看重点，项目上方的「追问速查」查本场问题。悬停「全部资料」可以看其他项目和方法，仍留在这场面试。</p>' +
    '<h3>临时查一句话</h3><p>按 / 或 ⌘K 搜问法或数字。短证据可以预览，按 Esc 关闭。点「查看原文」在正文读，浏览器后退回到刚才的位置。</p>' +
    (!demo ? '<button data-sample>打开示例工作台 →</button>' : '')
  )
}

function saveAs(name, data) {
  const a = document.createElement('a')
  a.download = name
  a.href = URL.createObjectURL(data)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
async function progress() {
  if (demo) {
    popup(
      '示例总账',
      '<p>这是虚构示例，正式版在这里分场次显示五步讨论、待讨论项、已确认结论和实际试讲。示例不会读取你的个人资料。</p>',
    )
    return
  }
  const info = await (await deskRequest('/api/progress')).json()
  popup(
    '备战总账与改稿记录',
    '<p>待处理草稿 ' +
      info.drafts +
      ' 处 · 定稿字段 ' +
      info.locks.length +
      ' 项 · 冻结 ' +
      info.frozen.length +
      ' 项</p>' +
      (Object.keys(info.proposals).length
        ? '<h3>审阅进度</h3>' +
          Object.entries(info.proposals)
            .map(
              ([id, status]) =>
                '<p>' +
                escapeText(id) +
                '　' +
                escapeText(
                  {
                    candidate: '候选',
                    reviewing: '审阅中',
                    reviewed: '双审通过，待发布',
                    revise: '待返修',
                  }[status] || status,
                ) +
                '</p>',
            )
            .join('')
        : '') +
      (Object.keys(info.ledgers).length
        ? Object.values(info.ledgers)
            .map((t) => '<pre>' + escapeText(t) + '</pre>')
            .join('')
        : '<p>尚无面试记录。给助手发送 JD，先讨论业务和岗位。未确认的建议不进入项目原文。</p>') +
      '<button data-backup>备份本机文字库与审阅记录</button>',
  )
}
async function files() {
  const items = (await (await deskRequest('/materials')).json()).files
  popup(
    '本机材料箱',
    '<p>文件保留在这台电脑。也可把原件直接发给能阅读它的 Agent。不要上传保密信息。</p><input id="local-files" type="file" multiple><p id="upload-status"></p>' +
      items
        .map(
          (f) =>
            '<p>' +
            escapeText(f.name) +
            ' · ' +
            (f.processed ? '已整理' : '待处理') +
            ' <button data-raw="' +
            escapeText(f.id) +
            '">下载副本</button> <button data-remove="' +
            escapeText(f.id) +
            '">移除副本</button></p>',
        )
        .join('') +
      opener(
        '请读取我放到材料箱的这批文件，先列出值得整理的项目和最关键的一处缺口，等我确认再写入。',
      ),
  )
  byID('local-files').onchange = async (event) => {
    const list = Array.from(event.target.files)
    for (const f of list) {
      const res = await deskRequest(
        '/materials?name=' + encodeURIComponent(f.name) + '&kind=auto',
        { method: 'POST', body: f },
      )
      if (!res.ok) {
        byID('upload-status').textContent = (await res.json()).error || '无法保存该文件'
        return
      }
    }
    files()
  }
}
async function original(id, container) {
  const meta = (await (await deskRequest('/materials')).json()).files.find((x) => x.id === id)
  if (!meta) {
    container.textContent = '没有找到原件副本，文字仍然可读。'
    return
  }
  const res = await deskRequest('/original?id=' + encodeURIComponent(id))
  if (!res.ok) {
    container.textContent = '无法读取副本。'
    return
  }
  const blob = await res.blob(),
    ext = meta.name.split('.').pop().toLowerCase()
  if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
    const img = new Image()
    const u = URL.createObjectURL(
      blob.slice(0, blob.size, 'image/' + (ext === 'jpg' ? 'jpeg' : ext)),
    )
    img.onload = () => URL.revokeObjectURL(u)
    img.src = u
    img.alt = meta.name
    img.style.maxWidth = '100%'
    container.after(img)
  } else saveAs(meta.name, blob)
}
function installTools() {
  const nav = document.createElement('div')
  nav.className = 'local-tools'
  nav.innerHTML =
    '<button data-go="prep">全部面试</button><button data-resumes>简历</button>' +
    (demo ? '<button data-install>如何安装</button>' : '<button data-conversation>对话开场白</button>') +
    '<button data-progress>备战总账</button>' +
    (!demo ? '<button data-materials>材料箱</button>' : '') +
    '<button data-guide>使用说明</button>' +
    (demo
      ? '<span>示例资料 · 刷新后还原</span>'
      : preview
        ? '<span>候选预览 · 未发布</span>'
        : '<span>本机资料库 · 修改只暂存</span>')
  if (oldData()) {
    const button = document.createElement('button')
    button.textContent = '导出旧版离线记录'
    button.onclick = () =>
      saveAs('面试手记-旧版备份.json', new Blob([oldData()], { type: 'application/json' }))
    nav.append(button)
  }
  if (demo) {
    const home = document.createElement('button')
    home.dataset.home = ''
    home.dataset.go = 'start'
    home.textContent = '示例首页'
    nav.prepend(home)
  }
  if (demo) document.body.classList.add('example-workbench')
  byID('sidebar').append(nav)
  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button')
    if (!b) return
    const d = b.dataset,
      modal = byID('notes-dialog')
    if (d.go !== undefined) {
      if (modal.open) modal.close()
      location.hash = d.go
    }
    if (d.guide !== undefined) guide()
    if (d.install !== undefined) installation()
    if (d.sample !== undefined) window.open(location.pathname + '#example=1', '_blank', 'noopener')
    if (d.progress !== undefined) progress()
    if (d.materials !== undefined) files()
    if (d.raw !== undefined) original(d.raw, b)
    if (
      d.remove !== undefined &&
      confirm('只移除材料箱中的副本？已关联的项目可能无法再查看该原件。')
    ) {
      await deskRequest('/remove', { method: 'POST', body: d.remove })
      files()
    }
    if (d.backup !== undefined) {
      const res = await deskRequest('/api/backup')
      if (res.ok) saveAs('面试手记-完整备份.json', await res.blob())
    }
    if (d.resumes !== undefined) {
      const docs = livePayload?.resumes || []
      if (!docs.length)
        popup(
          '还没有简历',
          '<p>把准备投递的简历交给助手。不同岗位可以保留不同版本，选为参考版不代表已投递。</p>',
        )
      else location.hash = 'resume/' + docs[0].id
    }
    if (d.conversation !== undefined) {
      const current = byID('app').querySelector('h1')?.textContent?.trim().slice(0, 70)
      const phrase = '请读面试手记里已有的原文，保留已确认的内容。'
      popup(
        '复制到你的 AI 助手',
        opener(
          phrase +
            '结合「' +
            (current || '这个项目') +
            '」，先问我最关键的一处取舍。先讨论，不写进工作台。',
        ) +
          opener(phrase + '我准备一场新面试。我们先看业务和岗位，再一步一步定复习范围。') +
          opener(phrase + '请当面试官，只问我一题。等我实际回答后再继续追问。') +
          '<p>如果只是讨论，不会覆盖正式记录。你明确同意收录后，助手检查内容、安排独立审阅，通过后再写入。</p>',
      )
    }
    if (d.copy !== undefined) {
      const el = b.previousElementSibling
      try {
        await navigator.clipboard.writeText(el.textContent)
        b.textContent = '已复制'
      } catch {
        window.getSelection().selectAllChildren(el)
        b.textContent = '已选中，请手动复制'
      }
    }
  })
}
window.addEventListener('hashchange', () => {
  if (connected && location.hash.startsWith('#key=')) location.reload()
})
startup()
installTools()
