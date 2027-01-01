import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'

const fmt = (iso) =>
  new Date(iso).toLocaleString('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

const money = (n) => Number(n || 0).toLocaleString('vi-VN') + ' ₫'

export default function MovieShowtimes() {
  const { id } = useParams()
  const [movie, setMovie] = useState(null)
  const [cinemas, setCinemas] = useState([])
  const [metaError, setMetaError] = useState('')
  const [cinemaId, setCinemaId] = useState('')
  const [date, setDate] = useState('')
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryTick, setRetryTick] = useState(0)
  const [now, setNow] = useState(() => Date.now())

  const showtimeReqRef = useRef(0)

  // Cập nhật mốc thời gian để tự khóa suất chiếu vừa bước qua giờ bắt đầu (MS-01)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000)
    return () => clearInterval(timer)
  }, [])

  // Tải thông tin phim và danh sách rạp (MS-03)
  useEffect(() => {
    let active = true
    setMetaError('')
    Promise.all([api.movie(id), api.cinemas()])
      .then(([m, cs]) => {
        if (!active) return
        setMovie(m)
        setCinemas(Array.isArray(cs) ? cs : [])
      })
      .catch((e) => {
        if (!active) return
        setMetaError(e.message || 'Không thể tải thông tin phim.')
      })
    return () => {
      active = false
    }
  }, [id, retryTick])

  // MS-03 & MS-04: Tải suất chiếu theo bộ lọc, bỏ qua kết quả của request cũ khi đổi lọc liên tục
  useEffect(() => {
    const reqId = ++showtimeReqRef.current
    setLoading(true)
    setError('')

    api
      .showtimes({ movie_id: id, cinema_id: cinemaId, date })
      .then((rows) => {
        if (reqId !== showtimeReqRef.current) return
        setList(Array.isArray(rows) ? rows : [])
        setNow(Date.now())
        setError('')
      })
      .catch((e) => {
        if (reqId !== showtimeReqRef.current) return
        setError(e.message || 'Không thể tải danh sách suất chiếu.')
      })
      .finally(() => {
        if (reqId === showtimeReqRef.current) setLoading(false)
      })
  }, [id, cinemaId, date, retryTick])

  const combinedError = metaError || error

  return (
    <main className="page">
      <div style={{ marginBottom: 12 }}>
        <Link to="/" className="muted" style={{ fontWeight: 600 }}>
          ← Quay lại danh sách phim
        </Link>
      </div>

      <header className="checkout-heading">
        <div className="eyebrow">CINEMA STAR · TEATRO CLASSICO</div>
        <div className="checkout-flourish" aria-hidden="true">❦ ───────── ◆ ───────── ❦</div>
        <h1>{movie ? movie.title : 'Lịch chiếu phim'}</h1>
        {movie && (
          <p className="muted">
            {movie.genre ? `${movie.genre} · ` : ''}
            Thời lượng {movie.duration_minutes} phút
            {movie.release_date ? ` · Khởi chiếu ${new Date(movie.release_date).toLocaleDateString('vi-VN')}` : ''}
          </p>
        )}
        <div className="checkout-steps">
          <strong>01 · Chọn phim &amp; suất chiếu</strong>
          <span>02 · Chọn ghế</span>
          <span>03 · Thanh toán</span>
        </div>
      </header>

      <section className="ornate-card" style={{ marginBottom: 28, padding: '22px 28px' }}>
        <div className="row" style={{ margin: 0, alignItems: 'flex-end' }}>
          <div className="field" style={{ flex: '1 1 220px' }}>
            <label htmlFor="filter-cinema">Rạp chiếu</label>
            <select
              id="filter-cinema"
              value={cinemaId}
              onChange={(e) => setCinemaId(e.target.value)}
            >
              <option value="">Tất cả rạp</option>
              {cinemas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.city ? `(${c.city})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="field" style={{ flex: '1 1 200px' }}>
            <label htmlFor="filter-date">Ngày chiếu</label>
            <input
              id="filter-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          {(cinemaId || date) && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setCinemaId('')
                setDate('')
              }}
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      </section>

      {combinedError && (
        <div className="notice error" role="alert" style={{ marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <span>{combinedError}</span>
          <button
            type="button"
            className="secondary"
            style={{ minHeight: 34, padding: '6px 14px' }}
            onClick={() => setRetryTick((t) => t + 1)}
          >
            Thử lại
          </button>
        </div>
      )}

      {loading ? (
        <div className="ornate-card" role="status" style={{ textAlign: 'center' }}>
          <div className="eyebrow">LOADING SCHEDULE</div>
          <p className="muted" style={{ marginBottom: 0 }}>Đang tải danh sách suất chiếu...</p>
        </div>
      ) : !combinedError && list.length === 0 ? (
        <div className="ornate-card" role="status" style={{ textAlign: 'center' }}>
          <div className="eyebrow">NO SHOWTIMES AVAILABLE</div>
          <h3 style={{ marginTop: 8, marginBottom: 8 }}>Chưa có suất chiếu phù hợp</h3>
          <p className="muted" style={{ marginBottom: cinemaId || date ? 16 : 0 }}>
            Không tìm thấy suất chiếu nào khớp với rạp hoặc ngày bạn đã chọn.
          </p>
          {(cinemaId || date) && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setCinemaId('')
                setDate('')
              }}
            >
              Xem tất cả suất sắp tới
            </button>
          )}
        </div>
      ) : (
        <div className="grid">
          {list.map((s) => {
            const startMs = new Date(s.start_time).getTime()
            const isStarted = Number.isFinite(startMs) && startMs <= now
            const avail = Number(s.available_seats ?? 0)
            const total = Number(s.total_seats ?? 0)
            const isSoldOut = !isStarted && avail <= 0
            const canBook = !isStarted && !isSoldOut

            const cardContent = (
              <>
                <div className="row" style={{ margin: '0 0 10px', justifyContent: 'space-between' }}>
                  <strong style={{ fontSize: 17, color: 'var(--brand)' }}>{fmt(s.start_time)}</strong>
                  {isStarted ? (
                    <span className="badge expired">Đã qua giờ chiếu</span>
                  ) : isSoldOut ? (
                    <span className="badge cancelled">Hết vé</span>
                  ) : (
                    <span className="badge">Còn {avail}/{total} ghế</span>
                  )}
                </div>

                <div className="muted" style={{ marginBottom: 6 }}>
                  {s.cinema} · {s.auditorium}
                </div>

                {s.base_price != null && (
                  <div style={{ fontSize: 14, marginBottom: 14 }}>
                    Giá vé cơ bản: <span className="price">{money(s.base_price)}</span>
                  </div>
                )}

                <div
                  style={{
                    marginTop: 'auto',
                    paddingTop: 10,
                    borderTop: '1px solid var(--line)',
                    fontSize: 14,
                    fontWeight: 700,
                    color: canBook ? 'var(--brand)' : 'var(--muted)',
                  }}
                >
                  {isStarted
                    ? 'Suất chiếu đã bắt đầu'
                    : isSoldOut
                      ? `Hết vé (0/${total} ghế)`
                      : 'Chọn ghế ngồi →'}
                </div>
              </>
            )

            // MS-01 & MS-02: Không tạo Link đặt vé cho suất đã bắt đầu hoặc hết ghế
            if (!canBook) {
              return (
                <article
                  key={s.id}
                  className="card"
                  aria-disabled="true"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    opacity: 0.72,
                    background: '#efe7d6',
                    cursor: 'not-allowed',
                  }}
                >
                  {cardContent}
                </article>
              )
            }

            return (
              <Link
                key={s.id}
                to={`/showtimes/${s.id}`}
                className="card"
                style={{ display: 'flex', flexDirection: 'column' }}
              >
                {cardContent}
              </Link>
            )
          })}
        </div>
      )}
    </main>
  )
}
