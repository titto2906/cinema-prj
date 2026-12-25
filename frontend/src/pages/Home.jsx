import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'

export default function Home() {
  const [tab, setTab] = useState('now')
  const [q, setQ] = useState('')
  const [movies, setMovies] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    api.movies({ status: tab, q, limit: 40 }).then(setMovies).catch((e) => setError(e.message))
  }, [tab, q])

  return (
    <div className="page">
      <div className="row">
        <button className={tab === 'now' ? '' : 'secondary'} onClick={() => setTab('now')}>Đang chiếu</button>
        <button className={tab === 'upcoming' ? '' : 'secondary'} onClick={() => setTab('upcoming')}>Sắp chiếu</button>
        <input placeholder="Tìm phim..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {error && <p className="error">{error}</p>}
      <div className="grid">
        {movies.map((m) => (
          <Link key={m.id} to={`/movies/${m.id}`} className="card movie">
            <img src={m.poster_url} alt={m.title} loading="lazy" />
            <h3>{m.title}</h3>
            <div className="muted">{m.genre} · {m.duration_minutes} phút</div>
          </Link>
        ))}
      </div>
    </div>
  )
}
