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
let acceptedVersion,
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
        // Table cells have no separating text nodes. Keep adjacent numbers distinct in results.
        fragment.querySelectorAll('td,th').forEach(cell=>cell.append(cell.nextElementSibling?' · ':' '))
        fragment.querySelectorAll('p,li,br').forEach(item=>item.after(' '))
        const words = doc.title + ' ' + fragment.textContent.replace(/\s+/g,' ').trim()
        const body = words.toLowerCase()
        let pos = body.indexOf(term)
        if (/^\d/.test(term)) {
          while (pos>=0 && (/[\d.]/.test(body[pos-1] || '') ||
            (/\d$/.test(term) && /[\d.]/.test(body[pos+term.length] || ''))))
            pos=body.indexOf(term,pos+1)
        }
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
        if (!Object.keys(draft.fields).length && !draft.note) {
          delete draftCache[draft.key]
          return response({ edit:null })
        }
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
    if (u.pathname === '/api/workbench' || u.pathname === '/api/health') u.searchParams.set('preview', preview)
    if (u.pathname === '/api/drafts')
      return response(
        options.method ? { error: '候选为只读预览，请回到正式页面暂存。' } : { edits: {} },
        options.method ? 403 : 200,
      )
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
// Line icons share the reader's colour and follow the size of their labels.
const notesPaths = {
  search: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM15.3 15.3 21 21',
  guide: 'M3 5c3.7-1.2 6.7-.7 9 1.2C14.3 4.3 17.3 3.8 21 5v14c-3.7-1.2-6.7-.7-9 1.2-2.3-1.9-5.3-2.4-9-1.2ZM12 6v14',
  project: 'M3 7V5a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 9h18',
  resume: 'M6 3h8l4 4v14H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm7 0v5h5M9 12h5M9 16h5',
  interview: 'M8 4h8M6 6H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h4v3l5-3h7a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-2M8 11h8M8 14h4',
  progress: 'M6 4h12a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2-2v4M16 2v4M4 9h16m-11 5 2 2 4-4',
  files: 'M3 13h5l1.5 3h5l1.5-3h5M3 13l3-9h12l3 9v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z',
  copy: 'M9 8h10a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Zm-5 8V4a1 1 0 0 1 1-1h10',
  go: 'M5 12h13m-5-5 5 5-5 5',
  down: 'm6 9 6 6 6-6',
  back: 'M19 12H5m6-6-6 6 6 6',
  yes: 'm5 12 4 4L19 6',
  circle: 'M21 12A9 9 0 1 1 3 12a9 9 0 0 1 18 0Zm-9-4v.5m0 3v5',
  add: 'M12 4v16M4 12h16',
  close: 'M6 6l12 12M6 18 18 6',
  open: 'M6 18 18 6M7 6h11v11',
  archive:'M3 4h18v4H3ZM5 8v11h14V8m-9 4h4',
  note: 'M14 3H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M9 15l4-1 8-8-3-3-8 8Z',
}
function notesIcon(name) {
  return '<svg class="notes-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + notesPaths[name] + '"/></svg>'
}

