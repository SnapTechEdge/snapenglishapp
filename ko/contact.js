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
    submit.textContent = busy ? '전송 중…' : live ? '보내기' : '접수 완료 화면 미리 보기'
    for (const field of [subject, message]) {
      document.getElementById(field.id + '-count').textContent = field.value.length + ' / ' + field.maxLength
    }
  }

  function validate(field) {
    const value = field.value.trim()
    let error = ''
    if (!value) error = form.dataset.empty
    else if (value.length > field.maxLength) error = '입력한 내용을 줄여 주세요.'
    else if (field === email && (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~@-]+$/.test(value) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
      error = '이메일 주소 형식을 확인해 주세요.'
    } else if (field === subject && /[\u0000-\u001F\u007F\u0085\u2028\u2029]/.test(value)) {
      error = '제목에 사용할 수 없는 문자가 있어요.'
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
          status.textContent = ({invalid_email: form.dataset.invalid, invalid_characters: form.dataset.bad})[result?.code] || '전송하지 못했어요. 잠시 후 다시 시도해 주세요.'
          return
        }
      } catch {
        status.textContent = '전송 여부를 확인할 수 없어요. 다시 보내기 전에 접수 확인 메일이 왔는지 확인해 주세요.'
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
    done.querySelector('h2').textContent = '문의 접수 완료 화면 미리 보기'
    done.querySelector('p').textContent = '미리보기에서는 문의가 전송되지 않아요. 실제로 문의를 보내면 일본어로 접수 확인 메일이 발송돼요. 메일이 보이지 않으면 스팸함도 확인해 주세요.'
    done.querySelector('button').textContent = '입력한 내용 수정하기'
  } else {
    done.querySelector('h2').textContent = "문의가 접수되었어요"
    done.querySelector('p').textContent = "접수 확인 메일은 일본어로 발송돼요. 메일이 보이지 않으면 스팸함도 확인해 주세요."
    done.querySelector('button').textContent = "다른 문의 보내기"
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    const authError = '인증에 실패했어요. 잠시 후 다시 시도해 주세요.'
    const failed = () => {
      token = ''
      widget.innerHTML = '<p class="note">인증 화면을 불러올 수 없어요. <a href="mailto:support@snapenglishapp.com">이메일로 문의하기</a></p>'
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
            sitekey: widget.dataset.sitekey, theme:'light', language:'ko', size,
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
