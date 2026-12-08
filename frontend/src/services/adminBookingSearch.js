export function filterAdminBookings(bookings, query = '') {
  const normalized = query.trim().toLowerCase()
  if (!normalized) return bookings
  return bookings.filter((booking) => `${booking.customerName} ${booking.phone} ${booking.email} ${booking.eventType} ${booking.eventLocation}`.toLowerCase().includes(normalized))
}
