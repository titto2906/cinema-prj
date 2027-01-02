import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import HomeStage from '../components/HomeStage.jsx'
import { getFilmInfo } from '../data/filmInfo'

const PAGE_SIZE = 20
const DEBOUNCE_MS = 280

const FALLBACK_POSTER =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 450'><rect width='300' height='450' fill='%234e1923'/><rect x='16' y='16' width='268' height='418' fill='none' stroke='%23b49a63' stroke-width='3'/><text x='150' y='215' text-anchor='middle' fill='%23ded0ad' font-family='Georgia,serif' font-size='22'>CINEMA STAR</text><text x='150' y='248' text-anchor='middle' fill='%23ded0ad' font-family='Arial,sans-serif' font-size='12' letter-spacing='3'>TEATRO CLASSICO</text></svg>"

export default function Home() {
  const [tab, setTab] = useState('now')
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [movies, setMovies] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState('')
  const [retryTick, setRetryTick] = useState(0)

  const reqIdRef = useRef(0)
  const catalogRef = useRef(null)

  // HM-02: Debounce từ khóa tìm kiếm để không bắn request sau mỗi ký tự gõ nhanh
  useEffect(() => {
    const trimmed = q.trim()
    if (!trimmed) {
      setDebouncedQ('')
      return
    }
    const timer = setTimeout(() => setDebouncedQ(trimmed), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [q])

  // HM-01 & HM-02: Tải trang đầu khi đổi tab / từ khóa, bỏ qua response cũ đến muộn
  useEffect(() => {
    const reqId = ++reqIdRef.current
    setLoading(true)
    setLoadingMore(false)
    setError('')

    api
      .movies({ status: tab, q: debouncedQ || undefined, limit: PAGE_SIZE, offset: 0 })
      .then((rows) => {
        if (reqId !== reqIdRef.current) return
        const list = Array.isArray(rows) ? rows : []
        setMovies(list)
        setHasMore(list.length === PAGE_SIZE)
        setError('')
      })
      .catch((e) => {
        if (reqId !== reqIdRef.current) return
        setError(e.message || 'Không thể tải danh sách phim.')
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false)
      })
  }, [tab, debouncedQ, retryTick])

  // HM-03: Phân trang / tải thêm bằng limit + offset, hủy kết quả nếu bộ lọc đã đổi
  async function loadMore() {
    if (loading || loadingMore || !hasMore) return
    const activeReqId = reqIdRef.current
    setLoadingMore(true)
    setError('')

    try {
      const nextRows = await api.movies({
        status: tab,
        q: debouncedQ || undefined,
        limit: PAGE_SIZE,
        offset: movies.length,
      })
      if (activeReqId !== reqIdRef.current) return
      const batch = Array.isArray(nextRows) ? nextRows : []
      setMovies((prev) => {
        const seen = new Set(prev.map((m) => m.id))
        return [...prev, ...batch.filter((m) => !seen.has(m.id))]
      })
      setHasMore(batch.length === PAGE_SIZE)
    } catch (e) {
      if (activeReqId !== reqIdRef.current) return
      setError(e.message || 'Không thể tải thêm phim.')
    } finally {
      if (activeReqId === reqIdRef.current) setLoadingMore(false)
    }
  }

  return (
    <main className="page">
      <HomeStage catalogRef={catalogRef} />
      <div className="checkout-steps" style={{ marginTop: 0, marginBottom: 28 }}>
        <strong>01 · Chọn phim</strong>
        <span>02 · Chọn ghế</span>
        <span>03 · Thanh toán</span>
      </div>

      <section ref={catalogRef} className="ornate-card cinema-catalog-target" style={{ marginBottom: 32, padding: '22px 28px' }}>
        <div className="row" style={{ margin: 0, justifyContent: 'space-between' }}>
          <div className="row" style={{ margin: 0 }}>
            <button
              type="button"
              className={tab === 'now' ? '' : 'secondary'}
              onClick={() => setTab('now')}
            >
              Đang chiếu
            </button>
            <button
              type="button"
              className={tab === 'upcoming' ? '' : 'secondary'}
              onClick={() => setTab('upcoming')}
            >
              Sắp chiếu
            </button>
            <button
              type="button"
              className={tab === 'all' ? '' : 'secondary'}
              onClick={() => setTab('all')}
            >
              Tất cả
            </button>
          </div>

          <div className="row" style={{ margin: 0, flex: '1 1 260px', justifyContent: 'flex-end' }}>
            <input
              type="search"
              aria-label="Tìm phim theo tên"
              placeholder="Tìm tên phim..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ flex: '1 1 240px', maxWidth: 340 }}
            />
            {q && (
              <button type="button" className="secondary" onClick={() => setQ('')}>
                Xóa
              </button>
            )}
          </div>
        </div>
      </section>

      {error && (
        <div className="notice error" role="alert" style={{ marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <span>{error}</span>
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
          <div className="eyebrow">LOADING REPERTOIRE</div>
          <p className="muted" style={{ marginBottom: 0 }}>Đang tải danh sách phim...</p>
        </div>
      ) : !error && movies.length === 0 ? (
        <div className="ornate-card" role="status" style={{ textAlign: 'center' }}>
          <div className="eyebrow">NO FILMS FOUND</div>
          <h3 style={{ marginTop: 8, marginBottom: 8 }}>Chưa có bộ phim phù hợp</h3>
          <p className="muted" style={{ marginBottom: q ? 16 : 0 }}>
            {q
              ? `Không tìm thấy phim nào khớp với từ khóa "${q.trim()}".`
              : 'Hiện chưa có phim trong mục này.'}
          </p>
          {q && (
            <button type="button" className="secondary" onClick={() => setQ('')}>
              Xem toàn bộ phim
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid">
            {movies.map((m) => (
              <Link
                key={m.id}
                to={`/movies/${m.id}`}
                className="card movie-card"
                style={{ display: 'flex', flexDirection: 'column' }}
              >
                <img
                  src={getFilmInfo(m)?.posterUrl || m.poster_url || FALLBACK_POSTER}
                  alt={m.title}
                  loading="lazy"
                  onError={(e) => {
                    if (e.currentTarget.src !== FALLBACK_POSTER) {
                      e.currentTarget.src = FALLBACK_POSTER
                    }
                  }}
                />
                <div className="movie-card-content" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                  <div className="row" style={{ margin: '0 0 10px', justifyContent: 'space-between' }}>
                    {m.genre && <span className="badge">{m.genre}</span>}
                    <span className="muted" style={{ fontSize: 13 }}>{getFilmInfo(m)?.runtimeMinutes ?? m.duration_minutes} phút</span>
                  </div>
                  <h3 style={{ marginBottom: 8 }}>{m.title}</h3>
                  {m.release_date && (
                    <div className="muted" style={{ fontSize: 13, marginBottom: 14 }}>
                      {getFilmInfo(m) && m.poster_url === getFilmInfo(m).posterUrl ? 'Ngày chiếu demo' : 'Khởi chiếu'}: {new Date(m.release_date).toLocaleDateString('vi-VN')}
                    </div>
                  )}
                  <div style={{ marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--line)', fontWeight: 700, fontSize: 14 }}>
                    Xem lịch chiếu →
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {hasMore && (
            <div className="row" style={{ justifyContent: 'center', marginTop: 32 }}>
              <button type="button" className="secondary" disabled={loadingMore} onClick={loadMore}>
                {loadingMore ? 'Đang tải thêm...' : 'Tải thêm phim'}
              </button>
            </div>
          )}
        </>
      )}
    </main>
  )
}
