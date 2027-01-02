import { useState } from 'react'
import { getFilmInfo } from '../data/filmInfo'
import './MovieFeature.css'

function Poster({ movie, film }) {
  const image = film?.posterUrl || (movie.poster_url?.includes('picsum.photos') ? null : movie.poster_url)
  const [failed, setFailed] = useState(false)
  return (
    <div className="film-poster-frame">
      {image && !failed ? (
        <img src={image} alt={`Poster ${movie.title}`} onError={() => setFailed(true)} />
      ) : (
        <div className="film-poster-fallback">
          <img src="/artwork/cinema-emblem.svg" alt="" />
          <strong>{movie.title}</strong>
          <span>Chưa có poster</span>
        </div>
      )}
    </div>
  )
}

function Trailer({ film, title }) {
  const [playing, setPlaying] = useState(false)
  const videoId = film?.trailerId
  if (!videoId || !/^[\w-]{11}$/.test(videoId)) {
    return <p className="film-trailer-unavailable">Trailer chưa được cập nhật.</p>
  }
  const youtubeUrl = `https://www.youtube.com/watch?v=${videoId}`
  return (
    <section className="film-trailer" aria-label="Trailer phim">
      {!playing ? (
        <button className="film-trailer-preview" type="button" onClick={() => setPlaying(true)} aria-label={`Xem trailer ${title}`}>
          <span className="film-trailer-backdrop" style={{ backgroundImage: `url("${film.posterUrl}")` }} aria-hidden="true" />
          <span className="film-trailer-play" aria-hidden="true">▶</span>
          <span className="film-trailer-label">Xem trailer</span>
        </button>
      ) : (
        <>
          <div className="film-trailer-player">
            <iframe
              title={`Trailer ${title}`}
              src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
          <div className="film-trailer-links">
            <button type="button" className="secondary" onClick={() => setPlaying(false)}>Đóng trailer</button>
            <a href={youtubeUrl} target="_blank" rel="noopener noreferrer">Mở trên YouTube ↗</a>
          </div>
        </>
      )}
    </section>
  )
}

export default function MovieFeature({ movie }) {
  if (!movie) return <header className="film-feature-loading"><h1>Lịch chiếu phim</h1></header>
  const film = getFilmInfo(movie)
  const release = movie.release_date ? new Date(movie.release_date + (movie.release_date.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('vi-VN') : ''
  const localDemo = film && movie.poster_url === film.posterUrl

  return (
    <header className="film-feature ornate-card">
      <Poster key={movie.title + movie.poster_url} movie={movie} film={film} />
      <div className="film-feature-copy">
        <div className="film-feature-flourish" aria-hidden="true" />
        <h1>{movie.title}</h1>
        <div className="film-feature-meta">
          {movie.genre && <span>{movie.genre}</span>}
          <span>{film?.runtimeMinutes ?? movie.duration_minutes} phút</span>
          {film?.year && <span>{film.year}</span>}
        </div>
        {release && <p className="film-feature-release">{localDemo ? 'Ngày chiếu theo dữ liệu demo' : 'Khởi chiếu'}: {release}</p>}
        <div className="film-feature-divider" aria-hidden="true"><span>◆</span></div>
        <h2>Giới thiệu</h2>
        <p className="film-feature-synopsis">{film?.synopsis || 'Thông tin giới thiệu phim chưa được cập nhật.'}</p>
        <Trailer key={movie.title} film={film} title={movie.title} />
        {localDemo && film.runtimeMinutes !== movie.duration_minutes && (
          <p className="film-feature-demo-note">Thời lượng xếp lịch thử nghiệm: {movie.duration_minutes} phút.</p>
        )}
      </div>
    </header>
  )
}
