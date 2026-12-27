import { Link, NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { useAuth } from './auth.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import Home from './pages/Home.jsx'
import MovieShowtimes from './pages/MovieShowtimes.jsx'
import SeatPicker from './pages/SeatPicker.jsx'

// Chỉ để ẩn/hiện trang cho tiện. BẢO MẬT THẬT nằm ở backend (JWT + role).
export function Guard({ roles, children }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <p className="page error">Bạn không có quyền truy cập trang này.</p>
  return children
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
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/movies/:id" element={<MovieShowtimes />} />
        <Route path="/showtimes/:id" element={<SeatPicker />} />
        <Route path="*" element={<p className="page">Không tìm thấy trang.</p>} />
      </Routes>
    </>
  )
}
