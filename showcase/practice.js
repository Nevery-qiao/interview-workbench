'use strict'

const lang = document.documentElement.lang.startsWith('en') ? 'en' : 'zh'
const messages = document.querySelector('.notice')
const page = new URL(document.querySelector('[rel=canonical]').href)
let timer
for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', async () => {
    const prompt = button.dataset.copy === 'prompt'
    const value = prompt ? document.querySelector('#prompt').textContent : page.href
    const success =
      lang === 'en'
        ? prompt
          ? 'Copied. Paste it into your local assistant.'
          : 'Question link copied.'
        : prompt
          ? '已复制，发给你的本机助手即可。'
          : '已复制这道题的链接。'
    clearTimeout(timer)
    try {
      await navigator.clipboard.writeText(value)
      messages.textContent = success
      messages.hidden = false
      timer = setTimeout(() => {
        messages.hidden = true
      }, 3000)
    } catch {
      messages.hidden = true
      if (prompt) {
        const selection = window.getSelection()
        selection.selectAllChildren(document.querySelector('#prompt'))
      }
      window.prompt(lang === 'en' ? 'Select and copy this text' : '请选中并复制下面的内容', value)
    }
  })
}
