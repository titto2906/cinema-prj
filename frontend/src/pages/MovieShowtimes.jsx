import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'

const fmt = (iso) => new Date(iso).toLocaleString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

export default function MovieShowtimes() {
  const { id } = useParams()
  const [movie, setMovie] = useState(null)
  const [cinemas, setCinemas] = useState([])
  const [cinemaId, setCinemaId] = useState('')
  const [date, setDate] = useState('')
  const [list, setList] = useState([])

  useEffect(() => { api.movie(id).then(setMovie); api.cinemas().then(setCinemas) }, [id])
  useEffect(() => { api.showtimes({ movie_id: id, cinema_id: cinemaId, date }).then(setList) }, [id, cinemaId, date])

  return (
    <div className="page">
      {movie && <h2>{movie.title} <span className="muted">{movie.genre} · {movie.duration_minutes} phút</span></h2>}
      <div className="row">
        <select value={cinemaId} onChange={(e) => setCinemaId(e.target.value)}>
          <option value="">Tất cả rạp</option>
          {cinemas.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      {list.length === 0 && <p className="muted">Chưa có suất chiếu phù hợp.</p>}
      <div className="grid">
        {list.map((s) => (
          <Link key={s.id} to={`/showtimes/${s.id}`} className="card">
            <b>{fmt(s.start_time)}</b>
            <div className="muted">{s.cinema} · {s.auditorium}</div>
            <div>Còn {s.available_seats}/{s.total_seats} ghế</div>
          </Link>
        ))}
      </div>
    </div>
  )
}
