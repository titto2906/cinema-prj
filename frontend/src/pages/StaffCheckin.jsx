import { useRef, useState } from 'react'
import { api } from '../api/client'

const statusLabels = {
  PAID: 'Đã thanh toán',
  PENDING: 'Chờ thanh toán',
  CANCELLED: 'Đã hủy',
  EXPIRED: 'Hết hạn',
}

export default function StaffCheckin() {
  const [code, setCode] = useState('')
  const [result, setResult] = useState(null)
  const [lookupQ, setLookupQ] = useState('')
  const [orders, setOrders] = useState([])
  const [verifying, setVerifying] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searched, setSearched] = useState(false)
  const [lookupError, setLookupError] = useState('')
  const [history, setHistory] = useState([])

  const qrInput = useRef(null)
  const verifyLock = useRef(false)

  async function verify(e) {
    e.preventDefault()

    const value = code.trim()

    if (!value || verifyLock.current) return

    verifyLock.current = true
    setVerifying(true)
    setResult(null)

    try {
      const response = await api.verifyQr(value)
      if (response?.result !== 'OK') {
        throw new Error('Phản hồi xác thực không hợp lệ.')
      }

      setCode('')
      const entry = {
        ...response,
        ok: true,
        scannedAt: new Date(),
      }

      setResult(entry)

      setHistory((old) =>
        [entry, ...old].slice(0, 10)
      )
    } catch (err) {
      // 400/404/409 are the check-in API's business rejections.
      // Other failures do not establish whether the ticket is valid.
      const rejected = [400, 404, 409].includes(err.status)
      const entry = {
        ok: false,
        systemError: !rejected,
        message: rejected ? err.message : 'Không thể xác minh vé: ' + err.message,
        scannedAt: new Date(),
      }
      if (rejected) setCode('')

      setResult(entry)

      setHistory((old) =>
        [entry, ...old].slice(0, 10)
      )
    } finally {
      setVerifying(false)
      verifyLock.current = false

      requestAnimationFrame(() => {
        qrInput.current?.focus()
      })
    }
  }

  async function lookup(e) {
    e.preventDefault()

    const value = lookupQ.trim()

    if (!value || searching) return

    setSearching(true)
    setSearched(true)
    setLookupError('')
    setOrders([])

    try {
      const isPhone = /^\d{8,}$/.test(value)

      const data = await api.lookup(
        isPhone
          ? { phone: value }
          : { code: value }
      )

      setOrders(data)
    } catch (err) {
      setLookupError(err.message)
    } finally {
      setSearching(false)
    }
  }

  const successCount = history.filter(
    (item) => item.ok
  ).length

  const failedCount = history.filter(
    (item) => !item.ok && !item.systemError
  ).length

  return (
    <main className="page staff-page staff-v2">

      {/* Tiêu đề */}

      <header className="staff-heading">
        <div className="eyebrow">
          CINEMA STAR · STAFF PORTAL
        </div>

        <div className="checkout-flourish">
          ❦ ───────── ◆ ───────── ❦
        </div>

        <h1>Kiểm soát vé</h1>

        <p className="muted">
          Chào đón khán giả đến với nghệ thuật điện ảnh
        </p>
      </header>

      {/* Thống kê phiên làm việc */}

      <section className="staff-metrics">

        <div className="staff-metric">
          <span className="eyebrow">
            LƯỢT QUÉT GẦN NHẤT
          </span>

          <strong>{history.length}</strong>

          <span className="staff-metric-flourish" aria-hidden="true">──── ◆ ────</span>
        </div>

        <div className="staff-metric">
          <span className="eyebrow">
            VÉ HỢP LỆ
          </span>

          <strong className="metric-success">
            {successCount}
          </strong>

          <span className="staff-metric-flourish" aria-hidden="true">──── ◆ ────</span>
        </div>

        <div className="staff-metric">
          <span className="eyebrow">
            VÉ BỊ TỪ CHỐI
          </span>

          <strong className="metric-failed">
            {failedCount}
          </strong>

          <span className="staff-metric-flourish" aria-hidden="true">──── ◆ ────</span>
        </div>

      </section>

      <div className="staff-layout">

        {/* Xác thực vé */}

        <section className="ornate-card scan-panel">

          <div className="eyebrow">
            I · ADMISSION CONTROL
          </div>

          <h2>Xác thực vé điện tử</h2>

          <div className="ornament-divider">◆</div>

          <img className="staff-scan-art" src="/artwork/staff-admission.png" alt="" aria-hidden="true" />

          <p className="scan-instruction">
            Quét bằng đầu đọc QR hoặc nhập mã vé
            do khách hàng cung cấp.
          </p>

          <form onSubmit={verify}
            className="scan-form">

            <label htmlFor="qr-code">
              Mã QR của vé
            </label>

            <input
              id="qr-code"
              ref={qrInput}
              autoFocus
              autoComplete="off"
              placeholder="Nhập hoặc dán mã TK-..."
              value={code}
              disabled={verifying}
              onChange={(e) =>
                setCode(e.target.value)
              }
            />

            <button
              className="scan-submit"
              disabled={verifying || !code.trim()}
            >
              {verifying
                ? 'Đang xác thực...'
                : 'Xác nhận soát vé'}
            </button>

          </form>

          {result && (
            <div
              role="status"
              className={
                'scan-result ' +
                (result.ok
                  ? 'scan-success'
                  : 'scan-failed')
              }
            >
              <div className="scan-result-symbol">
                {result.ok ? '✓' : '×'}
              </div>

              <h3>
                {result.ok
                  ? 'Vé hợp lệ'
                  : result.systemError ? 'Lỗi xác minh hệ thống' : 'Không thể xác thực'}
              </h3>

              {result.ok ? (
                <>
                  <p>{result.movie}</p>

                  <strong className="verified-seat">
                    Ghế {result.seat}
                  </strong>

                  <p>Giờ chiếu: {new Date(result.start_time).toLocaleString('vi-VN')}</p>
                  <p>Soát vé thành công</p>
                </>
              ) : (
                <div>
                  <p>{result.message}</p>
                  {result.systemError && <p>Kiểm tra kết nối hoặc đăng nhập lại rồi thử xác minh.</p>}
                </div>
              )}

            </div>
          )}

        </section>

        {/* Lịch sử quét */}

        <section className="ornate-card scan-history">

          <div className="eyebrow">
            II · ADMISSION REGISTER
          </div>

          <h2>Nhật ký soát vé</h2>

          <p className="muted">
            Tối đa 10 lượt xác thực gần nhất
            trong phiên mở trang.
          </p>
          {history.some((item) => item.systemError) && (
            <p className="muted">
              Lỗi hệ thống: {history.filter((item) => item.systemError).length} lượt (không tính là vé bị từ chối).
            </p>
          )}

          <div className="ornament-divider">◆</div>

          {history.length === 0 ? (
            <div className="history-empty">

              <img className="staff-ledger-art" src="/artwork/staff-ledger.png" alt="" aria-hidden="true" />

              <p>Chưa có lượt soát vé nào.</p>

            </div>
          ) : (
            <div className="history-list">

              {history.map((item, index) => (
                <article
                  className="history-item"
                  key={`${item.scannedAt.getTime()}-${index}`}
                >
                  <div className={
                    'history-symbol ' +
                    (item.ok ? 'valid' : 'invalid')
                  }>
                    {item.ok ? '✓' : '×'}
                  </div>

                  <div className="history-info">

                    <strong>
                      {item.ok
                        ? item.movie
                        : item.systemError ? 'Lỗi hệ thống' : 'Xác thực thất bại'}
                    </strong>

                    <span>
                      {item.ok
                        ? `Ghế ${item.seat}`
                        : item.message}
                    </span>

                  </div>

                  <time>
                    {item.scannedAt.toLocaleTimeString(
                      'vi-VN'
                    )}
                  </time>

                </article>
              ))}

            </div>
          )}

        </section>

      </div>

      {/* Tra cứu đơn đặt vé */}

      <section className="ornate-card staff-lookup">
        <div className="staff-lookup-heading">

        <div className="eyebrow">
          III · RESERVATION DIRECTORY
        </div>

        <h2>Tra cứu đơn đặt vé</h2>

        <p className="muted">
          Hỗ trợ khách hàng tìm lại thông tin đặt vé.
        </p>
        </div>

        <form
          className="lookup-form"
          onSubmit={lookup}
        >

          <input
            aria-label="Mã đơn hoặc số điện thoại"
            placeholder="Nhập mã BK... hoặc số điện thoại"
            value={lookupQ}
            disabled={searching}
            onChange={(e) =>
              setLookupQ(e.target.value)
            }
          />

          <button
            disabled={
              searching || !lookupQ.trim()
            }
          >
            {searching
              ? 'Đang tìm kiếm...'
              : 'Tra cứu'}
          </button>

        </form>

        {lookupError && (
          <p className="notice error" role="alert">
            {lookupError}
          </p>
        )}

        {searched &&
          !searching &&
          !lookupError &&
          orders.length === 0 && (
            <p className="notice">
              Không tìm thấy đơn đặt vé phù hợp.
            </p>
          )}

        {orders.length > 0 && (
          <>
            <p className="muted">
              Tìm thấy {orders.length} đơn đặt vé
            </p>

            <div className="table-wrap">

              <table>

                <thead>
                  <tr>
                    <th>Mã đơn</th>
                    <th>Khách hàng</th>
                    <th>Số điện thoại</th>
                    <th>Phim</th>
                    <th>Giờ chiếu</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>

                <tbody>

                  {orders.map((o) => (
                    <tr key={o.id}>

                      <td>
                        <strong className="price">
                          {o.booking_code}
                        </strong>
                      </td>

                      <td>{o.full_name}</td>

                      <td>{o.phone}</td>

                      <td>{o.title}</td>

                      <td>
                        {new Date(
                          o.start_time
                        ).toLocaleString('vi-VN')}
                      </td>

                      <td>
                        <span className={
                          'badge ' +
                          o.status.toLowerCase()
                        }>
                          {statusLabels[o.status]
                            || o.status}
                        </span>
                      </td>

                    </tr>
                  ))}

                </tbody>

              </table>

            </div>
          </>
        )}

      </section>

      <footer className="staff-footer">
        <div>❦ ───────── ◆ ───────── ❦</div>

        <p>CINEMA STAR · TEATRO CLASSICO</p>

        <span>The Art of Hospitality</span>
      </footer>

    </main>
  )
}