import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth.jsx'

export default function Login() {
  const { login } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const [email, setEmail] = useState('customer1@cinema.vn')
  const [password, setPassword] = useState('Password@123')
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setError('')
    try {
      const u = await login(email, password)
      nav(loc.state?.from || (u.role === 'ADMIN' ? '/admin/dashboard' : u.role === 'STAFF' ? '/staff/checkin' : '/'))
    } catch (err) { setError(err.message) }
  }
  return (
    <div className="page">
      <h2>Đăng nhập</h2>
      <form className="stack" onSubmit={submit}>
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mật khẩu" />
        <button>Đăng nhập</button>
        {error && <div className="error">{error}</div>}
      </form>
      <p className="muted">Demo: admin@cinema.vn · staff1@cinema.vn · customer1@cinema.vn (mật khẩu Password@123)</p>
    </div>
  )
}
