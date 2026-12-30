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
      const dialog = document.querySelector('#manual-copy')
      const text = dialog.querySelector('pre')
      text.textContent = value
      const close = dialog.querySelector('button')
      dialog.querySelector('#copy-label').textContent = lang === 'en' ? 'Copy the selected text' : '请手动复制选中的内容'
      close.textContent = lang === 'en' ? 'Close' : '关闭'
      close.onclick = () => dialog.close()
      dialog.showModal()
      text.focus()
      window.getSelection().selectAllChildren(text)
    }
  })
  // The next question can paint while the deferred script is still in flight.
  button.disabled = false
}
