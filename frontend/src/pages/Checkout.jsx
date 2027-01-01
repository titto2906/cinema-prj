import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { bookingStatus } from '../utils/bookingStatus'

// Artwork only: exact product names supplied by the existing API.
const CONCESSION_ARTWORK = {
  'Bắp rang bơ (M)': 'popcorn-m',
  'Bắp rang bơ (L)': 'popcorn-l',
  'Coca-Cola (M)': 'cola-m',
  'Coca-Cola (L)': 'cola-l',
  'Combo 1 người': 'combo-1',
  'Combo 2 người': 'combo-2',
  'Hot dog': 'hot-dog',
  'Nước suối': 'water',
}

const money = (n) =>
  Number(n).toLocaleString('vi-VN') + ' ₫'

const methods = [
  ['MOMO', 'MoMo'],
  ['ZALOPAY', 'ZaloPay'],
  ['CARD', 'Thẻ ngân hàng'],
  ['BANKING', 'Chuyển khoản'],
]

export default function Checkout() {
  const { bookingId } = useParams()
  const nav = useNavigate()

  const [booking, setBooking] = useState(null)
  const [menu, setMenu] = useState([])
  const [qty, setQty] = useState({})
  const [method, setMethod] = useState('MOMO')
  const [now, setNow] = useState(Date.now())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    setBooking(null)
    setError('')
    setNow(Date.now())

    Promise.all([
      api.booking(bookingId),
      api.concessions(),
    ])
      .then(([b, items]) => {
        if (!active) return

        setBooking(b)
        setMenu(items)

        const initial = {}

        for (const c of b.concessions || []) {
          const item = items.find(
            (m) => m.name === c.name
          )

          if (item) initial[item.id] = c.quantity
        }

        setQty(initial)
      })
      .catch((e) => {
        if (active) setError(e.message)
      })

    return () => {
      active = false
    }
  }, [bookingId])

  useEffect(() => {
    if (!booking?.expires_at) return

    function tick() {
      setNow(Date.now())
    }

    tick()

    const timer = setInterval(tick, 500)

    return () => clearInterval(timer)
  }, [booking?.expires_at])

  function changeQuantity(id, delta) {
    setQty((old) => ({
      ...old,
      [id]: Math.max(
        0,
        Math.min(20, (old[id] || 0) + delta)
      ),
    }))
  }

  async function pay() {
    if (busy || expired || !Number.isFinite(Date.parse(booking.expires_at)) || Date.parse(booking.expires_at) <= Date.now()) return

    setBusy(true)
    setError('')

    try {
      const items = Object.entries(qty)
        .filter(([, q]) => q > 0)
        .map(([id, q]) => ({
          concession_id: Number(id),
          quantity: q,
        }))

      await api.setConcessions(bookingId, items)

      await api.confirmPayment(
        Number(bookingId),
        method
      )

      nav('/my-tickets')
    } catch (e) {
      setError(e.message)
      // An API error does not prove the booking is still unpaid.
      try {
        const updated = await api.booking(bookingId)
        setBooking(updated)
        if (updated.status === 'PAID') nav('/my-tickets')
      } catch {
        // Keep the original error if verification is unavailable.
      }
    } finally {
      setBusy(false)
    }
  }

  async function cancel() {
    if (busy || expired || Date.parse(booking.expires_at) <= Date.now()) return

    if (!window.confirm('Bạn muốn hủy đơn đặt vé?')) {
      return
    }

    setBusy(true)

    try {
      await api.cancelBooking(bookingId)
      nav('/')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (!booking) {
    return (
      <main className="page">
        <div className="ornate-card">
          <h2>Thanh toán</h2>
          <p role="status">
            {error || 'Đang tải thông tin đặt vé...'}
          </p>
        </div>
      </main>
    )
  }

  const status = bookingStatus(booking, now)
  const expired = status !== 'PENDING'
  const deadline = Date.parse(booking.expires_at)
  const left = Number.isFinite(deadline)
    ? Math.max(0, Math.ceil((deadline - now) / 1000))
    : null
  const canRebook = new Date(booking.start_time).getTime() > now
  const statusMessage = {
    PAID: 'Đơn đặt vé đã được thanh toán.',
    CANCELLED: 'Đơn đặt vé đã bị hủy.',
    EXPIRED: 'Đơn đặt vé đã hết thời gian giữ ghế.',
  }[status] || 'Đơn không còn ở trạng thái chờ thanh toán.'

  const ticketTotal = booking.tickets.reduce(
    (sum, t) => sum + Number(t.price),
    0
  )

  const foodTotal = expired
    ? (booking.concessions || []).reduce(
        (sum, c) => sum + Number(c.unit_price) * c.quantity, 0
      )
    : menu.reduce(
        (sum, c) =>
          sum + Number(c.price) * (qty[c.id] || 0),
        0
      )

  const minutes = String(
    Math.floor((left || 0) / 60)
  ).padStart(2, '0')

  const seconds = String(
    (left || 0) % 60
  ).padStart(2, '0')

  return (
    <main className="page checkout-page">

      {/* Tiêu đề */}

      <header className="checkout-heading">
        <div className="eyebrow">
          CINEMA STAR · TEATRO CLASSICO
        </div>

        <div className="checkout-flourish">
          ❦ ───────── ◆ ───────── ❦
        </div>

        <h1>Hoàn tất đặt vé</h1>

        <p className="muted">
          Một buổi tối đáng nhớ đang chờ đón bạn
        </p>

        <div className="checkout-steps">
          <span>01 · Chọn phim</span>
          <span>02 · Chọn ghế</span>
          <strong>03 · Thanh toán</strong>
        </div>
      </header>

      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}

      {expired && (
        <p className={status === 'PAID' ? 'notice' : 'notice error'} role="status">
          {statusMessage}
        </p>
      )}

      <div className="checkout-layout">

        <div className="stack">

          {/* Thông tin suất chiếu */}

          <section className="ornate-card">
            <div className="eyebrow">
              I · THE PERFORMANCE
            </div>

            <h2>Suất chiếu của bạn</h2>

            <div className="ornament-divider">◆</div>

            <h3>{booking.movie_title}</h3>

            <dl className="checkout-details">
              <dt>Rạp chiếu</dt>
              <dd>{booking.cinema}</dd>

              <dt>Phòng chiếu</dt>
              <dd>{booking.auditorium}</dd>

              <dt>Thời gian</dt>
              <dd>
                {new Date(
                  booking.start_time
                ).toLocaleString('vi-VN')}
              </dd>

              <dt>Ghế đã chọn</dt>
              <dd>
                {booking.tickets.map((t) => (
                  <span
                    className="checkout-seat"
                    key={t.ticket_id || t.seat}
                  >
                    {t.seat} · {t.seat_type}
                  </span>
                ))}
              </dd>
            </dl>
          </section>

          {/* Combo đồ ăn */}

          <section className="ornate-card">
            <div className="eyebrow">
              II · THE REFRESHMENTS
            </div>

            <h2>Thưởng thức trọn vẹn</h2>

            <p className="muted">
              Lựa chọn đồ ăn và thức uống cho
              buổi chiếu của bạn.
            </p>

            <div className="concession-list">
              {menu.map((c) => (
                <article
                  className="concession-item"
                  key={c.id}
                >
                  <div
                    className="concession-emblem"
                    data-artwork={CONCESSION_ARTWORK[c.name]}
                    aria-hidden="true"
                  >
                    {CONCESSION_ARTWORK[c.name]
                      ? <span className="concession-illustration" />
                      : '❦'}
                  </div>

                  <div className="concession-info">
                    <h3>{c.name}</h3>

                    <p className="muted">
                      {c.description}
                    </p>

                    <strong className="price">
                      {money(c.price)}
                    </strong>
                  </div>

                  <div className="quantity-control">
                    <button
                      className="secondary"
                      disabled={
                        busy || expired || !qty[c.id]
                      }
                      aria-label={`Giảm ${c.name}`}
                      onClick={() =>
                        changeQuantity(c.id, -1)
                      }
                    >
                      −
                    </button>

                    <strong>{qty[c.id] || 0}</strong>

                    <button
                      className="secondary"
                      disabled={
                        busy ||
                        expired ||
                        (qty[c.id] || 0) >= 20
                      }
                      aria-label={`Tăng ${c.name}`}
                      onClick={() =>
                        changeQuantity(c.id, 1)
                      }
                    >
                      +
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Phương thức thanh toán */}

          <section className="ornate-card">
            <div className="eyebrow">
              III · THE PAYMENT
            </div>

            <h2>Phương thức thanh toán</h2>

            <div className="payment-options">
              {methods.map(([value, label]) => (
                <label
                  key={value}
                  className={
                    'payment-option ' +
                    (method === value ? 'chosen' : '')
                  }
                >
                  <input
                    type="radio"
                    name="payment"
                    value={value}
                    checked={method === value}
                    disabled={busy || expired}
                    onChange={() => setMethod(value)}
                  />

                  <span
                    className="payment-artwork"
                    data-method={value}
                    aria-hidden="true"
                  >
                    <span className="payment-illustration" />
                  </span>
                  <span className="payment-name">{label}</span>
                </label>
              ))}
            </div>

            <p className="muted">
              Thanh toán mô phỏng phục vụ đồ án.
            </p>
          </section>
        </div>

        {/* Bảng tổng tiền */}

        <aside className="order-summary">
          <div className="ornate-card checkout-receipt">

            <div className="receipt-crest">❦</div>

            <div className="eyebrow">
              YOUR RESERVATION
            </div>

            <h2>Phiếu đặt vé</h2>

            <p className="ticket-code">
              {booking.booking_code}
            </p>

            {booking.status === 'PENDING' && (
              <div className="reservation-clock">
                <span>THỜI GIAN GIỮ GHẾ</span>

                <strong className="timer">
                  {left === null
                    ? '--:--'
                    : `${minutes}:${seconds}`}
                </strong>
              </div>
            )}

            <div className="ornament-divider">◆</div>

            {booking.tickets.map((t) => (
              <div
                className="receipt-line"
                key={t.ticket_id || t.seat}
              >
                <span>Vé · {t.seat}</span>
                <span>{money(t.price)}</span>
              </div>
            ))}

            <div className="receipt-line">
              <span>Bắp nước</span>
              <span>{money(foodTotal)}</span>
            </div>

            <div className="ornament-divider">◆</div>

            <div className="receipt-total">
              <span>Tổng thanh toán</span>

              <strong className="total-price">
                {money(expired ? booking.total_amount : ticketTotal + foodTotal)}
              </strong>
            </div>

            {expired ? (
              <button
                className="checkout-pay"
                disabled={busy}
                onClick={() => nav(status === 'PAID'
                  ? '/my-tickets'
                  : canRebook ? `/showtimes/${booking.showtime_id}` : '/')}
              >
                {status === 'PAID' ? 'Xem vé điện tử' : canRebook ? 'Chọn ghế lại' : 'Chọn suất chiếu khác'}
              </button>
            ) : (
              <>
                <button
                  className="checkout-pay"
                  disabled={busy || left === null}
                  onClick={pay}
                >
                  {busy ? 'Đang xử lý...' : 'Xác nhận thanh toán'}
                </button>

                <button
                  className="secondary checkout-cancel"
                  disabled={busy}
                  onClick={cancel}
                >
                  Hủy đặt vé
                </button>
              </>
            )}

            <p className="receipt-footer">
              CINEMA STAR
              <br />
              The Art of Cinema
            </p>
          </div>
        </aside>
      </div>
    </main>
  )
}