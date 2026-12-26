import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'

export default function Register() {
  const nav = useNavigate()
  const [f, setF] = useState({ full_name: '', email: '', phone: '', password: '' })
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setError('')
    try { await api.register(f); nav('/login') } catch (err) { setError(err.message) }
  }
  return (
    <div className="page">
      <h2>Đăng ký</h2>
      <form className="stack" onSubmit={submit}>
        <input placeholder="Họ tên" value={f.full_name} onChange={set('full_name')} />
        <input placeholder="Email" value={f.email} onChange={set('email')} />
        <input placeholder="Số điện thoại" value={f.phone} onChange={set('phone')} />
        <input type="password" placeholder="Mật khẩu (≥ 6 ký tự)" value={f.password} onChange={set('password')} />
        <button>Tạo tài khoản</button>
        {error && <div className="error">{error}</div>}
      </form>
    </div>
  )
}