function popup(title, content) {
  const modal = byID('notes-dialog')
  modal.innerHTML =
    '<header><h2 id="panel-title">' +
    escapeText(title) +
    '</h2><button type="button" id="dismiss-notes" aria-label="关闭">'+notesIcon('close')+'</button></header><section>' +
    content +
    '</section>'
  byID('dismiss-notes').onclick = () => modal.close()
  modal.onclick = e => {
    if (e.target===modal && e.clientX<modal.getBoundingClientRect().left) modal.close()
  }
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function opener(text, label = '复制开场白') {
  return (
    '<div class="starter"><p>' +
    escapeText(text) +
    '</p><button type="button" data-copy aria-live="polite">'+notesIcon('copy')+'<span>' + escapeText(label) + '</span></button></div>'
  )
}
// Keep the next control still while the message changes, even in a narrow guide.
async function copyForAssistant(button) {
  const id=button.dataset.copy
  const text=id ? byID(id) : button.previousElementSibling
  const recovery=button.closest('.unsaved-copy')?.querySelector('[role=status]')
  if (!text) return
  if (!button.dataset.label) button.dataset.label=button.textContent.trim()
  const label=button.dataset.label
  const display=(icon,message)=>{
    button.innerHTML=notesIcon(icon)+'<span>'+escapeText(message)+'</span>'
  }
  clearTimeout(button._copyReset)
  let manual=false
  try {
    await navigator.clipboard.writeText(text.textContent)
    display('yes',id?'已复制指令':'已复制')
    if (recovery) recovery.textContent='已复制。重新打开本页后，再对照最新草稿合并。'
  } catch {
    manual=true
    if (id && text.hidden) document.querySelector('[data-reveal="install-copy"]')?.click()
    if (!text.isConnected) return
    const selection=window.getSelection()
    selection?.selectAllChildren(text)
    display('copy',selection?.toString()?'请手动复制':'请选中复制')
    if (recovery) recovery.textContent='请先手动复制上面的文字，确认保留后再重新打开本页。'
    text.scrollIntoView({block:'nearest'})
  }
  button._copyReset=setTimeout(()=>display('copy',label),manual?8000:3100)
}
const install =
  '请在这台电脑上安装面试手记\nhttps://github.com/Nevery-qiao/interview-workbench\n先读 AGENTS.md 和 docs/install.md。\n先检测本机助手和已有安装，只连接当前助手，保留我的资料和其他技能。\n验证两份技能和工作台，发我本机链接和新对话要打开的文件夹。\n告诉我你能否开独立子会话。我同意收录后，请分别安排两个独立会话核对事实和表达。都通过后再写入。'
const startProject = '我想整理一个项目。请先看我们刚才聊的内容，帮我分清我做的决定和团队的工作。如果信息不够，先问最关键的一点。'
const startInterview = '这是岗位描述和投递简历。请先和我聊业务和岗位。等我确认重点后，再一起挑项目、准备追问。'
const startReview = '请看看这份候选稿还缺哪一步。能开独立子会话的话，请直接安排审阅，改好交回原来的读者。只有我能新开聊天时，请分别准备核对事实和检查表达的材料，告诉我怎样交回意见。'
function saveAs(name, data) {
  const a = document.createElement('a')
  a.download = name
  a.href = URL.createObjectURL(data)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
function localMessage(error) {
  return error instanceof TypeError ? '暂时连不上本机工作台，请让助手重新打开本机链接。' : error.message
}
async function localRequest(path, options) {
  const res=await deskRequest(path,options)
  const result=await res.json().catch(()=>null)
  if (res.status===403) throw new Error('本机链接已失效。请让助手重新打开工作台。')
  if (!res.ok || !result) throw new Error(result?.error || '工作台暂时无法读取。请稍后重试。')
  return result
}

function ledgerView(record, open, current) {
  // Older servers return a plain text report. No Markdown or HTML from the user is executed.
  if (typeof record==='string') {
    const [heading,...body]=record.split('\n')
    return '<details class="ledger-entry"'+(open?' open':'')+'><summary><h3>'+
      escapeText(heading.replace(/^# /,''))+'</h3>'+notesIcon('down')+'</summary><p>'+
      escapeText(body.join('\n').trim())+'</p></details>'
  }
  const pending=record.modules.filter(item=>item.status==='待讨论').length
  const questions=record.steps.filter(step=>step.open && !step.skip)
  const data=record.details.map(([label,value])=>'<dt>'+escapeText(label)+'</dt><dd>'+escapeText(value)+'</dd>').join('')
  const meta=data?'<details class="ledger-context"><summary>岗位与面试信息'+notesIcon('down')+'</summary><dl>'+data+'</dl></details>':''
  const steps=record.steps.map((step,index)=>{
    const confirmation=step.confirmed || step.skip
    const state=step.confirmed?'已确认':step.skip?'已跳过':'等待反馈'
    const evidence=step.evidence?.length ? '<p><b>依据</b>'+escapeText(step.evidence.join('、'))+'</p>' : ''
    const words=confirmation ? '<p><b>'+(step.confirmed?'本人确认':'本人指定跳过')+'</b>'+escapeText(confirmation)+'</p>' : ''
    const more=evidence || words ? '<details class="ledger-trace"><summary>'+
      (evidence && words?'依据与原话':evidence?'查看依据':'查看原话')+notesIcon('down')+'</summary>'+evidence+words+'</details>' : ''
    return '<section class="ledger-step"><span aria-hidden="true">0'+(index+1)+'</span>'+
      '<div><div class="ledger-line"><h4>'+escapeText(step.label)+'</h4><small'+(confirmation?'':' class="waiting"')+'>'+state+'</small></div>'+
      '<p>'+escapeText(step.conclusion)+'</p>'+
      (step.open?'<p class="ledger-open"><b>待讨论</b>'+escapeText(step.open)+'</p>':'')+more+'</div></section>'
  }).join('')
  const names=new Map((livePayload?.cards || []).map(card=>[card.card_id,card.title]))
  const modules=record.modules.map(m=>'<div class="ledger-module"><div class="ledger-line"><strong>'+escapeText(names.get(m.name) || m.name)+
    '</strong><small'+(m.status==='待讨论'?' class="waiting"':'')+'>'+escapeText(m.status==='已落台'?'已收录':m.status)+
    '</small></div>'+(m.note?'<p>'+escapeText(m.note)+'</p>':'')+'</div>').join('')
  const rehearsals=record.practice.map(item=>'<details class="ledger-rehearsal"><summary>'+escapeText(item.q)+notesIcon('down')+
    '</summary><p><b>我的回答</b>'+escapeText(item.a)+'</p>'+
    (item.feedback?'<p><b>反馈</b>'+escapeText(item.feedback)+'</p>':'')+'</details>').join('')
  const subtitle=[current?'当前面试':'',pending?pending+' 项待讨论':questions.length?'有问题待讨论':'',
    record.practice.length?record.practice.length+' 次试讲':''].filter(Boolean).join(' · ')
  const next='请打开面试手记里「'+record.title+'」的备战总账。'+
    (pending || questions.length ? '先从待讨论的问题里挑最重要的一题，结合已有原文和我接着聊。' :
      '先看上次聊到哪一步，再帮我挑出这场面试最值得练的一个问题。')
  return '<details class="ledger-entry"'+(open?' open':'')+'><summary><div><h3>'+escapeText(record.title)+'</h3>'+
    (subtitle?'<small>'+escapeText(subtitle)+'</small>':'')+'</div>'+notesIcon('down')+'</summary>'+
    meta+steps+(modules?'<section class="ledger-block"><h4>各项进度</h4>'+modules+'</section>':'')+
    (rehearsals?'<section class="ledger-block"><h4>实际试讲</h4>'+rehearsals+'</section>':'')+
    (record.feedback?'<section class="ledger-block"><h4>面后反馈</h4><p>'+escapeText(record.feedback)+'</p></section>':'')+
    '<details class="another-session ledger-continue"><summary>和助手接着聊'+notesIcon('down')+'</summary>'+opener(next)+'</details></details>'
}

async function panelRequest(title,render,retry) {
  const modal=byID('notes-dialog')
  popup(title,'<p role="status">正在读取…</p>')
  const container=modal.querySelector(':scope > section')
  try {
    const html=await render()
    if (!modal.open || !container.isConnected) return
    container.innerHTML=html
    return container
  } catch (error) {
    if (!modal.open || !container.isConnected) return
    container.innerHTML='<p role="alert">'+escapeText(localMessage(error))+'</p><button type="button" data-retry>重新读取</button>'
    container.querySelector('[data-retry]').onclick=retry || (()=>files())
  }
}

let previewOutcome=null
function previewMessage() {
  const step=previewOutcome?.step
  const published=step==='read'
  const label=published?'这版已经收录。这里保留的是当时的预览。':
    step==='closed'?'这份候选稿已结束。请在审阅进度里查看其他版本。':
    step==='refresh'?'原文或讨论记录已更新。请让助手重新核对这份候选稿。':
    '候选预览 · 尚未收录。若需修改，请回到对话告诉助手。'
  const route=published && previewOutcome.route?'#'+previewOutcome.route:''
  return notesIcon('note')+'<span>'+label+'</span>'+
    '<button type="button" data-progress>查看审阅进度</button>'+
    '<a href="'+escapeText(location.pathname+route)+'">'+(route?'查看正式原文':'返回资料库')+'</a>'
}
function reviewStep(state,checks,step) {
  if (step==='refresh')
    return ['需要重新核对','原文或总账有更新。请先找出改动，按最新版重新整理，保留我的手改。']
  if (state==='revise')
    return ['需要修改','请按原来的审阅意见修改，交回原审阅者复核。修改前先让我看需要改的地方。']
  if (state==='reviewed')
    return ['审阅通过，等待收录','请核对最新版本和我已经同意收录的范围。只处理已获授权的内容，收录后把对应的原文链接发给我。']
  if (checks && !checks.direction)
    return ['待核对范围','请让我看这份候选稿，说明打算收录哪一段。如果我已经确认过范围，按原来的约定继续。']
  if (checks && !checks.checked)
    return ['待检查内容和引用','请先检查这版文字和引用，再安排事实和表达两项独立审阅。']
  const missing=checks?.facts==='pass'?'表达':checks?.reading==='pass'?'事实':''
  const request=missing?'请接着安排'+missing+'审阅，保留已经收到的意见。':
    '请分别安排事实和表达审阅。'
  return [missing?'还需核对'+missing:'等待独立审阅',request+
    '请先看平台能否开独立子会话。能开就请你分派并收回意见，需要修改就请原审阅者复核。不能开再告诉我怎样转交。']
}

function taskPicker(id,panels) {
  if (!panels?.length) return ''
  const names={facts:'核对事实',reading:'检查表达'}
  const buttons=panels.map(panel=>'<button type="button" data-review-task="'+panel+
    '" aria-pressed="false">'+names[panel]+'</button>').join('')
  return '<details class="review-help manual-review" data-ticket="'+escapeText(id)+'">'+
    '<summary>自己新建会话审阅'+notesIcon('down')+'</summary>'+
    '<p>'+(panels.length===2?'同一个 AI 平台就可以。新建两个空白会话，每个只发一份任务。':
      '另一项已经通过。只把剩下的任务发给独立审阅者。')+
    '返修时回到原来负责这一项的会话。</p>'+
    '<div class="task-choices" role="group" aria-label="选择要转交的审阅任务">'+buttons+'</div>'+
    '<div class="task-content" aria-live="polite"></div>'+
    '<p class="panel-note">把回复原样带回最初的对话，说明是哪一个会话给的意见。网页不会发送材料或代替你同意收录。</p></details>'
}

async function showReviewTask(button) {
  const section=button.closest('.manual-review')
  const card=section.querySelector('.task-content')
  const role=button.dataset.reviewTask
  const ticket=section.dataset.ticket
  const request={}
  section._request=request
  section.querySelectorAll('[data-review-task]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
  card.innerHTML='<p role="status">正在准备这份任务…</p>'
  const active=()=>section.isConnected && section.open && section._request===request && byID('notes-dialog').open
  try {
    const result=await localRequest('/api/review-task?ticket='+encodeURIComponent(ticket)+'&panel='+role)
    if (!active()) return
    const warning=role==='facts'?'含本人补充和现行原文。先检查能否分享，只发给核对事实的会话。':
      '只发给检查表达的会话。不要补发原始资料或另一份意见。'
    card.innerHTML='<p class="task-warning">'+warning+'</p>'+
      opener(result.text,role==='facts'?'复制事实任务':'复制表达任务')
    const text=card.querySelector('.starter p')
    text.tabIndex=0
    text.setAttribute('role','region')
    text.setAttribute('aria-label',role==='facts'?'事实任务全文':'表达任务全文')
  } catch(error) {
    if (!active()) return
    card.innerHTML='<p role="alert">'+escapeText(localMessage(error))+'</p>'
  }
}

function reviewList(info) {
  const entries=Object.entries(info.proposals)
  if (!entries.length) return '<p class="panel-note">没有等待处理的候选稿。</p>'
  const rows=entries.map(([id,state])=>{
    const scope=info.scopes?.[id] || livePayload?.agenda?.find(item=>item.ticket===id)?.scope || '候选稿'
    const item=info.pending?.[id]
    const [status,next]=reviewStep(state,info.checks?.[id],item?.step)
    const prompt='请接着处理面试手记里的「'+scope+'」（候选稿编号 '+id+'）。'+next
    const heading=item?.title && !scope.includes(item.title)?
      '<p class="review-context">'+escapeText(item.title)+'</p>':''
    const url=item?.route && item.step!=='refresh' && id!==preview ?
      '<button type="button" class="view-proposal" data-proposal-url="?preview='+encodeURIComponent(id)+'#'+
        escapeText(item.route)+'">查看候选稿'+notesIcon('go')+'</button>':''
    return '<li>'+heading+'<div class="review-title"><span>'+escapeText(scope)+'</span><strong>'+status+'</strong></div>'+
      url+'<details class="review-help lead-review"><summary>查看给助手的开场白'+notesIcon('down')+'</summary>'+opener(prompt)+'</details>'+
      taskPicker(id,item?.panels)+'</li>'
  }).join('')
  const list='<ul class="review-list">'+rows+'</ul>'
  if (entries.every(([,status])=>status==='reviewed')) return list
  return list+
    '<details class="review-help review-solo"><summary>只用一个 AI，怎么审阅？'+notesIcon('down')+'</summary>'+
    '<p>先让当前助手安排。它能开独立子会话时，会把两份任务分别交给不同的读者，你留在原对话等结果就行。</p>'+
    '<p>只能自己新建会话时，展开「自己新建会话审阅」。一位对照材料核对事实，另一位只读成稿，判断哪里读不懂。</p>'+
    '<p>暂时没有独立读者，也可以保存进度、看预览和试讲。两项都通过后，助手才能按你的授权收录。</p></details>'
}

async function progress(session='') {
  if (demo) return
  const pane=await panelRequest('备战总账',async()=>{
    const info=await localRequest('/api/progress?view=reader')
    const records=Object.entries(info.ledgers).sort(([a],[b])=>Number(b===session)-Number(a===session))
    const body=records.map(([id,record])=>ledgerView(record,records.length===1 || id===session,id===session)).join('')
    const reviews=reviewList(info)
    const hasProposals=Object.keys(info.proposals).length>0
    const stats=[['暂存草稿',info.drafts,'处'],['已锁定',info.locks.length,'处'],['已定稿',info.frozen.length,'项']]
    const count=stats.map(([label,n,unit])=>'<div><dt>'+label+'</dt><dd>'+n+' <small>'+unit+'</small></dd></div>').join('')
    const ledgers=body?'<p class="panel-intro">这里记录你和助手聊过的内容。已收录的部分可以在工作台里复习。</p>'+body:
      hasProposals || info.drafts ? '<p class="panel-note">还没有保存面试进度。平时整理项目也能在这里查看草稿和审阅状态。</p>' :
      '<div class="panel-empty">'+notesIcon('progress')+'<h3>还没有保存讨论进度</h3><p>发给助手一份岗位描述或截图，聊完后请它把讨论进度记在这里。下次可以从上次的问题接着聊。</p></div>'+
      opener('请把我们刚讨论的岗位、已确认的判断和没聊完的问题，记在面试手记的备战总账里。先保留讨论进度。')
    const reviewSection='<h3>草稿与审阅</h3><dl class="record-stats">'+count+'</dl>'+
      (info.drafts?'<p class="panel-note">暂存的文字还没写入正式记录。在项目的「改稿」里点「查看差异」，能逐句对照原文。</p>':'')+reviews
    return (hasProposals && !session?reviewSection+ledgers:ledgers+reviewSection)+
      '<div class="panel-end"><button type="button" data-backup>'+notesIcon('archive')+'备份文字和审阅记录</button>'+
      '<p class="panel-note" role="status">不含材料箱里的原件。请把备份保存在安全的位置。</p></div>'
  },()=>progress(session))
  if (!pane) return
  for (const group of pane.querySelectorAll('.manual-review')) {
    group.ontoggle=()=>{
      if (group.open) return
      group._request=null
      group.querySelector('.task-content').replaceChildren()
      group.querySelectorAll('[data-review-task]').forEach(b=>b.setAttribute('aria-pressed','false'))
    }
  }
  byID('notes-dialog').addEventListener('close',()=>{
    pane.querySelectorAll('.task-content').forEach(el=>el.replaceChildren())
  },{once:true})
}

const materialTypes = '.jpg,.jpeg,.png,.webp,.heic,.tif,.tiff,.pdf,.txt,.md,.csv,.docx,.pptx,.xlsx,.doc,.ppt,.xls,.rtf,.pages,.odt'
function fileEntry(file) {
  const id=escapeText(file.id)
  const name=escapeText(file.name)
  const type=escapeText(file.name.split('.').pop().toUpperCase())
  const image=/\.(?:png|jpe?g|webp)$/i.test(file.name)
  const state=file.processed?'已整理':'待整理'
  return '<li class="material-row" data-done="'+Number(file.processed)+'"><div class="material-main">'+
    '<span class="material-type" aria-hidden="true">'+type+'</span>'+
    '<span class="material-name"><bdi>'+name+'</bdi></span><small class="'+(file.processed?'done':'')+'">'+
    state+'</small></div>'+
    '<div class="material-controls">'+
    (image?'<button type="button" data-raw="'+id+'" data-picture aria-expanded="false" aria-label="预览 '+name+'">预览图片</button>':'')+
    '<button type="button" data-raw="'+id+'" data-download aria-label="下载 '+name+' 的副本">下载副本</button>'+
    '<button type="button" data-remove="'+id+'" aria-label="移除 '+name+' 的副本">移除副本</button>'+
    '<p class="material-notice" role="status"></p></div>'+
    '<div class="remove-check" hidden><p>只移除这份副本？项目里将无法再打开它。电脑上的原文件和已收录的文字都会保留。</p>'+
    '<button type="button" data-keep>取消</button><button type="button" data-confirm-remove="'+id+'">确认移除</button></div></li>'
}

function materialList(items) {
  if (!items.length) return ''
  const waiting=items.filter(file=>!file.processed).length
  const all=items.length
  const control=(value,label,n)=>'<button type="button" data-list="'+value+'" aria-pressed="'+(value==='all')+'">'+label+' '+n+'</button>'
  const filter=waiting && waiting<all ? '<div class="material-filter" role="group" aria-label="按整理进度查看">'+
    control('all','全部',all)+control('0','待整理',waiting)+control('1','已整理',all-waiting)+'</div>':''
  return '<div class="material-heading"><h3>已放入 '+all+' 份材料</h3><small>最新的在前</small></div>'+
    filter+'<ul class="material-list">'+items.slice().reverse().map(fileEntry).join('')+'</ul>'
}

async function files(message='',failed=false,added=0) {
  if (demo) return
  const pane=await panelRequest('本机材料箱',async()=>{
    const items=(await localRequest('/materials')).files
    const waiting=items.filter(file=>!file.processed).length
    const prompt=added ? '请只看我刚放进面试手记材料箱的 '+added+' 份文件。' :
      waiting ? '请先看面试手记材料箱里我指定的待整理文件。' : '我会发给你几份材料。'
    const chat='<h3>回到刚才的对话</h3>'+opener(prompt+
      '能看出目标岗位就直接用。帮我区分岗位要求和我做过的事，先聊最值得补充的一点。等我同意收录再写进工作台。')
    const fileList=materialList(items)
    return '<p class="panel-intro">简历、岗位截图和项目文档可以直接发给助手。想把副本留在这台电脑上，也可以放在这里。</p>'+
      '<label class="file-field"><input type="file" id="local-files" multiple accept="'+materialTypes+'" aria-label="选择本机文件" aria-describedby="material-limit">'+
      notesIcon('add')+'<strong>选择文件</strong><span id="material-limit">图片、PDF、办公文档或文本，每份不超过 32 MB</span></label>'+
      '<p class="upload-status" id="upload-status" role="status" data-failed="'+failed+'">'+escapeText(message)+'</p>'+
      '<p class="panel-note material-privacy">网页只保存副本。助手能读哪些文件、是否会发送给模型服务，取决于你的授权和设置。</p>'+
      (items.length>3 && added?chat+fileList:fileList+chat)
  })
  if (!pane) return
  const input=pane.querySelector('#local-files')
  const status=pane.querySelector('#upload-status')
  if (message) {
    status.tabIndex=-1
    status.focus({preventScroll:true})
  }
  for (const button of pane.querySelectorAll('[data-list]')) {
    button.onclick=()=>{
      const filter=button.dataset.list
      pane.querySelectorAll('[data-list]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
      pane.querySelectorAll('.material-row').forEach(row=>{
        row.hidden=filter!=='all' && row.dataset.done!==filter
      })
    }
  }
  input.onchange=async event=>{
    const list=Array.from(event.target.files)
    if (!list.length) return
    input.disabled=true
    pane.querySelectorAll('[data-remove],[data-confirm-remove]').forEach(b=>b.disabled=true)
    status.dataset.failed='false'
    let done=0
    let problem=''
    for (const file of list) {
      status.textContent='正在保存 '+(done+1)+' / '+list.length+'　'+file.name
      try {
        if (!file.size || file.size>32*1024*1024)
          throw new Error(!file.size?'文件为空。':'单个文件不能超过 32 MB。')
        await localRequest('/materials?name='+encodeURIComponent(file.name)+'&kind=auto',{method:'POST',body:file})
        done++
      } catch (error) {
        problem=file.name+'　'+localMessage(error)
        if (list.length>done+1) problem+=' 后面的 '+(list.length-done-1)+' 份尚未处理。'
        if (done) problem+=' 已保存的文件不用再选。'
        break
      }
    }
    if (!pane.isConnected || !byID('notes-dialog').open) return
    const summary=(done?'本次已保存 '+done+' 份。':'')+problem
    if (done) await files(summary,Boolean(problem),done)
    else {
      status.textContent=summary
      status.dataset.failed='true'
      input.disabled=false
      input.value=''
      pane.querySelectorAll('[data-remove],[data-confirm-remove]').forEach(b=>b.disabled=false)
      input.focus({preventScroll:true})
    }
  }
}

async function removeLocal(button) {
  const row=button.closest('.material-row')
  if (!row) return
  const choice=row.querySelector('.remove-check')
  const controls=row.querySelector('.material-controls')
  if (!button.hasAttribute('data-confirm-remove')) {
    const ask=button.hasAttribute('data-remove')
    choice.hidden=!ask
    controls.hidden=ask
    row.querySelector(ask?'[data-keep]':'[data-remove]').focus()
    return
  }
  choice.querySelectorAll('button').forEach(b=>b.disabled=true)
  try {
    await localRequest('/remove',{method:'POST',body:button.dataset.confirmRemove})
    if (row.isConnected && byID('notes-dialog').open) await files('已移除材料箱中的副本。')
  } catch(error) {
    choice.querySelector('p').textContent=localMessage(error)+' 请重新打开材料箱查看保存状态。'
    choice.querySelector('[data-keep]').disabled=false
  }
}


function materialNotice(button, message) {
  let note=button.parentElement?.querySelector('.material-notice')
  if (!note && button.isConnected) {
    note=document.createElement('p')
    note.className='material-notice'
    note.setAttribute('role','status')
    button.after(note)
  }
  if (note) note.textContent=message
}

async function original(id, button) {
  // A document can have its own illustrations. Only close this button's preview.
  const previous=button._picture
  if (previous?.isConnected) {
    previous.remove()
    button._picture=null
    button.textContent=button.dataset.closedLabel
    if (button.dataset.closedName) button.setAttribute('aria-label',button.dataset.closedName)
    button.setAttribute('aria-expanded','false')
    return
  }
  materialNotice(button,'')
  const meta=(await localRequest('/materials')).files.find(x=>x.id===id)
  if (!meta) {
    materialNotice(button,'这份副本已不在材料箱里。已收录的文字仍可查看。')
    return
  }
  const res=await deskRequest('/original?id='+encodeURIComponent(id))
  if (!res.ok) throw new Error('无法读取副本。请重新打开材料箱确认文件还在。')
  const blob=await res.blob()
  if (!button.isConnected || button.closest('dialog:not([open]),[hidden]')) return
  const ext=meta.name.split('.').pop().toLowerCase()
  if (button.hasAttribute('data-download') || !['png','jpg','jpeg','webp'].includes(ext)) {
    saveAs(meta.name,blob)
    return
  }
  const img=new Image()
  const u=URL.createObjectURL(blob.slice(0,blob.size,'image/'+(ext==='jpg'?'jpeg':ext)))
  img.onload=()=>URL.revokeObjectURL(u)
  img.onerror=()=>{
    URL.revokeObjectURL(u)
    img.remove()
    if (button._picture!==img) return
    button._picture=null
    button.setAttribute('aria-expanded','false')
    button.textContent=button.dataset.closedLabel
    if (button.dataset.closedName) button.setAttribute('aria-label',button.dataset.closedName)
    if (!button.hasAttribute('data-picture')) {
      button.setAttribute('data-download','')
      button.removeAttribute('aria-expanded')
      button.textContent='下载副本'
    }
    materialNotice(button,'图片无法预览。可以下载副本，在电脑上打开。')
  }
  button.dataset.closedLabel=button.textContent
  button.dataset.closedName=button.getAttribute('aria-label') || ''
  button.textContent='收起图片'
  if (button.dataset.closedName) button.setAttribute('aria-label','收起 '+meta.name)
  button.setAttribute('aria-expanded','true')
  button._picture=img
  img.alt=meta.name
  img.className='material-image'
  img.src=u
  button.parentElement.append(img)
}

function conversationPanel({scene, project, resume, subject, question, candidate, editing}) {
  const topic = project ? '「' + project + '」' : ''
  const section = subject ? '「' + subject + '」' : ''
  const label = [scene, resume, project].filter(Boolean).join('　/　')
  const role = scene ? '我在准备「' + scene + '」。' : ''
  const focus = [topic, section].filter(Boolean).join('里的')
  const ask = question && subject ? '“' + subject.replace(/[。]$/, '') + '”' : ''
  const doc = resume ? '请按「' + resume + '」准备，不要推断我实际投递了哪个版本。' : ''
  const intent = candidate ? '请先和我核对这份候选稿，只讨论，不写进正式记录。' : ''
  const first = candidate ? ['讨论候选稿', role + doc + (focus ? '我想看' + focus + '。' : '') + intent] :
    resume ? ['核对简历', role + doc + '对照面试手记已有的项目原文，找出简历里最值得准备的一个问题，告诉我为什么。'] :
    scene ? ['接着准备这场面试', role +
      (ask ? '请对照'+(topic || '工作台')+'的原文，接着讨论'+ask+'这道题。' :
        focus ? '请看'+focus+'的原文，帮我梳理这轮最值得讲的决定。' : '请先看本场总账，从上次没有聊完的地方继续。') +
      '已经确认的内容不用重问。'] :
    section && !project ? ['复习这道题', '请打开面试手记里的' + section + '，先按原文回答，再帮我找一个能说明这点的项目。'] :
    ['整理项目', topic ? '帮我复盘面试手记里的' + focus + '。先用原文梳理我做的决定和依据，只追问最需要补充的一处。' : startProject]
  const practice = role + doc + '请你当面试官，' +
    (ask ? '先问我'+ask : focus ? '先就'+focus+'问我一个问题。' : '一次只问我一题。') +
    '等我回答后再追问，不要提前给答案。'
  const prompts = scene ?
    [first, ['模拟试讲', practice], ['面后复盘', '我刚面完「' + scene +
      '」。我会把实际问法和当时的回答发给你，先找出哪一点没讲清，再对照原文看看怎么补。']] :
    [first, ['准备新面试', startInterview], ['模拟试讲', practice]]
  const block=([heading,text])=>'<section class="starter-group"><h3>'+escapeText(heading)+'</h3>'+opener(text)+'</section>'
  popup(
    '和 AI 助手接着聊',
    (label ? '<p class="conversation-context">'+escapeText(label)+'</p>' : '')+
    '<p class="panel-intro">回到原对话，或在对话文件夹里新建聊天。'+
      '<button type="button" class="check-agents" data-agents>查看本机助手'+notesIcon('go')+'</button></p>'+
    (editing ? '<p class="panel-warn">正在修改的字还没有暂存，助手现在只能看到原文和已保存的草稿。</p>' : '')+
    prompts.map(block).join('')+
    (scene ? '<details class="another-session"><summary>准备另一场面试</summary>'+opener(startInterview)+'</details>' : '')+
    '<p class="panel-note">不会自动发送。粘贴后可以先删掉不便分享的内容。</p>',
  )
}

function agentsPanel() {
  if (demo || !connected) return
  return panelRequest('本机助手',async()=>{
    const info=await localRequest('/api/agents')
    const visible=info.agents.filter(agent=>agent.detected || agent.registered)
    const names={linked:'已配置',missing:'未连接',partial:'需检查',conflict:'有同名技能',manual:'仅识别应用'}
    const row=agent=>{
      const shared=agent.binding==='linked' && !agent.registered
      const state=shared?'共享目录':agent.binding==='linked' && agent.custom?'自选目录':names[agent.binding]
      const detail={
        missing:'要换到这个助手，先让它连接现有资料库。',
        linked:shared?'可见共享技能文件，需在该平台验证能否调用。':
          agent.custom?'已写入指定位置，需确认助手能读取这个目录。':'两份技能都指向这份资料库。',
      }[agent.binding] || agent.message
      return '<li><div><strong>'+escapeText(agent.name)+'</strong><small'+
        (agent.binding==='linked' && !shared?' class="agent-configured"':'')+'>'+escapeText(state)+'</small></div>'+
        '<p>'+escapeText(detail)+'</p></li>'
    }
    const ordered=visible.sort((a,b)=>Number(b.registered)-Number(a.registered))
    const address=info.chat?'<h3>换个对话，接着聊</h3>'+
      '<p>在已配置的助手里打开下面的文件夹，再新建对话。可以直接讲项目，或发一份岗位描述。</p>'+
      opener(info.chat,'复制文件夹路径')+
      '<p class="panel-note">助手能接着用已保存的经历和面试进度。其他聊天里的内容需要你另外提供。</p>':
      '<p>这份工作台还没有对话文件夹。请让本机助手按安装说明连接已有资料库。</p>'
    return '<div class="agent-check">'+address+'<h3>本机检测结果</h3>'+
      (ordered.length?'<ul>'+ordered.map(row).join('')+'</ul>':'<p>没找到常用助手。自选位置或网页版可能无法识别。</p>')+
      '<p class="panel-note">这里只检查应用、命令和技能位置，不会启动助手。自动调用取决于平台、版本和权限。</p>'+
      '<button type="button" data-agents>重新检测</button></div>'
  },agentsPanel)
}

function installTools() {
  const nav = document.createElement('div')
  nav.className = 'local-tools'
  nav.innerHTML =
    (demo ? '' : '<div class="local-actions"><button type="button" data-conversation aria-label="AI 开场白，查看可以复制给助手的话">'+notesIcon('interview')+
      'AI 开场白</button><button type="button" data-materials>'+notesIcon('files')+
      '材料箱</button><button type="button" data-progress>'+notesIcon('progress')+'备战总账</button></div>')+
    '<div class="guide-entry"><button type="button" data-guide '+(demo?'data-go="start" data-home':'data-sample')+'>'+
      notesIcon('guide')+'使用指南</button><span class="edition-note">'+
      (demo?'示例 · 改稿不保存':preview?'候选预览 · 只读':'本机资料库')+'</span></div>'
  if (oldData()) {
    const button = document.createElement('button')
    button.textContent = '导出旧版离线记录'
    button.onclick = () =>
      saveAs('面试手记-旧版备份.json', new Blob([oldData()], { type: 'application/json' }))
    nav.append(button)
  }
  if (demo) document.body.classList.add('example-workbench')
  if (preview) document.body.classList.add('preview-workbench')
  // Keep help in one place. Everyday commands belong with the working controls.
  const tools=nav.querySelector('.local-actions')
  if (tools) {
    tools.setAttribute('aria-label','与助手协作')
    tools.setAttribute('role','group')
    byID('sidebar').querySelector('.sb-top').append(tools)
  }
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
    if (d.reveal !== undefined) {
      const box = byID(d.reveal)
      box.hidden=!box.hidden
      b.setAttribute('aria-expanded',String(!box.hidden))
      b.innerHTML=(box.hidden?'查看指令':'收起指令')+notesIcon('down')
    }
    if (d.sample !== undefined) window.open(location.pathname + '#example=1', '_blank', 'noopener')
    if (d.materials !== undefined) files()
    if (d.agents !== undefined) agentsPanel()
    if (d.reviewTask !== undefined) await showReviewTask(b)
    if (d.proposalUrl && !demo && modal.open && modal.contains(b)) {
      if (document.querySelector('.draft-editor')) {
        const row=b.closest('li')
        if (!row.querySelector('[role=alert]')) row.insertAdjacentHTML('beforeend',
          '<p role="alert">请先暂存或取消正在编辑的文字，再打开预览。</p>')
        return
      }
      location.assign(location.pathname+d.proposalUrl)
    }
    if (d.raw !== undefined) {
      if (b.hasAttribute('aria-busy')) return
      b.setAttribute('aria-busy','true')
      try { await original(d.raw, b) }
      catch (error) { materialNotice(b,localMessage(error)) }
      finally { b.removeAttribute('aria-busy') }
    }
    if (d.remove !== undefined || d.keep !== undefined || d.confirmRemove !== undefined) await removeLocal(b)
    if (d.backup !== undefined) {
      b.disabled=true
      try {
        const res = await deskRequest('/api/backup')
        if (!res.ok) throw new Error('暂时无法读取备份。')
        saveAs('面试手记-完整备份.json', await res.blob())
        b.nextElementSibling.textContent='已准备文字和审阅记录的备份。材料箱原件请另外保管。'
      } catch (error) {
        b.nextElementSibling.textContent=localMessage(error)
      } finally { b.disabled=false }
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
    if (d.copy !== undefined) await copyForAssistant(b)
  })
}
window.addEventListener('hashchange', () => {
  if (connected && location.hash.startsWith('#key=')) location.reload()
})
startup()
installTools()
