import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { api } from '../api/client'
import { bookingStatus } from '../utils/bookingStatus'

const money = (n) =>
  Number(n).toLocaleString('vi-VN') + ' ₫'

const statusLabels = {
  PAID: 'Đã thanh toán',
  PENDING: 'Chờ thanh toán',
  CANCELLED: 'Đã hủy',
  EXPIRED: 'Đã hết hạn',
}

const seatLabels = {
  STANDARD: 'Tiêu chuẩn',
  VIP: 'VIP',
  COUPLE: 'Ghế đôi',
}

function Countdown({ startTime, now }) {
  const distance = new Date(startTime).getTime() - now

  if (!Number.isFinite(distance)) return null

  if (distance <= 0) {
    return (
      <div className="showtime-ended">
        Đã đến giờ chiếu
      </div>
    )
  }

  const total = Math.floor(distance / 1000)

  const units = [
    ['Ngày', Math.floor(total / 86400)],
    ['Giờ', Math.floor((total % 86400) / 3600)],
    ['Phút', Math.floor((total % 3600) / 60)],
    ['Giây', total % 60],
  ]

  return (
    <div className="ticket-countdown">
      <div className="eyebrow">
        THE SHOW BEGINS IN
      </div>

      <p>Thời gian còn lại đến buổi chiếu</p>

      <div className="countdown">
        {units.map(([label, value]) => (
          <div className="countdown-unit" key={label}>
            <strong>
              {String(value).padStart(2, '0')}
            </strong>

            <span>{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function Ticket({ ticket, booking }) {
  const checkedIn = ticket.status === 'CHECKED_IN'
  const [copyMessage, setCopyMessage] = useState('')

  async function copyTicketCode() {
    try {
      await navigator.clipboard.writeText(ticket.qr_code)
      setCopyMessage('Đã sao chép mã soát vé.')
    } catch {
      setCopyMessage('Hãy chọn và sao chép mã TK bên dưới.')
    }
  }

  return (
    <article className="admission-ticket">

      <div className="admission-main">

        <div className="admission-brand">
          ❦ CINEMA STAR ❦
        </div>

        <div className="admission-ornament">
          ───── ◆ ─────
        </div>

        <div className="eyebrow">
          ADMIT ONE · TEATRO CLASSICO
        </div>

        <h3>{booking.movie_title}</h3>

        <div className="admission-seat">
          <span>GHẾ NGỒI</span>
          <strong>{ticket.seat}</strong>
          <small>
            {seatLabels[ticket.seat_type]
              || ticket.seat_type}
          </small>
        </div>

        <div className="admission-meta">
          <div>
            <span>Rạp chiếu</span>
            <strong>{booking.cinema}</strong>
          </div>

          <div>
            <span>Phòng chiếu</span>
            <strong>{booking.auditorium}</strong>
          </div>

          <div>
            <span>Ngày chiếu</span>
            <strong>
              {new Date(
                booking.start_time
              ).toLocaleDateString('vi-VN')}
            </strong>
          </div>

          <div>
            <span>Giờ chiếu</span>
            <strong>
              {new Date(
                booking.start_time
              ).toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </strong>
          </div>
        </div>
      </div>

      <div className="admission-stub">

        <div className="eyebrow">
          ADMISSION PASS
        </div>

        <div className="ticket-qr-frame">
          <QRCodeSVG
            value={ticket.qr_code}
            size={144}
            level="M"
            marginSize={4}
            bgColor="#ffffff"
            fgColor="#29241f"
          />
        </div>

        <strong className="admission-code">
          Mã đơn: {booking.booking_code}
        </strong>

        <button type="button" className="secondary" onClick={copyTicketCode}>
          Sao chép mã soát vé
        </button>
        <p className="muted" style={{ overflowWrap: 'anywhere', userSelect: 'text', fontSize: '12px' }}>
          {ticket.qr_code}
        </p>
        {copyMessage && <small role="status">{copyMessage}</small>}

        <span className={
          'badge ' + (checkedIn ? 'used' : '')
        }>
          {checkedIn
            ? 'Đã soát vé'
            : 'Chưa sử dụng'}
        </span>

        <p className="muted">
          Xuất trình mã QR tại cửa phòng chiếu.
        </p>
      </div>

    </article>
  )
}

export default function MyTickets() {
  const [list, setList] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('ALL')
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    let active = true

    let inFlight = false
    async function refresh() {
      if (!active || inFlight) return
      inFlight = true
      try {
        const data = await api.myTickets()
        if (active) {
          setList(data)
          setError('')
        }
      } catch (e) {
        if (active) setError(e.message)
      } finally {
        inFlight = false
        if (active) setLoading(false)
      }
    }

    refresh()
    const timer = setInterval(() => {
      if (!document.hidden) refresh()
    }, 10000)
    window.addEventListener('focus', refresh)

    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  useEffect(() => {
    const timer = setInterval(
      () => setNow(Date.now()),
      1000
    )

    return () => clearInterval(timer)
  }, [])

  const upcoming = (b) =>
    b.status === 'PAID' &&
    new Date(b.start_time).getTime() > now

  const currentList = list.map((b) => ({ ...b, status: bookingStatus(b, now) }))

  const filtered = currentList
    .filter((b) => {
      if (filter === 'UPCOMING') {
        return upcoming(b)
      }

      if (filter === 'PENDING') {
        return b.status === 'PENDING'
      }

      if (filter === 'HISTORY') {
        return b.status !== 'PENDING' && !upcoming(b)
      }

      return true
    })
    .sort((a, b) => {
      if (upcoming(a) !== upcoming(b)) {
        return upcoming(a) ? -1 : 1
      }

      return upcoming(a)
        ? new Date(a.start_time) - new Date(b.start_time)
        : new Date(b.start_time) - new Date(a.start_time)
    })

  return (
    <main className="page my-tickets-page">

      <header className="tickets-heading">

        <div className="eyebrow">
          CINEMA STAR · PRIVATE COLLECTION
        </div>

        <div className="checkout-flourish">
          ❦ ───────── ◆ ───────── ❦
        </div>

        <h1>Vé của tôi</h1>

        <p className="muted">
          Lưu giữ những khoảnh khắc điện ảnh đáng nhớ
        </p>

      </header>

      <div className="ticket-overview">

        <div>
          <strong>{list.length}</strong>
          <span>Đơn đặt vé</span>
        </div>

        <div>
          <strong>
            {list.filter(upcoming).length}
          </strong>
          <span>Suất chiếu sắp tới</span>
        </div>

        <div>
          <strong>
            {list.filter(
              (b) => b.status === 'PAID'
            ).length}
          </strong>
          <span>Đã thanh toán</span>
        </div>

      </div>

      <nav className="ticket-filters"
        aria-label="Lọc đơn đặt vé">

        {[
          ['ALL', 'Tất cả'],
          ['UPCOMING', 'Sắp diễn ra'],
          ['PENDING', 'Chờ thanh toán'],
          ['HISTORY', 'Lịch sử đặt vé'],
        ].map(([value, label]) => (
          <button
            key={value}
            className={
              filter === value ? '' : 'secondary'
            }
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}

      </nav>

      {loading && (
        <p className="notice">
          Đang tải vé của bạn...
        </p>
      )}

      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="ornate-card empty-tickets">
          <div className="receipt-crest">❦</div>

          <h2>Chưa có đơn đặt vé phù hợp</h2>

          <p className="muted">
            Hãy khám phá những bộ phim đang được trình chiếu.
          </p>

          <Link className="btn" to="/">
            Khám phá phim
          </Link>
        </div>
      )}

      <div className="ticket-bookings">

        {filtered.map((b) => (
          <section
            className="ornate-card booking-collection"
            key={b.id}
          >

            <div className="booking-heading">

              <div>
                <div className="eyebrow">
                  RESERVATION · {b.booking_code}
                </div>

                <h2>{b.movie_title}</h2>

                <p className="muted">
                  {b.cinema} · {b.auditorium}
                </p>
              </div>

              <span className={
                'badge ' + b.status.toLowerCase()
              }>
                {statusLabels[b.status] || b.status}
              </span>

            </div>

            {b.status === 'PAID' && (
              <Countdown
                startTime={b.start_time}
                now={now}
              />
            )}

            {b.status === 'PENDING' && (
              <div className="notice">
                Đơn hàng đang chờ thanh toán.

                <Link
                  className="btn"
                  to={`/checkout/${b.id}`}
                >
                  Tiếp tục thanh toán
                </Link>
              </div>
            )}

            <div className="admission-list">

              {b.status === 'PAID' &&
                (b.tickets || [])
                  .filter((t) => t.qr_code)
                  .map((t) => (
                    <Ticket
                      key={t.ticket_id}
                      ticket={t}
                      booking={b}
                    />
                  ))}

            </div>

            <div className="booking-footer">

              <div>
                <span className="muted">
                  Tổng giá trị đơn hàng
                </span>

                <strong className="price">
                  {money(b.total_amount)}
                </strong>
              </div>

              <span className="eyebrow">
                THE ART OF CINEMA
              </span>

            </div>

          </section>
        ))}

      </div>

    </main>
  )
}