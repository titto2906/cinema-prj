import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { api } from './api/client'
import { useAuth } from './auth.jsx'

// Chỉ để ẩn/hiện trang cho tiện. BẢO MẬT THẬT nằm ở backend (JWT + role).
export function Guard({ roles, children }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <p className="page error">Bạn không có quyền truy cập trang này.</p>
  return children
}

// Trang tạm kiểm tra /api/v1/health qua client.js trước khi ghép Home.jsx
function HealthPage() {
  const [state, setState] = useState('đang kiểm tra...')
  useEffect(() => {
    api.health()
      .then((d) => setState(`backend: ${d.status}, database: ${d.database}`))
      .catch((e) => setState('LỖI: ' + e.message))
  }, [])
  return (
    <div className="page">
      <h2>🎬 Cinema Star</h2>
      <p>{state}</p>
    </div>
  )
}

export default function App() {
  const { user, logout } = useAuth()
  const nav = useNavigate()
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">🎬 Cinema Star</Link>
        <nav>
          <NavLink to="/">Phim</NavLink>
          {user?.role === 'CUSTOMER' && <NavLink to="/my-tickets">Vé của tôi</NavLink>}
          {user && ['STAFF', 'ADMIN'].includes(user.role) && <NavLink to="/staff/checkin">Soát vé</NavLink>}
          {user?.role === 'ADMIN' && <NavLink to="/admin/showtimes">Lịch chiếu</NavLink>}
          {user?.role === 'ADMIN' && <NavLink to="/admin/dashboard">Báo cáo</NavLink>}
        </nav>
        <div className="grow" />
        {user ? (
          <span>{user.full_name} ({user.role}) <button className="link" onClick={() => { logout(); nav('/') }}>Đăng xuất</button></span>
        ) : (
          <span><Link to="/login">Đăng nhập</Link> · <Link to="/register">Đăng ký</Link></span>
        )}
      </header>
      <Routes>
        <Route path="/" element={<HealthPage />} />
        <Route path="*" element={<p className="page">Không tìm thấy trang.</p>} />
      </Routes>
    </>
  )
}
