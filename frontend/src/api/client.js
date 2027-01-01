// MỌI cuộc gọi tới backend đi qua file này. Base URL là đường dẫn tương đối "/api/v1":
//   dev  -> Vite proxy -> http://localhost:8000
//   prod -> Nginx (VM1) -> Backend (VM2)
const BASE = '/api/v1'

export const AUTH_EXPIRED_EVENT = 'cinema:auth-expired'

export class ApiError extends Error {
  constructor(status, detail) {
    super(typeof detail === 'string' ? detail : detail?.message || 'Có lỗi xảy ra')
    this.status = status
    this.detail = detail
  }
}

export function getToken() { return localStorage.getItem('token') }

async function request(method, path, body) {
  const headers = { 'Content-Type': 'application/json' }
  const sentToken = getToken()
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`
  const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined })
  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    // AU-03: Chỉ xóa phiên nếu token hiện tại vẫn là token của request bị 401
    // (tránh response cũ làm mất phiên đăng nhập mới), đồng thời phát sự kiện cho AuthProvider.
    if (res.status === 401 && sentToken && getToken() === sentToken) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.dispatchEvent(
        new CustomEvent(AUTH_EXPIRED_EVENT, {
          detail: 'Phiên đăng nhập đã hết hạn hoặc không còn hợp lệ. Vui lòng đăng nhập lại.',
        })
      )
    }
    const d = data?.detail
    throw new ApiError(res.status, Array.isArray(d) ? d.map((x) => x.msg).join('; ') : d)
  }
  return data
}

const qs = (o = {}) => {
  const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null))
  return p.toString() ? `?${p}` : ''
}

export const api = {
  health: () => request('GET', '/health'),
  // auth
  login: (email, password) => request('POST', '/auth/login', { email, password }),
  register: (b) => request('POST', '/auth/register', b),
  // catalog
  movies: (params) => request('GET', `/movies${qs(params)}`),
  movie: (id) => request('GET', `/movies/${id}`),
  cinemas: () => request('GET', '/cinemas'),
  concessions: () => request('GET', '/concessions'),
  showtimes: (params) => request('GET', `/showtimes${qs(params)}`),
  showtime: (id) => request('GET', `/showtimes/${id}`),
  seats: (id) => request('GET', `/showtimes/${id}/seats`),
  // booking
  createBooking: (b) => request('POST', '/bookings', b),
  booking: (id) => request('GET', `/bookings/${id}`),
  setConcessions: (id, concessions) => request('PUT', `/bookings/${id}/concessions`, { concessions }),
  cancelBooking: (id) => request('POST', `/bookings/${id}/cancel`),
  confirmPayment: (booking_id, payment_method) => request('POST', '/payments/confirm', { booking_id, payment_method }),
  myTickets: () => request('GET', '/bookings/my-tickets'),
  // staff
  verifyQr: (qr_code) => request('POST', '/checkin/verify', { qr_code }),
  lookup: (params) => request('GET', `/checkin/lookup${qs(params)}`),
  // admin
  adminShowtimes: (params) => request('GET', `/admin/showtimes${qs(params)}`),
  adminAuditoriums: () => request('GET', '/admin/auditoriums'),
  adminCreateShowtime: (b) => request('POST', '/admin/showtimes', b),
  adminDeleteShowtime: (id) => request('DELETE', `/admin/showtimes/${id}`),
  revenue: (params) => request('GET', `/reports/revenue${qs(params)}`),
  checkinReport: (params) => request('GET', `/reports/checkin${qs(params)}`),
}
