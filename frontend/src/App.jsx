import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from './auth.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import Home from './pages/Home.jsx'
import MovieShowtimes from './pages/MovieShowtimes.jsx'
import SeatPicker from './pages/SeatPicker.jsx'
import Checkout from './pages/Checkout.jsx'
import MyTickets from './pages/MyTickets.jsx'
import StaffCheckin from './pages/StaffCheckin.jsx'
import AdminShowtimes from './pages/AdminShowtimes.jsx'
import AdminDashboard from './pages/AdminDashboard.jsx'

// Chỉ để ẩn/hiện trang cho tiện. BẢO MẬT THẬT nằm ở backend (JWT + role).
export function Guard({ roles, children }) {
  const { user } = useAuth()
  const loc = useLocation()
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname + loc.search }} replace />
  if (roles && !roles.includes(user.role)) {
    return (
      <main className="page">
        <section className="ornate-card" style={{ maxWidth: 560, margin: '24px auto', textAlign: 'center' }}>
          <div className="eyebrow">ACCESS RESTRICTED</div>
          <h2>Không đủ quyền truy cập</h2>
          <p className="muted">
            Tài khoản hiện tại ({user.role}) không có quyền mở trang này.
          </p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <Link to="/" className="btn">Về trang chủ</Link>
          </div>
        </section>
      </main>
    )
  }
  return children
}

export default function App() {
  const { user, logout, sessionNotice, clearSessionNotice } = useAuth()
  const nav = useNavigate()
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">🎬 Cinema Star</Link>
        <nav>
          <NavLink to="/" end>Phim</NavLink>
          {user?.role === 'CUSTOMER' && <NavLink to="/my-tickets">Vé của tôi</NavLink>}
          {user && ['STAFF', 'ADMIN'].includes(user.role) && <NavLink to="/staff/checkin">Soát vé</NavLink>}
          {user?.role === 'ADMIN' && <NavLink to="/admin/showtimes">Lịch chiếu</NavLink>}
          {user?.role === 'ADMIN' && <NavLink to="/admin/dashboard">Báo cáo</NavLink>}
        </nav>
        <div className="grow" />
        {user ? (
          <span>
            {user.full_name} ({user.role}){' '}
            <button className="link" onClick={() => { logout(); nav('/') }}>Đăng xuất</button>
          </span>
        ) : (
          <span><Link to="/login">Đăng nhập</Link> · <Link to="/register">Đăng ký</Link></span>
        )}
      </header>

      {sessionNotice && (
        <div style={{ width: 'min(1320px, 92%)', margin: '18px auto 0' }}>
          <div className="notice error" role="alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <span>{sessionNotice}</span>
            <span style={{ display: 'inline-flex', gap: 12, alignItems: 'center' }}>
              <Link to="/login" onClick={clearSessionNotice} style={{ fontWeight: 700, textDecoration: 'underline' }}>
                Đăng nhập lại
              </Link>
              <button type="button" className="secondary" style={{ minHeight: 32, padding: '4px 12px' }} onClick={clearSessionNotice}>
                Đóng
              </button>
            </span>
          </div>
        </div>
      )}

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/movies/:id" element={<MovieShowtimes />} />
        <Route path="/showtimes/:id" element={<SeatPicker />} />
        <Route path="/checkout/:bookingId" element={<Guard roles={['CUSTOMER']}><Checkout /></Guard>} />
        <Route path="/my-tickets" element={<Guard roles={['CUSTOMER']}><MyTickets /></Guard>} />
        <Route path="/staff/checkin" element={<Guard roles={['STAFF', 'ADMIN']}><StaffCheckin /></Guard>} />
        <Route path="/admin/showtimes" element={<Guard roles={['ADMIN']}><AdminShowtimes /></Guard>} />
        <Route path="/admin/dashboard" element={<Guard roles={['ADMIN']}><AdminDashboard /></Guard>} />
        <Route
          path="*"
          element={
            <main className="page">
              <section className="ornate-card" style={{ maxWidth: 560, margin: '24px auto', textAlign: 'center' }}>
                <div className="eyebrow">404 · NOT FOUND</div>
                <h2>Không tìm thấy trang</h2>
                <p className="muted">Đường dẫn bạn truy cập không tồn tại hoặc đã được thay đổi.</p>
                <div className="row" style={{ justifyContent: 'center' }}>
                  <Link to="/" className="btn">Quay về danh sách phim</Link>
                </div>
              </section>
            </main>
          }
        />
      </Routes>
    </>
  )
}
