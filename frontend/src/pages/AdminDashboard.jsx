import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
} from 'recharts'

import { api } from '../api/client'

const money = (n) =>
  Number(n || 0).toLocaleString('vi-VN') + ' ₫'

const number = (n) =>
  Number(n || 0).toLocaleString('vi-VN')

const percent = (n) =>
  Number(n || 0).toLocaleString('vi-VN', {
    maximumFractionDigits: 2,
  }) + '%'

const genres = [
  'Hành động',
  'Hài',
  'Kinh dị',
  'Tình cảm',
  'Hoạt hình',
  'Khoa học viễn tưởng',
  'Phiêu lưu',
  'Tâm lý',
]

const initialFilters = {
  date_from: '',
  date_to: '',
  cinema_id: '',
  genre: '',
}

const PAGE_SIZE = 12

function Metric({ title, value, tone }) {
  return (
    <article className={`dashboard-metric ${tone || ''}`}>
      <span className="dashboard-metric-label">{title}</span>
      <strong className="dashboard-metric-value">{value}</strong>
      <div className="dashboard-metric-decoration" aria-hidden="true">── ◆ ──</div>
    </article>
  )
}

function Pagination({ page, total, onChange, label }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  if (!total) return null
  return (
    <nav className="dashboard-pagination" aria-label={label}>
      <span aria-live="polite">
        Hiển thị {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} / {total}
      </span>
      <div className="dashboard-pagination-actions">
        <button type="button" className="secondary" disabled={page <= 1}
          onClick={() => onChange(page - 1)}>Trước</button>
        <span>Trang {page} / {pages}</span>
        <button type="button" className="secondary" disabled={page >= pages}
          onClick={() => onChange(page + 1)}>Sau</button>
      </div>
    </nav>
  )
}

