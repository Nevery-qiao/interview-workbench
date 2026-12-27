// Conversation starters never send a message. Copy only what the user sees.
const openers = {
  experience: {
    title: '梳理一段经历',
    icon: 'book',
    text: '帮我梳理一个项目。先用我们聊过的内容，缺什么就问我。整理到面试手记后发我链接。',
    manual: 'manualExperience',
    fallback: '手动记录',
  },
  interview: {
    title: '准备一场面试',
    icon: 'chat',
    text: '结合这份 JD 和我的经历，在面试手记里建一场面试。帮我选个主讲项目，带我练第一题。',
    manual: 'manualInterview',
    fallback: '手动填写',
  },
}
function exampleMessage(info) {
  // A demo must never ask an Agent to modify the user's real records.
  const scripts = {
    manualExperience: '带我复盘一次图书借阅流程改版，先问我当时做了什么。',
    manualInterview: '我想准备增长产品经理面试，帮我从校园借阅和活动报名两个项目里选一个主讲。',
    manualReuse: '帮我用「' + (card(libId)?.title || '校园借阅') + '」练习一场增长产品经理面试。',
    manualRecap: '面试官问了借阅率上涨的原因。请先听我复述回答，再和我复盘。',
    manualAdd: '我在准备增长产品经理面试，应该再补充哪类项目？',
    selfPractice:
      '请当面试官，先问我这道题，再根据我的回答追问。\n\n' +
      (document.querySelector('.question')?.textContent || ''),
  }
  const script =
    scripts[info.manual] ||
    (info.title === '和 Agent 练习面试'
      ? '我在准备增长产品经理面试，围绕「' + (project()?.title || '校园借阅') + '」先问我一道题。'
      : '和我复盘「' +
        (page === 'library' ? card(libId)?.title : project()?.title) +
        '」中的一次取舍，一次只问一个问题。')
  return '这是虚构演练，请勿读写真实经历库。' + script
}
function openerBody(info) {
  return (
    '<section class="opener" aria-label="' +
    esc(info.title) +
    '">' +
    '<p class="message" tabindex="0">' +
    esc(demo ? exampleMessage(info) : info.text) +
    '</p>' +
    '<div class="opener-actions">' +
    btn(
      'copyOpener',
      '复制开场白',
      'primary',
      'copy',
      'aria-label="复制开场白 · ' + esc(info.title) + '"',
    ) +
    (info.manual ? btn(info.manual, esc(info.fallback), 'plain minor') : '') +
    '</div><div class="copy-note" role="status"></div></section>'
  )
}
function openerDialog(info) {
  modal(
    info.title,
    hint(
      demo
        ? '你在体验虚构示例，复制后可以在 Agent 里试聊。'
        : '把这句开场白发给你的 Agent，直接在对话里继续。',
    ) +
      openerBody(info) +
      (!shared && !demo
        ? '<div class="install-tip">' +
          hint('这是浏览器独立版，Agent 无法读取这里的记录。已有材料可以随消息发送。') +
          btn('guide', '如何连接 Agent', 'link', 'magic') +
          '</div>'
        : ''),
  )
}
async function copyOpener(button) {
  const box = button.closest('.opener'),
    message = box.querySelector('.message')
  const note = box.querySelector('.copy-note')
  try {
    await navigator.clipboard.writeText(message.textContent)
    if (!box.isConnected) return
    const label = button.innerHTML
    button.disabled = true
    button.innerHTML = icon('check') + '已复制'
    note.textContent = '粘贴到你的 Agent 对话里，发送后就能开始。'
    setTimeout(() => {
      button.disabled = false
      button.innerHTML = label
      note.textContent = ''
    }, 3000)
  } catch {
    const range = document.createRange()
    range.selectNodeContents(message)
    const selection = window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    note.textContent = '浏览器没有允许自动复制。已选中开场白，请按 ⌘C 或 Ctrl+C，或长按复制。'
  }
}
function pickProjectText(s) {
  return (
    '请打开面试手记的「' +
    s.title +
    '」，结合岗位要求和我已有的经历，帮我挑出适合的项目，说明推荐理由并补进本场。'
  )
}
function interviewInfo() {
  const d = data().draft
  return d.title || d.jd || d.resume || d.selected.length
    ? { ...openers.interview, fallback: '继续手动草稿' }
    : openers.interview
}
function conversationHome() {
  const again = current()
  const cards = Object.entries(openers)
    .map(([kind, base]) => {
      const info = kind === 'interview' ? interviewInfo() : base
      return (
        '<article class="paper conversation ' +
        kind +
        '"><h2><span class="topic-icon">' +
        icon(info.icon, 23) +
        '</span>' +
        info.title +
        '</h2>' +
        openerBody(info) +
        '</article>'
      )
    })
    .join('')
  return (
    '<div class="wrap start welcome"><section class="hero"><div>' +
    '<h1>和 <span class="mark">Agent</span> 聊一聊</h1>' +
    '<p>复制一句发给你的 Agent。聊完后，点它发回的链接查看整理结果。</p>' +
    btn('demo', '用示例体验', 'example', 'play') +
    '</div>' +
    $('art').innerHTML +
    '</section>' +
    '<div class="conversation-grid">' +
    cards +
    '</div>' +
    (again
      ? '<div class="resume-link">' +
        icon('folder') +
        ' 继续上次的面试 ' +
        btn('home', esc(again.title) + icon('right'), 'link') +
        '</div>'
      : '') +
    '<div class="starter-tip">' +
    icon(shared ? 'file' : 'magic', 19) +
    (shared
      ? '<span>简历、招聘截图和 PDF 可以直接发给 Agent，也可以先放进材料箱。</span>' +
        btn('materials', '打开材料箱', 'link', 'right')
      : '<span>第一次用？让本地 Agent 安装面试手记，之后从它给的链接查看记录。</span>' +
        btn('guide', '获取安装指令', 'link', 'right')) +
    '</div></div>'
  )
}
function sessionOpener(kind) {
  const session = current()
  const name = '「' + session.title + '」'
  if (kind === 'add') {
    return openerDialog({
      title: '为这场面试选项目',
      text: pickProjectText(session),
      manual: 'manualAdd',
      fallback: '手动选择或添加',
    })
  }
  if (kind === 'recap') {
    return openerDialog({
      title: '面后复盘',
      text:
        '我刚面完' +
        name +
        '。带我回想面试官的追问和我当时的回答，一次聊一个问题。把这次复盘和下轮要补的内容记到面试手记的本场记录里。',
      manual: 'manualRecap',
      fallback: session.recap ? '查看或手动补充' : '手动记录',
    })
  }
}
function projectOpener(intent) {
  const p = card(libId)
  if (intent === 'reuse') {
    return openerDialog({
      ...openers.interview,
      manual: 'manualReuse',
      text:
        '我想用面试手记里的「' +
        p.title +
        '」准备下一场面试。请结合我发的 JD，帮我判断这次重点讲什么，建好面试后带我练第一题。',
    })
  }
  return openerDialog({
    title: '继续梳理这段经历',
    text:
      '打开面试手记里的「' +
      p.title +
      '」，结合我们聊过的内容，帮我找出最需要讲清楚的一个决定。一次问我一个问题，把确认的内容补回原项目。',
  })
}
function questionOpener() {
  const s = current(),
    p = project(),
    e = active(),
    qs = N.questions(s, p, e)
  const question = e.current || qs[e.step % qs.length]
  return openerDialog({
    title: '和 Agent 练这道题',
    text:
      '我在准备面试手记的「' +
      s.title +
      '」，请围绕「' +
      p.title +
      '」扮演面试官。先问我这道题，等我回答后再追问。练完把实际问答记入本场。\n\n' +
      question,
    manual: 'selfPractice',
    fallback: '自己练习',
  })
}
