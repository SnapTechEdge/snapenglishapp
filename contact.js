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
    submit.textContent = busy ? '送信中…' : live ? '送信する' : '送信完了画面を試す'
    for (const field of [subject, message]) {
      document.getElementById(field.id + '-count').textContent = field.value.length + ' / ' + field.maxLength
    }
  }

  function validate(field) {
    const value = field.value.trim()
    let error = ''
    if (!value) error = field.labels[0].textContent + 'を入力してください。'
    else if (value.length > field.maxLength) error = field.maxLength + '文字以内で入力してください。'
    else if (field === email && (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~@-]+$/.test(value) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
      error = '半角で正しいメールアドレスを入力してください。'
    } else if (field === subject && /[\u0000-\u001F\u007F\u0085\u2028\u2029]/.test(value)) {
      error = '件名に使用できない文字が含まれています。'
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
          status.textContent = result?.message || '送信できませんでした。時間をおいて再度お試しください。'
          return
        }
      } catch {
        status.textContent = '送信結果を確認できませんでした。再送する前に受付完了メールをご確認ください。'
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
    done.querySelector('h2').textContent = '送信完了画面のプレビュー'
    done.querySelector('p').textContent = '実際には送信されていません。公開版では、送信後に受付完了メールが届きます。'
    done.querySelector('button').textContent = '入力画面に戻る'
  } else {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    const authError = '認証に失敗しました。再認証をお待ちください。'
    const failed = () => {
      token = ''
      widget.innerHTML = '<p class="note">認証を読み込めませんでした。<a href="mailto:support@snapenglishapp.com">メールで問い合わせる</a></p>'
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
            sitekey: widget.dataset.sitekey, theme:'light', language:'ja', size,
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
