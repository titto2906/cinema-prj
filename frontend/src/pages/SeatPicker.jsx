import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth.jsx'

const POLL_MS = 5000 // "real-time" bằng polling 5s. Có thể nâng cấp WebSocket/SSE sau.

export default function SeatPicker() {
  const { id } = useParams()
  const { user } = useAuth()
  const nav = useNavigate()
  const [info, setInfo] = useState(null)
  const [seats, setSeats] = useState([])
  const [picked, setPicked] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => api.seats(id).then(setSeats).catch((e) => setError(e.message)), [id])
  useEffect(() => { api.showtime(id).then(setInfo).catch((e) => setError(e.message)) }, [id])
  useEffect(() => { load(); const t = setInterval(load, POLL_MS); return () => clearInterval(t) }, [load])

  // Bỏ chọn ghế vừa bị người khác giữ/mua
  useEffect(() => {
    const free = new Set(seats.filter((s) => s.status === 'AVAILABLE').map((s) => s.id))
    setPicked((p) => (p.every((x) => free.has(x)) ? p : p.filter((x) => free.has(x))))
  }, [seats])

  const rows = useMemo(() => {
    const m = {}
    seats.forEach((s) => (m[s.seat_row] ||= []).push(s))
    return Object.entries(m)
  }, [seats])

  const toggle = (s) => {
    if (s.status !== 'AVAILABLE') return
    setPicked((p) => (p.includes(s.id) ? p.filter((x) => x !== s.id) : p.length < 8 ? [...p, s.id] : p))
  }

  async function hold() {
    if (!user) return nav('/login', { state: { from: `/showtimes/${id}` } })
    setBusy(true); setError('')
    try {
      const b = await api.createBooking({ showtime_id: Number(id), seat_ids: picked })
      nav(`/checkout/${b.id}`)
    } catch (e) {
      setError(e.status === 409 ? 'Ghế vừa có người khác giữ, vui lòng chọn ghế khác.' : e.message)
      load(); setPicked([])
    } finally { setBusy(false) }
  }

  return (
    <div className="page">
      {info && <h2>{info.title} <span className="muted">{info.cinema} · {info.auditorium} · {new Date(info.start_time).toLocaleString('vi-VN')}</span></h2>}
      <div className="screen">MÀN HÌNH</div>
      <div className="seat-map">
        {rows.map(([r, list]) => (
          <div key={r} className="seat-row">
            <b>{r}</b>
            {list.map((s) => (
              <button key={s.id} title={`${r}${s.seat_number} · ${s.seat_type}`} onClick={() => toggle(s)}
                className={`seat ${s.seat_type} ${s.status} ${picked.includes(s.id) ? 'selected' : ''}`}>{s.seat_number}</button>
            ))}
          </div>
        ))}
      </div>
      <div className="legend">
        <span>⬜ Thường</span><span>🟧 VIP (viền cam)</span><span>🟪 Couple (viền tím)</span>
        <span>🟫 Đang giữ</span><span>⬛ Đã bán</span><span>🟥 Bạn chọn</span>
      </div>
      <div className="row" style={{ justifyContent: 'center' }}>
        <span>Đã chọn: {picked.length} ghế</span>
        <button disabled={!picked.length || busy} onClick={hold}>Tiếp tục (giữ ghế 5 phút)</button>
      </div>
      {error && <p className="error" style={{ textAlign: 'center' }}>{error}</p>}
    </div>
  )
}