export default function AdminDashboard() {

  const [f, setF] = useState(initialFilters)
  const [filters, setFilters] = useState(initialFilters)

  const [cinemas, setCinemas] = useState([])
  const [rev, setRev] = useState(null)
  const [chk, setChk] = useState(null)

  const [checkinDate, setCheckinDate] = useState('')
  const [activeCheckinDate, setActiveCheckinDate] = useState('')

  const [revenueLoading, setRevenueLoading] = useState(true)
  const [checkinLoading, setCheckinLoading] = useState(true)

  const [revenueError, setRevenueError] = useState('')
  const [checkinError, setCheckinError] = useState('')
  const [cinemaError, setCinemaError] = useState('')

  const [refresh, setRefresh] = useState(0)
  const [checkinRefresh, setCheckinRefresh] = useState(0)

  const [guestSearch, setGuestSearch] = useState('')
  const [revenuePage, setRevenuePage] = useState(1)
  const [guestPage, setGuestPage] = useState(1)

  useEffect(() => {
    let active = true

    api.cinemas()
      .then((data) => {
        if (active) setCinemas(data)
      })
      .catch((err) => {
        if (active) setCinemaError(err.message)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true

    setRevenueLoading(true)
    setRevenueError('')

    api.revenue(filters)
      .then((data) => {
        if (active) setRev(data)
      })
      .catch((err) => {
        if (active) {
          setRevenueError(err.message)
          setRev(null)
        }
      })
      .finally(() => {
        if (active) setRevenueLoading(false)
      })

    return () => {
      active = false
    }
  }, [filters, refresh])

  useEffect(() => {
    let active = true

    setCheckinLoading(true)
    setCheckinError('')

    api.checkinReport({
      date: activeCheckinDate,
    })
      .then((data) => {
        if (active) setChk(data)
      })
      .catch((err) => {
        if (active) {
          setCheckinError(err.message)
          setChk(null)
        }
      })
      .finally(() => {
        if (active) setCheckinLoading(false)
      })

    return () => {
      active = false
    }
  }, [activeCheckinDate, checkinRefresh])

  const set = (key) => (e) => {
    setF((old) => ({
      ...old,
      [key]: e.target.value,
    }))
  }

  function applyFilters(e) {
    e.preventDefault()

    if (
      f.date_from &&
      f.date_to &&
      f.date_from > f.date_to
    ) {
      setRevenueError(
        'Ngày bắt đầu không được lớn hơn ngày kết thúc.'
      )
      return
    }

    setRevenuePage(1)
    setFilters({ ...f })
    setRefresh((old) => old + 1)
  }

  function resetFilters() {
    setRevenuePage(1)
    setF(initialFilters)
    setFilters(initialFilters)
    setRefresh((old) => old + 1)
  }

  const summary = rev?.summary || {}
  const stats = chk?.stats || {}

  const totalRevenue =
    Number(summary.ticket_revenue || 0) +
    Number(summary.concession_revenue || 0)

  const revenueRows = [...(rev?.by_movie || [])]
    .map((m) => ({
      ...m,
      ticket_revenue: Number(m.ticket_revenue || 0),
      concession_revenue: Number(m.concession_revenue || 0),
    }))
    .sort(
      (a, b) =>
        b.ticket_revenue +
        b.concession_revenue -
        a.ticket_revenue -
        a.concession_revenue
    )

  const chartData = revenueRows.slice(0, 10)

  const revenuePie = [
    {
      name: 'Doanh thu vé',
      value: Number(summary.ticket_revenue || 0),
      color: '#702d35',
    },
    {
      name: 'Doanh thu combo',
      value: Number(summary.concession_revenue || 0),
      color: '#b49a63',
    },
  ]

  const checkinTotal =
    Number(stats.checked_in || 0) +
    Number(stats.not_checked_in || 0)

  const checkinRate = checkinTotal
    ? Number(stats.checked_in || 0) / checkinTotal * 100
    : 0

  const checkinPie = [
    {
      name: 'Đã soát vé',
      value: Number(stats.checked_in || 0),
      color: '#63745b',
    },
    {
      name: 'Chưa soát vé',
      value: Number(stats.not_checked_in || 0),
      color: '#b49a63',
    },
  ]

  const noShows = chk?.no_show_tickets || []

  const filteredGuests = noShows.filter((t) => {
    const query = guestSearch.trim().toLowerCase()

    return [
      t.booking_code,
      t.full_name,
      t.phone,
      t.title,
      t.seat,
    ].join(' ').toLowerCase().includes(query)
  })

  const currentRevenuePage = Math.min(revenuePage, Math.max(1, Math.ceil(revenueRows.length / PAGE_SIZE)))
  const currentGuestPage = Math.min(guestPage, Math.max(1, Math.ceil(filteredGuests.length / PAGE_SIZE)))
  const revenueOffset = (currentRevenuePage - 1) * PAGE_SIZE
  const guestOffset = (currentGuestPage - 1) * PAGE_SIZE

  return (
    <main className="page dashboard-page dashboard-v2">

      {/* Tiêu đề */}

      <header className="admin-heading">

        <div className="eyebrow">
          CINEMA STAR · EXECUTIVE OFFICE
        </div>

        <div className="checkout-flourish">
          ❦ ───────── ◆ ───────── ❦
        </div>

        <h1>Báo cáo & Thống kê</h1>

        <p className="muted">
          Toàn cảnh hoạt động kinh doanh và vận hành rạp chiếu
        </p>

      </header>

      {/* Báo cáo doanh thu */}

      <section className="dashboard-section">

        <div className="dashboard-section-heading">

          <span className="eyebrow">
            TÀI CHÍNH
          </span>

          <h2>Doanh thu & Hiệu quả kinh doanh</h2>

          <div className="ornament-divider">◆</div>

        </div>

        {/* Bộ lọc */}

        <section className="ornate-card dashboard-filter-card">

          <h3>Phạm vi báo cáo</h3>

          <form
            className="dashboard-filters"
            onSubmit={applyFilters}
          >

            <div className="field">
              <label htmlFor="report-from">
                Từ ngày
              </label>

              <input
                id="report-from"
                type="date"
                value={f.date_from}
                onChange={set('date_from')}
              />
            </div>

            <div className="field">
              <label htmlFor="report-to">
                Đến ngày
              </label>

              <input
                id="report-to"
                type="date"
                min={f.date_from || undefined}
                value={f.date_to}
                onChange={set('date_to')}
              />
            </div>

            <div className="field">
              <label htmlFor="report-cinema">
                Rạp chiếu
              </label>

              <select
                id="report-cinema"
                value={f.cinema_id}
                onChange={set('cinema_id')}
              >
                <option value="">Tất cả rạp</option>

                {cinemas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="report-genre">
                Thể loại
              </label>

              <select
                id="report-genre"
                value={f.genre}
                onChange={set('genre')}
              >
                <option value="">Mọi thể loại</option>

                {genres.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </div>

            <div className="dashboard-filter-actions">

              <button
                type="button"
                className="secondary"
                onClick={resetFilters}
              >
                Đặt lại
              </button>

              <button type="submit">
                Áp dụng
              </button>

            </div>

          </form>

          <p className="dashboard-filter-help">Báo cáo lọc theo ngày chiếu, không phải ngày thanh toán. Để trống nếu không giới hạn ngày.</p>

          {cinemaError && (
            <p className="error">
              Không tải được danh sách rạp: {cinemaError}
            </p>
          )}

        </section>

        {revenueError && (
          <p className="notice error" role="alert">
            {revenueError}
          </p>
        )}

        {revenueLoading ? (
          <p className="notice">
            Đang tải báo cáo doanh thu...
          </p>
        ) : rev && (
          <>

            {/* Tổng doanh thu */}
            <section className="revenue-hero">
              <div className="revenue-hero-content">
                <h2>Tổng doanh thu vé và combo</h2>
                <strong>{money(totalRevenue)}</strong>
                <div className="revenue-hero-divider" aria-hidden="true">── ◆ ──</div>
                <p>Tổng hợp theo phạm vi báo cáo đã áp dụng</p>
              </div>
            </section>

            {/* Các chỉ số */}

            <div className="dashboard-metrics">

              <Metric
                title="Doanh thu vé"
                value={money(summary.ticket_revenue)}
              />

              <Metric
                title="Doanh thu combo"
                value={money(summary.concession_revenue)}
                tone="gold-tone"
              />

              <Metric
                title="Vé bán ra"
                value={number(summary.tickets_sold)}
              />

              <Metric
                title="Tỷ lệ lấp đầy"
                value={percent(summary.fill_rate_percent)}
                tone="olive-tone"
              />

            </div>

            {/* Biểu đồ */}

            <div className="dashboard-charts">

              <section className="ornate-card dashboard-chart-card">

                <h3>Doanh thu theo phim</h3>

                <p className="muted">
                  10 phim có tổng doanh thu cao nhất
                </p>

                {chartData.length ? (
                  <div className="dashboard-bar-chart">

                    <ResponsiveContainer
                      width="100%"
                      height="100%"
                    >
                      <BarChart
                        data={chartData}
                        margin={{
                          top: 20,
                          right: 12,
                          bottom: 12,
                          left: 5,
                        }}
                      >

                        <CartesianGrid
                          stroke="#ded0ad"
                          strokeDasharray="3 4"
                          vertical={false}
                        />

                        <XAxis
                          dataKey="title"
                          angle={-30}
                          textAnchor="end"
                          interval={0}
                          height={75}
                          tick={{
                            fontSize: 12,
                            fill: '#786e60',
                          }}
                          tickFormatter={(v) =>
                            v.length > 18
                              ? v.slice(0, 16) + '…'
                              : v
                          }
                        />

                        <YAxis
                          tick={{ fontSize: 12, fill: '#5f5346' }}
                          tickFormatter={(v) =>
                            v >= 1000000
                              ? `${v / 1000000}tr`
                              : `${v / 1000}k`
                          }
                        />

                        <Tooltip
                          formatter={(v) => money(v)}
                          contentStyle={{
                            background: '#fffaf0',
                            border: '1px solid #b49a63',
                          }}
                        />

                        <Legend
                          verticalAlign="top"
                          height={36}
                        />

                        <Bar
                          dataKey="ticket_revenue"
                          name="Doanh thu vé"
                          stackId="revenue"
                          fill="#702d35"
                        />

                        <Bar
                          dataKey="concession_revenue"
                          name="Doanh thu combo"
                          stackId="revenue"
                          fill="#b49a63"
                        />

                      </BarChart>
                    </ResponsiveContainer>

                  </div>
                ) : (
                  <p className="dashboard-empty">
                    Chưa có dữ liệu doanh thu.
                  </p>
                )}

              </section>

              {/* Cơ cấu doanh thu */}

              <section className="ornate-card dashboard-chart-card">

                <h3>Cơ cấu doanh thu</h3>

                <p className="muted">
                  Vé điện ảnh và đồ ăn, thức uống
                </p>

                {totalRevenue > 0 ? (
                  <div className="dashboard-donut">

                    <ResponsiveContainer
                      width="100%"
                      height="100%"
                    >
                      <PieChart>

                        <Pie
                          data={revenuePie}
                          dataKey="value"
                          nameKey="name"
                          innerRadius="58%"
                          outerRadius="85%"
                          paddingAngle={3}
                          stroke="none"
                        >
                          {revenuePie.map((item) => (
                            <Cell
                              key={item.name}
                              fill={item.color}
                            />
                          ))}
                        </Pie>

                        <Tooltip
                          formatter={(v) => money(v)}
                        />

                      </PieChart>
                    </ResponsiveContainer>

                  </div>
                ) : (
                  <p className="dashboard-empty">
                    Chưa phát sinh doanh thu.
                  </p>
                )}

                <div className="dashboard-legend">

                  {revenuePie.map((item) => (
                    <div
                      className="dashboard-legend-row"
                      key={item.name}
                    >

                      <span
                        className="legend-dot"
                        style={{
                          background: item.color,
                        }}
                      />

                      <div className="legend-name">
                        {item.name}

                        <small>
                          {money(item.value)}
                        </small>
                      </div>

                      <strong>
                        {percent(
                          totalRevenue
                            ? item.value / totalRevenue * 100
                            : 0
                        )}
                      </strong>

                    </div>
                  ))}

                </div>

              </section>

            </div>

            {/* Bảng chi tiết */}

            <section className="ornate-card dashboard-table-card">

              <h3>Sổ doanh thu theo phim</h3>

              <div className="table-wrap">

                <table className="dashboard-table">

                  <thead>
                    <tr>
                      <th>STT</th>
                      <th>Bộ phim</th>
                      <th>Vé bán</th>
                      <th>Doanh thu vé</th>
                      <th>Doanh thu combo</th>
                      <th>Tổng doanh thu</th>
                    </tr>
                  </thead>

                  <tbody>

                    {revenueRows.slice(revenueOffset, revenueOffset + PAGE_SIZE).map((m, i) => (
                      <tr key={m.movie_id}>

                        <td>{revenueOffset + i + 1}</td>

                        <td>
                          <strong>{m.title}</strong>
                        </td>

                        <td>{number(m.tickets_sold)}</td>

                        <td>{money(m.ticket_revenue)}</td>

                        <td>{money(m.concession_revenue)}</td>

                        <td className="price">
                          {money(
                            m.ticket_revenue +
                            m.concession_revenue
                          )}
                        </td>

                      </tr>
                    ))}

                    {revenueRows.length === 0 && (
                      <tr>
                        <td colSpan={6}
                          className="dashboard-empty">
                          Không có dữ liệu phù hợp.
                        </td>
                      </tr>
                    )}

                  </tbody>

                </table>

              </div>
              <Pagination page={currentRevenuePage} total={revenueRows.length}
                onChange={setRevenuePage} label="Phân trang doanh thu" />

            </section>

          </>
        )}

      </section>

      {/* Báo cáo vận hành */}

      <section className="dashboard-section operations-section">

        <div className="dashboard-section-heading">

          <span className="eyebrow">
            VẬN HÀNH
          </span>

          <h2>Soát vé & Hiệu quả vận hành</h2>

          <div className="ornament-divider">◆</div>

        </div>

        <section className="ornate-card">

          <form
            className="checkin-report-filter"
            onSubmit={(e) => {
              e.preventDefault()
              setGuestPage(1)
              setActiveCheckinDate(checkinDate)
              setCheckinRefresh((old) => old + 1)
            }}
          >

            <div>
              <h3>Ngày báo cáo soát vé</h3>

              <p className="muted">
                Lọc theo ngày chiếu. Để trống để xem tất cả các ngày.
              </p>
            </div>

            <input
              type="date"
              aria-label="Ngày báo cáo soát vé"
              value={checkinDate}
              onChange={(e) =>
                setCheckinDate(e.target.value)
              }
            />

            <button type="submit">
              Xem báo cáo
            </button>

          </form>

        </section>

        {checkinError && (
          <p className="notice error" role="alert">
            {checkinError}
          </p>
        )}

        {checkinLoading ? (
          <p className="notice">
            Đang tải báo cáo soát vé...
          </p>
        ) : chk && (
          <>

            <div className="dashboard-metrics">

              <Metric
                title="Vé đã soát"
                value={number(stats.checked_in)}
                tone="olive-tone"
              />

              <Metric
                title="Vé chưa soát"
                value={number(stats.not_checked_in)}
                tone="gold-tone"
              />

              <Metric
                title="Đơn hết hạn giữ ghế"
                value={number(stats.expired_bookings)}
              />

              <Metric
                title="Tỷ lệ hủy / hết hạn"
                value={percent(stats.cancel_rate_percent)}
              />

            </div>

            <section className="ornate-card checkin-overview">

              <div className="checkin-overview-content">

                <h3>Tỷ lệ vé đã soát</h3>

                <strong className="checkin-rate">
                  {checkinTotal
                    ? percent(checkinRate)
                    : '—'}
                </strong>

                <p className="muted">
                  {number(stats.checked_in)} trên tổng số
                  {' '}{number(checkinTotal)} vé trong báo cáo
                </p>
                <p className="muted">
                  Vé chưa soát gồm cả vé của suất chiếu chưa diễn ra; tỷ lệ này không phải tỷ lệ khách bỏ vé.
                </p>

                <div className="checkin-progress">

                  <div
                    style={{
                      width:
                        Math.min(
                          100,
                          Math.max(0, checkinRate)
                        ) + '%',
                    }}
                  />

                </div>

                <div className="dashboard-legend">

                  {checkinPie.map((item) => (
                    <div
                      className="dashboard-legend-row"
                      key={item.name}
                    >

                      <span
                        className="legend-dot"
                        style={{
                          background: item.color,
                        }}
                      />

                      <div className="legend-name">
                        {item.name}
                      </div>

                      <strong>
                        {number(item.value)}
                      </strong>

                    </div>
                  ))}

                </div>

              </div>

              <div className="checkin-chart">

                {checkinTotal > 0 ? (
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >
                    <PieChart>

                      <Pie
                        data={checkinPie}
                        dataKey="value"
                        nameKey="name"
                        innerRadius="60%"
                        outerRadius="85%"
                        paddingAngle={3}
                        stroke="none"
                      >
                        {checkinPie.map((item) => (
                          <Cell
                            key={item.name}
                            fill={item.color}
                          />
                        ))}
                      </Pie>

                      <Tooltip />

                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="dashboard-empty">
                    Chưa có dữ liệu soát vé.
                  </p>
                )}

              </div>

            </section>

            {/* Khách không đến soát vé */}

            <section className="ornate-card dashboard-table-card">

              <div className="register-heading">

                <div>
                  <h3>Vé quá giờ chưa soát</h3>

                  <p className="muted">
                    {filteredGuests.length} / {noShows.length} vé trong báo cáo
                  </p>
                </div>

                <input
                  aria-label="Tìm vé quá giờ"
                  placeholder="Tìm khách, mã đơn, phim..."
                  value={guestSearch}
                  onChange={(e) => {
                    setGuestPage(1)
                    setGuestSearch(e.target.value)
                  }}
                />

              </div>

              <div className="table-wrap">

                <table className="dashboard-table">

                  <thead>
                    <tr>
                      <th>Mã đơn</th>
                      <th>Khách hàng</th>
                      <th>Số điện thoại</th>
                      <th>Bộ phim</th>
                      <th>Ghế</th>
                      <th>Giờ chiếu</th>
                    </tr>
                  </thead>

                  <tbody>

                    {filteredGuests.slice(guestOffset, guestOffset + PAGE_SIZE).map((t) => (
                      <tr key={t.ticket_id}>

                        <td className="price">
                          {t.booking_code}
                        </td>

                        <td>{t.full_name}</td>

                        <td>{t.phone}</td>

                        <td>{t.title}</td>

                        <td>
                          <span className="schedule-id">
                            {t.seat}
                          </span>
                        </td>

                        <td>
                          {new Date(
                            t.start_time
                          ).toLocaleString('vi-VN')}
                        </td>

                      </tr>
                    ))}

                    {filteredGuests.length === 0 && (
                      <tr>
                        <td colSpan={6}
                          className="dashboard-empty">
                          Không có vé phù hợp.
                        </td>
                      </tr>
                    )}

                  </tbody>

                </table>

              </div>
              <Pagination page={currentGuestPage} total={filteredGuests.length}
                onChange={setGuestPage} label="Phân trang vé quá giờ" />

            </section>

          </>
        )}

      </section>

      <footer className="staff-footer">

        <div>❦ ───────── ◆ ───────── ❦</div>

        <p>CINEMA STAR · EXECUTIVE OFFICE</p>

        <span>The Art of Excellence</span>

      </footer>

    </main>
  )
}
