import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'

const SHOW_DEMO_HINTS = import.meta.env.VITE_HIDE_DEMO !== 'true'

const DEMO_ACCOUNTS = [
  { label: 'Khách hàng', email: 'customer1@cinema.vn', password: 'Password@123' },
  { label: 'Nhân viên', email: 'staff1@cinema.vn', password: 'Password@123' },
  { label: 'Quản trị', email: 'admin@cinema.vn', password: 'Password@123' },
]

export default function Login() {
  const { login } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()

  const [email, setEmail] = useState(() => loc.state?.registeredEmail || '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submitLock = useRef(false)

  const registeredMsg = loc.state?.registered
    ? 'Tạo tài khoản thành công! Vui lòng đăng nhập để tiếp tục.'
    : ''

  function validate(cleanEmail, rawPassword) {
    if (!cleanEmail) return 'Vui lòng nhập địa chỉ email.'
    if (cleanEmail.length < 3 || cleanEmail.length > 255 || !/^[^\s@]+@[^\s@]+$/.test(cleanEmail)) {
      return 'Định dạng email không hợp lệ.'
    }
    if (!rawPassword) return 'Vui lòng nhập mật khẩu.'
    return ''
  }

  async function submit(e) {
    e.preventDefault()
    if (busy || submitLock.current) return

    const cleanEmail = email.trim()
    const validationError = validate(cleanEmail, password)
    if (validationError) {
      setError(validationError)
      return
    }

    submitLock.current = true
    setBusy(true)
    setError('')
    try {
      const u = await login(cleanEmail, password)
      const dest =
        loc.state?.from ||
        (u.role === 'ADMIN' ? '/admin/dashboard' : u.role === 'STAFF' ? '/staff/checkin' : '/')
      nav(dest, { replace: true })
    } catch (err) {
      setError(err.message || 'Đăng nhập thất bại, vui lòng thử lại.')
    } finally {
      setBusy(false)
      submitLock.current = false
    }
  }

  function fillDemo(acc) {
    if (busy) return
    setEmail(acc.email)
    setPassword(acc.password)
    setError('')
  }

  return (
    <main className="page">
      <header className="checkout-heading">
        <div className="eyebrow">CINEMA STAR · TEATRO CLASSICO</div>
        <div className="checkout-flourish" aria-hidden="true">❦ ───────── ◆ ───────── ❦</div>
        <h1>Đăng nhập</h1>
        <p className="muted">Chào mừng bạn trở lại khán phòng điện ảnh Cinema Star</p>
      </header>

      <section className="ornate-card" style={{ maxWidth: 500, margin: '0 auto' }}>
        <div className="eyebrow">MEMBER ACCESS</div>
        <h2 style={{ marginTop: 6 }}>Thông tin tài khoản</h2>
        <div className="ornament-divider" aria-hidden="true">◆</div>

        {registeredMsg && !error && (
          <p className="notice ok" role="status">{registeredMsg}</p>
        )}
        {error && (
          <p className="notice error" role="alert">{error}</p>
        )}

        <form className="stack" style={{ maxWidth: '100%' }} onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              disabled={busy}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ban@cinema.vn"
            />
          </div>

          <div className="field">
            <label htmlFor="login-password">Mật khẩu</label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              disabled={busy}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu"
            />
          </div>

          <button type="submit" disabled={busy}>
            {busy ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>

        {SHOW_DEMO_HINTS && (
          <>
            <div className="ornament-divider" aria-hidden="true">◆</div>
            <div>
              <div className="eyebrow" style={{ marginBottom: 8 }}>TÀI KHOẢN TRÌNH DIỄN ĐỒ ÁN</div>
              <div className="row" style={{ margin: '8px 0 6px' }}>
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    className="secondary"
                    disabled={busy}
                    style={{ minHeight: 34, padding: '6px 12px', fontSize: 12 }}
                    onClick={() => fillDemo(acc)}
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
              <p className="muted" style={{ fontSize: 12, margin: 0 }}>
                Chọn vai trò để điền nhanh tài khoản demo (mật khẩu: Password@123).
              </p>
            </div>
          </>
        )}

        <p className="muted" style={{ marginTop: 20, marginBottom: 0, textAlign: 'center', fontSize: 14 }}>
          Chưa có tài khoản?{' '}
          <Link to="/register" style={{ fontWeight: 700, textDecoration: 'underline' }}>
            Đăng ký khách hàng mới
          </Link>
        </p>
      </section>
    </main>
  )
}
