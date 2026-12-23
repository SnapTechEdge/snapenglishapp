(() => {
  const live = ['https://snapenglishapp.com', 'https://www.snapenglishapp.com'].includes(location.origin)
  const form = document.querySelector('.contact form')
  const {email, subject, message, website} = form.elements
  const submit = form.querySelector('button')
  const status = document.querySelector('#status')
  const done = document.querySelector('#done')
  const widget = document.querySelector('#widget')
  let busy = false
  let token = ''
  let widgetId
  const fields = [email, subject, message]

  function update() {
    submit.disabled = busy || (live && !token)
    submit.textContent = busy ? '正在送出…' : live ? '送出' : '預覽送出後的畫面'
    for (const field of [subject, message]) {
      document.getElementById(field.id + '-count').textContent = field.value.length + ' / ' + field.maxLength
    }
  }

  function validate(field) {
    const value = field.value.trim()
    let error = ''
    if (!value) error = form.dataset.empty
    else if (value.length > field.maxLength) error = '請縮短內容。'
    else if (field === email && (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~@-]+$/.test(value) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
      error = '請確認電子郵件地址是否正確，並使用半形字元。'
    } else if (field === subject && /[\u0000-\u001F\u007F\u0085\u2028\u2029]/.test(value)) {
      error = '主旨中有無法使用的字元，請修改後再試。'
    }
    document.getElementById(field.id + '-error').textContent = error
    field.setAttribute('aria-invalid', String(!!error))
    return !error
  }

  form.addEventListener('input', event => {
    const field = event.target
    if (field.getAttribute('aria-invalid') === 'true') validate(field)
    update()
  })
  email.onblur = () => {
    email.value = email.value.trim().replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0)-65248))
    if (email.value) validate(email)
  }

  form.onsubmit = async event => {
    event.preventDefault()
    if (submit.disabled) return
    const invalid = fields.filter(field => !validate(field))
    if (invalid.length) return invalid[0].focus()
    status.textContent = ''
    if (live) {
      busy = true
      fields.forEach(field => field.readOnly = true)
      update()
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 25000)
      try {
        const response = await fetch('/api/contact', {
          method: 'POST', headers: {'Content-Type':'application/json'}, signal: controller.signal,
          body: JSON.stringify({email:email.value.trim(), subject:subject.value.trim(),
            message:message.value.trim(), website:website.value, cfTurnstileResponse:token})
        })
        const result = await response.json()
        if (!response.ok || !result?.ok) {
          status.textContent = ({invalid_email: form.dataset.invalid, invalid_characters: form.dataset.bad})[result?.code] || '無法送出，請稍後再試。'
          return
        }
      } catch {
        status.textContent = '無法確認是否送出。再次送出前，請先確認是否收到確認信。'
        return
      } finally {
        clearTimeout(timer)
        busy = false
        token = ''
        fields.forEach(field => field.readOnly = false)
        update()
        if (status.textContent) turnstile.reset(widgetId)
      }
      form.reset()
    }
    form.hidden = true
    done.hidden = false
    done.querySelector('h2').focus()
  }
  done.querySelector('button').onclick = () => {
    done.hidden = true
    form.hidden = false
    if (live) turnstile.reset(widgetId)
    update()
    email.focus()
  }

  if (!live) {
    document.querySelector('#preview').hidden = false
    done.querySelector('h2').textContent = '留言送出後的畫面（預覽）'
    done.querySelector('p').textContent = '這是預覽畫面，留言尚未送出。正式送出後，你會收到一封日文確認信。若沒收到，請查看垃圾郵件匣。'
    done.querySelector('button').textContent = '返回修改'
  } else {
    done.querySelector('h2').textContent = "已收到你的留言"
    done.querySelector('p').textContent = "確認信會以日文寄出。如果沒收到，請查看垃圾郵件匣。"
    done.querySelector('button').textContent = "再次聯絡我們"
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    const authError = '驗證失敗，請稍候再試。'
    const failed = () => {
      token = ''
      widget.innerHTML = '<p class="note">無法載入驗證工具。<a href="mailto:support@snapenglishapp.com">改用電子郵件聯絡我們</a></p>'
      update()
    }
    const loading = setTimeout(failed, 15000)
    script.onerror = () => { clearTimeout(loading); failed() }
    script.onload = () => {
      clearTimeout(loading)
      widget.textContent = ''
      if (!window.turnstile) return failed()
      let size
      function fitWidget() {
        if (!widget.clientWidth || busy) return
        const next = widget.clientWidth < 300 ? 'compact' : 'flexible'
        if (size === next) return
        size = next
        token = ''
        update()
        try {
          if (widgetId !== undefined) turnstile.remove(widgetId)
          widgetId = turnstile.render(widget, {
            sitekey: widget.dataset.sitekey, theme:'light', language:'zh-tw', size,
            callback: value => {
              if (status.textContent === authError) status.textContent = ''
              token = value
              update()
            },
            'expired-callback': () => { token = ''; update(); turnstile.reset(widgetId) },
            'error-callback': () => { token = ''; update(); status.textContent = authError }
          })
        } catch { failed() }
      }
      fitWidget()
      new ResizeObserver(fitWidget).observe(widget)
    }
    document.head.append(script)
  }
  update()
})()
