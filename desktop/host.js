// Standalone example and local connected edition use the same desktop client.
const connected = document.documentElement.dataset.shared === 'true'
const params = new URLSearchParams(location.hash.slice(1))
const mode = new URLSearchParams(location.search)
const demo = !connected || params.has('example') || (!params.has('key') && mode.has('example'))
const preview = demo ? '' : (params.has('key') ? params.get('preview') : mode.get('preview')) || ''
const workspacePrefix =
  'notes.' + (demo ? 'example' : preview ? 'preview.' + preview : 'library') + '.'
const onlineExample = !connected && ['http:', 'https:'].includes(location.protocol)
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
  if (params.has('key') || params.has('example') || !location.hash) {
    const address = params.get('to') || (demo ? 'book' : '')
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
function opener(text) {
  return (
    '<div class="starter"><p>' +
    escapeText(text) +
    '</p><button data-copy>复制开场白</button></div>'
  )
}
const install =
  '请从 https://github.com/Nevery-qiao/interview-workbench 安装面试手记。按 docs/install.md 检查本机和已有资料，配置两个技能。给我本机链接，先讨论，等我确认写入范围再发布。'
function guide() {
  popup(
    '第一次用面试手记',
    '<p>' +
      (demo
        ? '这里是独立的虚构样例。所有暂存只用于试读，刷新后清空。'
        : '这里是本机正式资料库。网页修改先暂存，Agent 按你的确认范围接收。') +
      '</p>' +
      '<h3>先看一份完整项目</h3><p>点「主要工作」，先顺着 01 至 03 读一次，再展开 3.2。按 / 或 ⌘K 搜 41%，看两批读者的分母与同期活动。按 Esc 返回。</p>' +
      (demo
        ? '<button data-go="book?ref=work%2Fstage3%2Fchild%2Fw32">打开示例 3.2 →</button>'
        : '<button data-sample>打开独立示例 →</button>') +
      (demo ? '<button data-go="prep/first">试读一面 · 全部资料 →</button>' : '') +
      '<h3>在自己的 Agent 中讨论</h3><p>先提供你愿意交给助手的原始材料。已有经历以工作台的正式阅读页和你最新的更正为准。</p>' +
      (demo ? opener(install) : '') +
      opener(
        '我想整理一个项目。请先读工作台里已经写好的原文，帮我梳理目标、分工、决定和依据。先讨论结构，不写正式库。',
      ) +
      opener(
        '这是我实际投递的简历和岗位描述。请先跟我聊清楚业务和岗位，再逐步选项目、定追问和优先级。',
      ) +
      '<h3>讨论清楚后再收录</h3><p>助手先给你看草稿。确认收录范围后，它会检查格式与引用，分别请两位独立读者核对事实和表达。审阅通过后，助手写入资料库。网页改稿先暂存，接收后保留原字并上锁。</p>' +
      '<h3>准备这次面试</h3><p>从「全部面试」选一场，面试中可点左上角的场次名切换。左栏列出重点项目和本场问题。当前项目点正文上方的「追问速查」，其他项目点左栏题数。临时查其他经历、问答或方法时，悬停「全部资料」，点击可固定。查完仍在这场面试里。</p><h3>找原文，再回到原题</h3><p>按 / 或 ⌘K 搜题名或数字。整题在正文里读，浏览器后退回原处。数字、段落可先预览，按 Esc 关闭，或点「查看原文」。再按 / 接着搜，清空关键词可看本场问题。要离开这一场，点「个人资料库」，从左上角返回面试。</p>' +
      '<p>保管好本机链接。升级前先备份，原件副本在本机材料箱中单独保管。</p>',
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
    '<button data-conversation>和 Agent 聊</button><button data-progress>备战总账</button>' +
    (!demo ? '<button data-materials>材料箱</button>' : '') +
    '<button data-guide>使用说明</button>' +
    (demo
      ? '<span>虚构示例 · 改动只保留到刷新</span>'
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
  if (onlineExample && location.pathname.endsWith('/demo/')) {
    const home = document.createElement('a')
    home.className = 'practice-return'
    home.href = '../'
    home.textContent = '返回在线练习'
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
      const phrase = demo
        ? '这是虚构演练，不读写我的真实资料。'
        : '请读面试手记当前生效的原文，保留已确认内容。'
      popup(
        '回到 Agent 对话',
        opener(
          phrase +
            '结合「' +
            (current || '这个项目') +
            '」，先问我最关键的一处取舍。只讨论，不发布。',
        ) +
          opener(phrase + '我准备一场新面试。我们先看业务和岗位，再一步一步定复习范围。') +
          opener(phrase + '请当面试官，只问我一题。等我实际回答后再继续追问。') +
          '<p>如果只是讨论，不会覆盖正式记录。收到明确写入要求后，助手按块对稿、机检、独立审阅和确认。</p>',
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
