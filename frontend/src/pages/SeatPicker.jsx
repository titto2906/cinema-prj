import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth.jsx'
import { getFilmInfo } from '../data/filmInfo'
import './SeatPicker.css'

const POLL_MS = 5000 // "real-time" bằng polling 5s. Có thể nâng cấp WebSocket/SSE sau.
const MAX_SEATS = 8

const LIMIT_NOTICE =
  'Mỗi đơn chỉ được chọn tối đa 8 ghế. Vui lòng bỏ chọn bớt ghế nếu muốn đổi sang ghế khác.'

const SWATCH_STYLE = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontWeight: 600,
  flexShrink: 0,
  cursor: 'default',
}

const legendItemStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
}

export default function SeatPicker() {
  const { id } = useParams()
  const { user } = useAuth()
  const nav = useNavigate()

  const [info, setInfo] = useState(null)
  const [seats, setSeats] = useState([])
  const [picked, setPicked] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  const pickedRef = useRef([])
  const seatMapRef = useRef(new Map())
  const holdingRef = useRef(false)
  const reqSeqRef = useRef(0)

  useEffect(() => {
    pickedRef.current = picked
  }, [picked])

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000)
    return () => clearInterval(timer)
  }, [])

  // Khi chuyển sang suất chiếu khác, đặt lại lựa chọn và thông báo
  useEffect(() => {
    pickedRef.current = []
    setPicked([])
    setError('')
    setNotice('')
    setLoading(true)
  }, [id])

  const formatSeatLabels = useCallback((ids, sourceMap) => {
    const map = sourceMap || seatMapRef.current
    return ids.map((sid) => {
      const s = map.get(sid)
      return s ? `${s.seat_row}${s.seat_number}` : `#${sid}`
    })
  }, [])

  // SP-02: Cập nhật sơ đồ ghế từ API/polling và báo rõ mã ghế vừa mất nếu đang được chọn
  const applySeats = useCallback(
    (nextSeats, { silent = false } = {}) => {
      const list = Array.isArray(nextSeats) ? nextSeats : []
      const byId = new Map(list.map((s) => [s.id, s]))
      seatMapRef.current = byId
      setSeats(list)

      if (!holdingRef.current && list.length > 0 && pickedRef.current.length > 0) {
        const lostIds = pickedRef.current.filter((sid) => {
          const s = byId.get(sid)
          return !s || s.status !== 'AVAILABLE'
        })
        if (lostIds.length > 0) {
          const lostSet = new Set(lostIds)
          const remaining = pickedRef.current.filter((sid) => !lostSet.has(sid))
          pickedRef.current = remaining
          setPicked(remaining)
          if (!silent) {
            const labels = formatSeatLabels(lostIds, byId)
            setNotice(
              `Ghế ${labels.join(', ')} vừa được người khác giữ hoặc mua nên đã bỏ khỏi lựa chọn của bạn.`
            )
          }
        }
      }
    },
    [formatSeatLabels]
  )

  const load = useCallback(
    async ({ initial = false } = {}) => {
      const seq = ++reqSeqRef.current
      if (initial) setLoading(true)
      try {
        const rows = await api.seats(id)
        if (seq !== reqSeqRef.current) return
        applySeats(rows)
        if (initial) setError('')
      } catch (e) {
        if (seq !== reqSeqRef.current) return
        setError(e.message || 'Không thể tải sơ đồ ghế.')
      } finally {
        if (initial && seq === reqSeqRef.current) setLoading(false)
      }
    },
    [id, applySeats]
  )

  useEffect(() => {
    let active = true
    api
      .showtime(id)
      .then((st) => {
        if (active) setInfo(st)
      })
      .catch((e) => {
        if (active) setError(e.message || 'Không tìm thấy suất chiếu.')
      })
    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    load({ initial: true })
    const t = setInterval(() => load({ initial: false }), POLL_MS)
    return () => clearInterval(t)
  }, [load])

  const isStarted = Boolean(
    info?.start_time && new Date(info.start_time).getTime() <= now
  )
  const isNonCustomer = Boolean(user && user.role !== 'CUSTOMER')

  const rows = useMemo(() => {
    const m = {}
    seats.forEach((s) => (m[s.seat_row] ||= []).push(s))
    return Object.entries(m)
  }, [seats])

  const selectedLabels = useMemo(() => {
    const byId = new Map(seats.map((s) => [s.id, s]))
    return picked
      .map((sid) => byId.get(sid))
      .filter(Boolean)
      .map((s) => `${s.seat_row}${s.seat_number}`)
  }, [picked, seats])

  // SP-04, SP-05, SP-06: Khóa thao tác khi đang tạo đơn / sai role / quá hạn / vượt 8 ghế
  const toggle = (s) => {
    if (busy || isStarted) return
    if (isNonCustomer) {
      setError(`Tài khoản ${user.role} không dùng để đặt vé khách hàng.`)
      return
    }
    if (s.status !== 'AVAILABLE') return

    if (pickedRef.current.includes(s.id)) {
      const next = pickedRef.current.filter((x) => x !== s.id)
      pickedRef.current = next
      setPicked(next)
      if (notice === LIMIT_NOTICE) setNotice('')
      return
    }

    if (pickedRef.current.length >= MAX_SEATS) {
      setNotice(LIMIT_NOTICE)
      return
    }

    const next = [...pickedRef.current, s.id]
    pickedRef.current = next
    setPicked(next)
    if (notice === LIMIT_NOTICE) setNotice('')
  }

  // SP-03, SP-04, SP-06: Kiểm tra role CUSTOMER, khóa thao tác khi tạo đơn, giữ lại ghế hợp lệ khi 409
  async function hold() {
    if (busy || holdingRef.current || !pickedRef.current.length) return
    if (!user) return nav('/login', { state: { from: `/showtimes/${id}` } })
    if (user.role !== 'CUSTOMER') {
      setError(
        `Bạn đang đăng nhập với quyền ${user.role}. Chỉ tài khoản Khách hàng (CUSTOMER) mới có thể đặt vé.`
      )
      return
    }
    if (isStarted) {
      setError('Suất chiếu đã bắt đầu, không thể đặt vé.')
      return
    }

    const requestedIds = [...pickedRef.current]
    holdingRef.current = true
    setBusy(true)
    setError('')
    setNotice('')

    try {
      const b = await api.createBooking({
        showtime_id: Number(id),
        seat_ids: requestedIds,
      })
      nav(`/checkout/${b.id}`)
    } catch (e) {
      if (e.status === 409) {
        const fresh = await api.seats(id).catch(() => null)
        const latestList = Array.isArray(fresh) ? fresh : seats
        const byId = new Map(latestList.map((s) => [s.id, s]))
        if (Array.isArray(fresh)) {
          seatMapRef.current = byId
          setSeats(fresh)
        }

        const detailSeatIds = Array.isArray(e.detail?.seat_ids)
          ? e.detail.seat_ids.map(Number)
          : []
        const conflictSet = new Set(detailSeatIds)

        if (Array.isArray(fresh)) {
          for (const sid of requestedIds) {
            const seat = byId.get(sid)
            if (!seat || seat.status !== 'AVAILABLE') conflictSet.add(sid)
          }
        }

        const removedIds = requestedIds.filter((sid) => conflictSet.has(sid))
        const validIds =
          removedIds.length > 0
            ? requestedIds.filter((sid) => !conflictSet.has(sid))
            : Array.isArray(fresh)
              ? requestedIds.filter((sid) => byId.get(sid)?.status === 'AVAILABLE')
              : []

        pickedRef.current = validIds
        setPicked(validIds)

        const conflictLabels = formatSeatLabels(
          removedIds.length > 0 ? removedIds : detailSeatIds,
          byId
        )

        if (conflictLabels.length > 0 && validIds.length > 0) {
          setError(
            `Ghế ${conflictLabels.join(', ')} vừa có người khác giữ. Các ghế hợp lệ còn lại vẫn được giữ trong lựa chọn của bạn.`
          )
        } else if (conflictLabels.length > 0) {
          setError(
            `Ghế ${conflictLabels.join(', ')} vừa có người khác giữ, vui lòng chọn ghế khác.`
          )
        } else {
          setError('Ghế vừa có người khác giữ, vui lòng chọn ghế khác.')
        }
      } else {
        // Không xóa danh sách ghế đang chọn khi gặp lỗi mạng / lỗi không phải xung đột ghế
        setError(e.message || 'Không thể tạo đơn giữ ghế, vui lòng thử lại.')
      }
    } finally {
      holdingRef.current = false
      setBusy(false)
    }
  }

  // Chỉ dùng metadata để trang trí; không đổi ID phim hay dữ liệu suất chiếu.
  const film = getFilmInfo(info)
  const backdropFile = film?.posterUrl?.match(/\b(film-\d{2}\.webp)$/)?.[1]
  const backdropUrl = backdropFile ? `/artwork/film-backdrops/${backdropFile}` : null
  const stageColumns = Math.max(0, ...rows.map(([, list]) => list.length)) || 10
  const showtimeLabel = info ? new Date(info.start_time).toLocaleString('vi-VN') : ''
  const basePrice = info?.base_price != null && Number.isFinite(Number(info.base_price))
    ? new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(info.base_price))
    : null

  return (
    <main className="page seat-picker-page">
      {backdropUrl && (
        <div
          key={backdropUrl}
          className="seat-page-watermark"
          aria-hidden="true"
          style={{ '--film-watermark': `url("${backdropUrl}")` }}
        >
          <img
            src={backdropUrl}
            alt=""
            onError={(e) => { e.currentTarget.hidden = true }}
          />
        </div>
      )}
      <div style={{ marginBottom: 12 }}>
        <Link
          to={info?.movie_id ? `/movies/${info.movie_id}` : '/'}
          className="muted"
          style={{ fontWeight: 600 }}
        >
          ← Quay lại lịch chiếu
        </Link>
      </div>

      <header className="seat-hero">
        <div className="seat-hero-content">
          <h1>{info ? info.title : 'Chọn ghế ngồi'}</h1>
          {info && <p>{info.cinema} · {info.auditorium} · {showtimeLabel}</p>}
        </div>
      </header>
      <div className="checkout-steps seat-booking-steps">
        <span>01 · Chọn phim</span>
        <strong>02 · Chọn ghế</strong>
        <span>03 · Thanh toán</span>
      </div>

      {isNonCustomer && (
        <p className="notice" role="status" style={{ marginBottom: 20 }}>
          Bạn đang đăng nhập với vai trò <strong>{user.role}</strong>. Chức năng đặt vé trực tuyến chỉ dành cho tài khoản Khách hàng (<strong>CUSTOMER</strong>).
        </p>
      )}

      {isStarted && (
        <p className="notice error" role="alert" style={{ marginBottom: 20 }}>
          Suất chiếu này đã bắt đầu nên không thể tiếp tục đặt ghế.
        </p>
      )}

      {notice && (
        <p className="notice" role="status" style={{ marginBottom: 20 }}>
          {notice}
        </p>
      )}

      {error && (
        <p className="notice error" role="alert" style={{ marginBottom: 20 }}>
          {error}
        </p>
      )}

      <div className="seat-booking-layout">
        <section className="ornate-card seat-auditorium-card">
          <div className="seat-card-heading">
            <h2>Sơ đồ khán phòng</h2>
            <span className="badge">Tối đa {MAX_SEATS} ghế / đơn</span>
          </div>

          <div className="seat-scroll">
            <div className="seat-map" aria-busy={busy} style={{ '--seat-columns': stageColumns }}>
              <div className="seat-stage">
                <img src="/artwork/seat-opera-stage.webp" alt="Vị trí màn chiếu" />
              </div>
              {loading && seats.length === 0 ? (
                <p className="muted" role="status" style={{ textAlign: 'center', padding: '24px 0' }}>
                  Đang tải sơ đồ ghế...
                </p>
              ) : rows.map(([r, list]) => (
                <div key={r} className="seat-row">
                  <b>{r}</b>
                  {list.map((s) => {
                    const isSelected = picked.includes(s.id)
                    const nonInteractive =
                      busy || isStarted || isNonCustomer || s.status !== 'AVAILABLE'
                    return (
                      <button
                        key={s.id}
                        type="button"
                        disabled={busy}
                        aria-pressed={isSelected}
                        aria-disabled={nonInteractive}
                        title={`${r}${s.seat_number} · ${s.seat_type} · ${s.status}`}
                        onClick={() => toggle(s)}
                        className={`seat ${s.seat_type} ${s.status} ${isSelected ? 'selected' : ''}`}
                      >
                        <span className="seat-number">{s.seat_number}</span>
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* SP-01: Bảng chú thích dùng chính CSS class .seat để khớp 100% màu sắc và đường viền */}
          <div className="seat-legend-panel">
            <div className="legend" style={{ marginTop: 0 }}>
              <strong style={{ color: 'var(--ink)' }}>Loại ghế:</strong>
              <span style={legendItemStyle}>
                <span className="seat STANDARD AVAILABLE" style={SWATCH_STYLE} aria-hidden="true"><span className="seat-number">A1</span></span>
                <span>Thường</span>
              </span>
              <span style={legendItemStyle}>
                <span className="seat VIP AVAILABLE" style={SWATCH_STYLE} aria-hidden="true"><span className="seat-number">V1</span></span>
                <span>VIP</span>
              </span>
              <span style={legendItemStyle}>
                <span className="seat COUPLE AVAILABLE" style={SWATCH_STYLE} aria-hidden="true"><span className="seat-number">C1</span></span>
                <span>Couple (Ghế đôi)</span>
              </span>
            </div>

            <div className="legend" style={{ marginTop: 14 }}>
              <strong style={{ color: 'var(--ink)' }}>Trạng thái:</strong>
              <span style={legendItemStyle}>
                <span className="seat STANDARD selected" style={SWATCH_STYLE} aria-hidden="true"><span className="seat-number">✓</span></span>
                <span>Bạn đang chọn</span>
              </span>
              <span style={legendItemStyle}>
                <span className="seat STANDARD HELD" style={SWATCH_STYLE} aria-hidden="true"><span className="seat-number">…</span></span>
                <span>Đang được giữ</span>
              </span>
              <span style={legendItemStyle}>
                <span className="seat STANDARD BOOKED" style={SWATCH_STYLE} aria-hidden="true"><span className="seat-number">✕</span></span>
                <span>Đã bán</span>
              </span>
            </div>
          </div>

        </section>

        <aside className="ornate-card seat-summary-card" aria-labelledby="seat-summary-title">
          <h2 id="seat-summary-title">Ghế đã chọn</h2>
          <div className="seat-summary-selection" aria-live="polite">
            {selectedLabels.length > 0 ? (
              <div className="seat-summary-chips">
                {selectedLabels.map((label) => (
                  <span className="seat STANDARD selected seat-summary-chip" key={label}><span className="seat-number">{label}</span></span>
                ))}
              </div>
            ) : (
              <p className="muted">Chọn các ghế còn trống trên sơ đồ để tiếp tục.</p>
            )}
            <span className="badge seat-summary-count">{picked.length} / {MAX_SEATS} ghế</span>
          </div>

          <div className="ornament-divider" aria-hidden="true">◆</div>
          {info && (
            <dl className="seat-summary-info">
              <dt>Phim</dt><dd>{info.title}</dd>
              <dt>Phòng chiếu</dt><dd>{info.cinema} · {info.auditorium}</dd>
              <dt>Suất chiếu</dt><dd>{showtimeLabel}</dd>
              {basePrice && <><dt className="seat-base-price">Giá vé cơ bản</dt><dd className="seat-base-price">{basePrice}</dd></>}
            </dl>
          )}
          <div className="seat-summary-actions">
            <button
              type="button"
              disabled={!picked.length || busy || isStarted || isNonCustomer}
              onClick={hold}
            >
              {busy ? 'Đang giữ ghế...' : 'Tiếp tục (giữ ghế 5 phút)'}
            </button>
            {picked.length > 0 && (
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => {
                  pickedRef.current = []
                  setPicked([])
                  if (notice === LIMIT_NOTICE) setNotice('')
                }}
              >
                Bỏ chọn tất cả
              </button>
            )}
          </div>
        </aside>
      </div>
    </main>
  )
}
