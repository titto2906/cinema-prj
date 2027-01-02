import { useRef, useState } from 'react'
import './AuthTheatre.css'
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
    <main className="auth-theatre auth-theatre--login">
      <section className="auth-theatre-card" aria-labelledby="auth-title">
        <header className="auth-theatre-heading">
          <div className="auth-theatre-brand">CINEMA STAR</div>
          <div className="auth-theatre-flourish" aria-hidden="true">❦ ───── ◆ ───── ❦</div>
          <h1 id="auth-title">Đăng nhập</h1>
          <p>Chào mừng bạn trở lại Cinema Star</p>
        </header>
        <div className="ornament-divider" aria-hidden="true">◆</div>

        {registeredMsg && !error && (
          <p className="notice ok" role="status">{registeredMsg}</p>
        )}
        {error && (
          <p className="notice error" role="alert">{error}</p>
        )}

        <form className="stack auth-theatre-form" onSubmit={submit} noValidate>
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
              <div className="auth-demo-title">TÀI KHOẢN TRÌNH DIỄN ĐỒ ÁN</div>
              <div className="row auth-demo-buttons">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() => fillDemo(acc)}
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
              <p className="muted auth-demo-note">
                Chọn vai trò để điền nhanh tài khoản demo (mật khẩu: Password@123).
              </p>
            </div>
          </>
        )}

        <p className="muted auth-theatre-switch">
          Chưa có tài khoản?{' '}
          <Link to="/register" style={{ fontWeight: 700, textDecoration: 'underline' }}>
            Đăng ký khách hàng mới
          </Link>
        </p>
      </section>
    </main>
  )
}
