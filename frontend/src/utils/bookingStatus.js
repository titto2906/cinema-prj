// Derive expiry for display while the backend remains authoritative.
export function bookingStatus(booking, now = Date.now()) {
  if (booking.status !== 'PENDING') return booking.status
  const deadline = Date.parse(booking.expires_at)
  return Number.isFinite(deadline) && deadline <= now ? 'EXPIRED' : 'PENDING'
}
