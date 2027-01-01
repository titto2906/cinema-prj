import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api/client'

export default function Register() {
  const nav = useNavigate()
  const [f, setF] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submitLock = useRef(false)

  const set = (k) => (e) => setF((old) => ({ ...old, [k]: e.target.value }))

  function validate() {
    const fullName = f.full_name.trim()
    const email = f.email.trim()
    const phone = f.phone.trim()

    if (fullName.length < 2 || fullName.length > 100) {
      return 'Họ tên phải có từ 2 đến 100 ký tự.'
    }
    if (!email || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return 'Vui lòng nhập địa chỉ email hợp lệ (ví dụ: ten@gmail.com).'
    }
    if (phone) {
      if (phone.length > 20 || !/^[0-9+\-\s()]{8,20}$/.test(phone)) {
        return 'Số điện thoại không hợp lệ (tối đa 20 ký tự, gồm chữ số).'
      }
    }
    if (!f.password || f.password.length < 6) {
      return 'Mật khẩu phải có ít nhất 6 ký tự.'
    }
    if (new TextEncoder().encode(f.password).length > 72) {
      return 'Mật khẩu không được vượt quá 72 byte.'
    }
    if (f.password !== f.confirm_password) {
      return 'Mật khẩu xác nhận không khớp.'
    }
    return ''
  }

  async function submit(e) {
    e.preventDefault()
    if (busy || submitLock.current) return

    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }

    submitLock.current = true
    setBusy(true)
    setError('')

    const payload = {
      full_name: f.full_name.trim(),
      email: f.email.trim(),
      phone: f.phone.trim() || null,
      password: f.password,
    }

    try {
      await api.register(payload)
      nav('/login', {
        state: { registered: true, registeredEmail: payload.email },
      })
    } catch (err) {
      setError(err.message || 'Không thể tạo tài khoản, vui lòng thử lại.')
    } finally {
      setBusy(false)
      submitLock.current = false
    }
  }

  return (
    <main className="page">
      <header className="checkout-heading">
        <div className="eyebrow">CINEMA STAR · TEATRO CLASSICO</div>
        <div className="checkout-flourish" aria-hidden="true">❦ ───────── ◆ ───────── ❦</div>
        <h1>Đăng ký thành viên</h1>
        <p className="muted">Tạo tài khoản khách hàng để đặt ghế trực tuyến và nhận vé QR</p>
      </header>

      <section className="ornate-card" style={{ maxWidth: 520, margin: '0 auto' }}>
        <div className="eyebrow">NEW PATRON REGISTRATION</div>
        <h2 style={{ marginTop: 6 }}>Thông tin đăng ký</h2>
        <div className="ornament-divider" aria-hidden="true">◆</div>

        {error && (
          <p className="notice error" role="alert">{error}</p>
        )}

        <form className="stack" style={{ maxWidth: '100%' }} onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="reg-fullname">Họ và tên *</label>
            <input
              id="reg-fullname"
              autoComplete="name"
              disabled={busy}
              placeholder="Nguyễn Văn A"
              value={f.full_name}
              onChange={set('full_name')}
            />
          </div>

          <div className="field">
            <label htmlFor="reg-email">Email *</label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              disabled={busy}
              placeholder="nguyenvana@example.com"
              value={f.email}
              onChange={set('email')}
            />
          </div>

          <div className="field">
            <label htmlFor="reg-phone">Số điện thoại (tùy chọn)</label>
            <input
              id="reg-phone"
              type="tel"
              autoComplete="tel"
              disabled={busy}
              placeholder="0901234567"
              value={f.phone}
              onChange={set('phone')}
            />
          </div>

          <div className="field">
            <label htmlFor="reg-password">Mật khẩu * (6–72 ký tự)</label>
            <input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              disabled={busy}
              placeholder="Tối thiểu 6 ký tự"
              value={f.password}
              onChange={set('password')}
            />
          </div>

          <div className="field">
            <label htmlFor="reg-confirm">Nhập lại mật khẩu *</label>
            <input
              id="reg-confirm"
              type="password"
              autoComplete="new-password"
              disabled={busy}
              placeholder="Xác nhận lại mật khẩu"
              value={f.confirm_password}
              onChange={set('confirm_password')}
            />
          </div>

          <button type="submit" disabled={busy}>
            {busy ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'}
          </button>
        </form>

        <p className="muted" style={{ marginTop: 20, marginBottom: 0, textAlign: 'center', fontSize: 14 }}>
          Đã có tài khoản?{' '}
          <Link to="/login" style={{ fontWeight: 700, textDecoration: 'underline' }}>
            Đăng nhập ngay
          </Link>
        </p>
      </section>
    </main>
  )
}
