import { useEffect, useState } from 'react'
import { api } from '../api/client'

const money = (n) =>
  Number(n).toLocaleString('vi-VN') + ' ₫'

const dateTime = (value) =>
  new Date(value).toLocaleString('vi-VN')

const initialForm = {
  movie_id: '',
  auditorium_id: '',
  start_time: '',
  base_price: 90000,
}

export default function AdminShowtimes() {
  const [list, setList] = useState([])
  const [auds, setAuds] = useState([])
  const [movies, setMovies] = useState([])
  const [f, setF] = useState(initialForm)

  const [msg, setMsg] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const [search, setSearch] = useState('')
  const [cinemaFilter, setCinemaFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')

  async function load() {
    setLoading(true)
    setLoadError('')

    try {
      const data = await api.adminShowtimes({ limit: 500 })
      setList(data)
    } catch (err) {
      setLoadError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()

    Promise.all([
      api.adminAuditoriums(),
      api.movies({ status: 'all', limit: 100 }),
    ])
      .then(([auditoriums, movieList]) => {
        setAuds(auditoriums)
        setMovies(movieList)
      })
      .catch((err) => {
        setMsg({
          ok: false,
          text: err.message,
        })
      })
  }, [])

  const set = (key) => (e) => {
    setF((old) => ({
      ...old,
      [key]: e.target.value,
    }))
  }

  async function submit(e) {
    e.preventDefault()

    if (busy) return

    const start = Date.parse(f.start_time)
    const price = Number(f.base_price)
    if (!Number.isFinite(start) || start <= Date.now()) {
      setMsg({ ok: false, text: 'Thời gian bắt đầu phải ở trong tương lai.' })
      return
    }
    if (!Number.isFinite(price) || price <= 0) {
      setMsg({ ok: false, text: 'Giá vé cơ bản phải lớn hơn 0.' })
      return
    }

    setBusy(true)
    setMsg(null)

    try {
      const response = await api.adminCreateShowtime({
        ...f,
        movie_id: Number(f.movie_id),
        auditorium_id: Number(f.auditorium_id),
        base_price: Number(f.base_price),
      })

      setMsg({
        ok: true,
        text:
          `Đã tạo suất chiếu #${response.id}. ` +
          `Kết thúc lúc ${dateTime(response.end_time)}.`,
      })

      setF((old) => ({
        ...old,
        start_time: '',
      }))

      await load()

    } catch (err) {
      const conflicts = err.detail?.conflicts

      setMsg({
        ok: false,
        text: Array.isArray(conflicts)
          ? 'Trùng lịch với suất: ' +
            conflicts.map((x) =>
              `#${x.showtime_id} ` +
              `(${dateTime(x.start_time)})`
            ).join(', ')
          : err.message,
      })
    } finally {
      setBusy(false)
    }
  }

  async function remove(showtime) {
    if (busy) return

    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa suất chiếu ` +
      `#${showtime.id} – ${showtime.title}?`
    )

    if (!confirmed) return

    setBusy(true)
    setMsg(null)

    try {
      await api.adminDeleteShowtime(showtime.id)

      setMsg({
        ok: true,
        text: `Đã xóa suất chiếu #${showtime.id}.`,
      })

      await load()
    } catch (err) {
      setMsg({
        ok: false,
        text: err.message,
      })
    } finally {
      setBusy(false)
    }
  }

  const selectedMovie = movies.find(
    (m) => String(m.id) === String(f.movie_id)
  )

  const selectedAuditorium = auds.find(
    (a) => String(a.id) === String(f.auditorium_id)
  )

  const estimatedEnd =
    selectedMovie && f.start_time
      ? new Date(
          new Date(f.start_time).getTime() +
          (Number(selectedMovie.duration_minutes) + 15)
            * 60000
        )
      : null

  const cinemas = [
    ...new Set(list.map((s) => s.cinema)),
  ].filter(Boolean)

  const upcoming = list.filter(
    (s) => new Date(s.start_time).getTime() > Date.now()
  ).length

  const filtered = list
    .filter((s) => {
      const query = search.trim().toLowerCase()

      const text = [
        s.id,
        s.title,
        s.cinema,
        s.auditorium,
      ].join(' ').toLowerCase()

      const matchesSearch = text.includes(query)

      const matchesCinema =
        !cinemaFilter || s.cinema === cinemaFilter

      const localDate = new Date(s.start_time)
        .toLocaleDateString('sv-SE')

      const matchesDate =
        !dateFilter || localDate === dateFilter

      return (
        matchesSearch &&
        matchesCinema &&
        matchesDate
      )
    })
    .sort(
      (a, b) =>
        new Date(a.start_time) -
        new Date(b.start_time)
    )

  return (
    <main className="page showtimes-admin schedule-v2">

      {/* Tiêu đề */}

      <header className="admin-heading">

        <div className="eyebrow">
          CINEMA STAR · ADMINISTRATION
        </div>

        <div className="checkout-flourish">
          ❦ ───────── ◆ ───────── ❦
        </div>

        <h1>Quản lý lịch chiếu</h1>

        <p className="muted">
          Điều hành những buổi trình diễn điện ảnh
        </p>

      </header>

      {/* Tổng quan */}

      <section className="schedule-metrics">

        <article className="schedule-metric">
          <span>{list.length >= 500 ? "Suất chiếu đã tải" : "Tổng suất chiếu"}</span>
          <strong>{loading || loadError ? '—' : list.length}</strong>
          <small className="schedule-metric-flourish" aria-hidden="true">──── ◆ ────</small>
        </article>

        <article className="schedule-metric">
          <span>Suất chiếu sắp tới</span>
          <strong>{loading || loadError ? '—' : upcoming}</strong>
          <small className="schedule-metric-flourish" aria-hidden="true">──── ◆ ────</small>
        </article>

        <article className="schedule-metric">
          <span>Phòng chiếu</span>
          <strong>{auds.length}</strong>
          <small className="schedule-metric-flourish" aria-hidden="true">──── ◆ ────</small>
        </article>

        <article className="schedule-metric">
          <span>Phim đã tải</span>
          <strong>{movies.length}</strong>
          <small className="schedule-metric-flourish" aria-hidden="true">──── ◆ ────</small>
        </article>

      </section>

      {/* Tạo suất chiếu */}

      <div className="schedule-create-layout">

        <section className="ornate-card">

          <div className="eyebrow">
            I · PERFORMANCE PLANNING
          </div>

          <h2>Tạo suất chiếu mới</h2>

          <p className="muted">
            Thiết lập lịch trình cho buổi chiếu tiếp theo.
          </p>

          <div className="ornament-divider">◆</div>

          <form
            className="schedule-form"
            onSubmit={submit}
          >

            <fieldset disabled={busy}>

              <div className="schedule-fields">

                <div className="field">
                  <label htmlFor="movie">
                    Bộ phim
                  </label>

                  <select
                    id="movie"
                    value={f.movie_id}
                    onChange={set('movie_id')}
                    required
                  >
                    <option value="">
                      Chọn phim
                    </option>

                    {movies.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title} ({m.duration_minutes} phút)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="auditorium">
                    Rạp và phòng chiếu
                  </label>

                  <select
                    id="auditorium"
                    value={f.auditorium_id}
                    onChange={set('auditorium_id')}
                    required
                  >
                    <option value="">
                      Chọn phòng chiếu
                    </option>

                    {auds.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.cinema} – {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="start-time">
                    Thời gian bắt đầu
                  </label>

                  <input
                    id="start-time"
                    type="datetime-local"
                    value={f.start_time}
                    onChange={set('start_time')}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="base-price">
                    Giá vé cơ bản (VNĐ)
                  </label>

                  <input
                    id="base-price"
                    type="number"
                    min="1"
                    step="1"
                    value={f.base_price}
                    onChange={set('base_price')}
                    required
                  />
                </div>

              </div>

              <div className="schedule-note">
                <strong>❦ Quy định lịch chiếu</strong>

                <p>
                  Thời gian kết thúc được tính bằng
                  thời lượng phim cộng thêm 15 phút
                  chuẩn bị phòng chiếu.
                </p>

                <p>
                  Hệ thống Backend sẽ kiểm tra
                  xung đột lịch trước khi tạo suất.
                </p>
              </div>

              <div className="schedule-actions">

                <button
                  type="button"
                  className="secondary"
                  onClick={() => setF(initialForm)}
                >
                  Đặt lại
                </button>

                <button type="submit">
                  {busy
                    ? 'Đang xử lý...'
                    : '+ Tạo suất chiếu'}
                </button>

              </div>

            </fieldset>

          </form>

          {msg && (
            <div
              role="status"
              className={
                'notice schedule-message ' +
                (msg.ok ? 'ok' : 'error')
              }
            >
              {msg.ok ? '✓ ' : '× '}
              {msg.text}
            </div>
          )}

        </section>

        {/* Xem trước suất chiếu */}

        <aside className="schedule-preview">

          <div className="preview-inner">

            <div className="preview-crest" aria-hidden="true">
              ❦
            </div>

            <div className="preview-caption">
              PROGRAMME DU THÉÂTRE
            </div>

            <div className="preview-divider">
              ───── ◆ ─────
            </div>

            <h2>
              {selectedMovie?.title ||
                'Buổi chiếu mới'}
            </h2>

            <p>
              {selectedAuditorium
                ? `${selectedAuditorium.cinema} · ` +
                  selectedAuditorium.name
                : 'Chưa chọn phòng chiếu'}
            </p>

            <div className="preview-time">

              <span>BẮT ĐẦU</span>

              <strong>
                {f.start_time
                  ? dateTime(f.start_time)
                  : '—'}
              </strong>

              <span>KẾT THÚC DỰ KIẾN</span>

              <strong>
                {estimatedEnd
                  ? dateTime(estimatedEnd)
                  : '—'}
              </strong>

            </div>

            <div className="preview-divider">
              ───── ◆ ─────
            </div>

            <span className="preview-caption">
              GIÁ VÉ CƠ BẢN
            </span>

            <strong className="preview-price">
              {money(f.base_price)}
            </strong>

          </div>

        </aside>

      </div>

      {/* Danh sách suất chiếu */}

      <section className="ornate-card schedule-register">

        <div className="eyebrow">
          II · PERFORMANCE REGISTER
        </div>

        <div className="register-heading">

          <div>
            <h2>Danh sách suất chiếu</h2>

            <p className="muted">
              Theo dõi và quản lý lịch trình hiện tại.
            </p>
          </div>

          <button
            className="secondary"
            onClick={load}
            disabled={loading || busy}
          >
            Làm mới
          </button>

        </div>

        <div className="schedule-filters">

          <div className="field">
            <label htmlFor="schedule-search">
              Tìm kiếm
            </label>

            <input
              id="schedule-search"
              placeholder="Tên phim, mã suất, phòng..."
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
            />
          </div>

          <div className="field">
            <label htmlFor="cinema-filter">
              Rạp chiếu
            </label>

            <select
              id="cinema-filter"
              value={cinemaFilter}
              onChange={(e) =>
                setCinemaFilter(e.target.value)
              }
            >
              <option value="">Tất cả rạp</option>

              {cinemas.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="date-filter">
              Ngày chiếu
            </label>

            <input
              id="date-filter"
              type="date"
              value={dateFilter}
              onChange={(e) =>
                setDateFilter(e.target.value)
              }
            />
          </div>

          <button
            className="secondary"
            onClick={() => {
              setSearch('')
              setCinemaFilter('')
              setDateFilter('')
            }}
          >
            Xóa bộ lọc
          </button>

        </div>

        {loading ? (
          <p className="notice">
            Đang tải lịch chiếu...
          </p>
        ) : loadError ? (
          <p className="notice error" role="alert">
            {loadError}
          </p>
        ) : (
          <>
            <p className="muted">
              Hiển thị {filtered.length} / {list.length} suất chiếu
            </p>

            <div className="table-wrap">

              <table className="schedule-table">

                <thead>
                  <tr>
                    <th>Mã suất</th>
                    <th>Bộ phim</th>
                    <th>Rạp / Phòng</th>
                    <th>Bắt đầu</th>
                    <th>Kết thúc</th>
                    <th>Giá cơ bản</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>

                <tbody>

                  {filtered.map((s) => (
                    <tr key={s.id}>

                      <td>
                        <span className="schedule-id">
                          #{s.id}
                        </span>
                      </td>

                      <td>
                        <strong>{s.title}</strong>
                      </td>

                      <td>
                        <strong>{s.cinema}</strong>

                        <small className="schedule-room">
                          {s.auditorium}
                        </small>
                      </td>

                      <td>{dateTime(s.start_time)}</td>

                      <td>{dateTime(s.end_time)}</td>

                      <td className="price">
                        {money(s.base_price)}
                      </td>

                      <td>
                        <button
                          className="schedule-delete"
                          disabled={busy}
                          onClick={() => remove(s)}
                        >
                          Xóa
                        </button>
                      </td>

                    </tr>
                  ))}

                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={7}
                        className="schedule-empty">
                        Không tìm thấy suất chiếu phù hợp.
                      </td>
                    </tr>
                  )}

                </tbody>

              </table>

            </div>
          </>
        )}

      </section>

      <footer className="staff-footer">
        <div>❦ ───────── ◆ ───────── ❦</div>

        <p>CINEMA STAR · ADMINISTRATION</p>

        <span>The Art of Performance</span>
      </footer>

    </main>
  )
}