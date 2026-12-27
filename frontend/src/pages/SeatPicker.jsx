import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../api/client'

export default function SeatPicker() {
  const { id } = useParams()
  const [info, setInfo] = useState(null)
  const [seats, setSeats] = useState([])
  const [picked, setPicked] = useState([])
  const [error, setError] = useState('')

  const load = useCallback(() => api.seats(id).then(setSeats).catch((e) => setError(e.message)), [id])
  useEffect(() => { api.showtime(id).then(setInfo).catch((e) => setError(e.message)) }, [id])
  useEffect(() => { load() }, [load])

  const rows = useMemo(() => {
    const m = {}
    seats.forEach((s) => (m[s.seat_row] ||= []).push(s))
    return Object.entries(m)
  }, [seats])

  const toggle = (s) => {
    if (s.status !== 'AVAILABLE') return
    setPicked((p) => (p.includes(s.id) ? p.filter((x) => x !== s.id) : p.length < 8 ? [...p, s.id] : p))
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
      </div>
      {error && <p className="error" style={{ textAlign: 'center' }}>{error}</p>}
    </div>
  )
}
