import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, CalendarDays, RefreshCw } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { bookingApi } from '../services/bookings.js'

const statusFilters = [
  { key: 'all', label: 'All requests' },
  { key: 'pending', label: 'Pending' },
  { key: 'confirmed', label: 'Accepted' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'cancelled', label: 'Cancelled' },
]

const statusLabels = {
  pending: 'Pending',
  confirmed: 'Accepted',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
}

const statusMessages = {
  pending: 'Your request is waiting for the band to review it.',
  confirmed: 'Your event request has been accepted and confirmed.',
  rejected: 'This request was rejected. Contact the band if you need more information.',
  cancelled: 'This event request was cancelled.',
}

function formatDate(date) {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' }).format(new Date(`${date}T12:00:00+05:30`))
}

function formatUpdatedAt(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(value))
}

function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  return [hours ? `${hours}h` : '', remainingMinutes ? `${remainingMinutes}m` : ''].filter(Boolean).join(' ')
}

export default function AccountPage() {
  const { user, loading: sessionLoading } = useAuth()
  const [bookings, setBookings] = useState([])
  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const refreshBookings = useCallback(async () => {
    if (!user) return
    setRefreshing(true)
    setError('')
    try {
      const result = await bookingApi.mine()
      setBookings(result.bookings)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [user])

  useEffect(() => {
    if (!user) return undefined
    setLoading(true)
    void refreshBookings()
    return undefined
  }, [user, refreshBookings])

  const statusCounts = useMemo(() => Object.fromEntries([
    ['all', bookings.length],
    ...statusFilters.filter(({ key }) => key !== 'all').map(({ key }) => [key, bookings.filter((booking) => booking.status === key).length]),
  ]), [bookings])
  const visibleBookings = statusFilter === 'all' ? bookings : bookings.filter((booking) => booking.status === statusFilter)

  if (!sessionLoading && !user) return <Navigate to="/login" state={{ from: '/account' }} replace />
  if (!sessionLoading && user?.role === 'admin') return <Navigate to="/admin" replace />

  return (
    <>
      <Navbar />
      <main className="workflow-page">
        <div className="page-width workspace-shell">
          <header className="workspace-titlebar">
            <div><p className="eyebrow"><span /> CUSTOMER ACCOUNT</p><h1>Your event<br /><i>requests.</i></h1><p>Welcome, {user?.name || 'customer'}.</p></div>
            <Link className="button-primary workspace-cta" to="/book">Request an event date <ArrowRight size={16} /></Link>
          </header>
          <section className="workspace-section">
            <div className="workspace-section-heading customer-bookings-heading">
              <span className="workspace-icon"><CalendarDays size={18} /></span>
              <div><h2>Booking history</h2><p>Check whether each request is pending, accepted, rejected or cancelled.</p></div>
              <button className="admin-refresh" type="button" onClick={() => void refreshBookings()} disabled={loading || refreshing}>
                <RefreshCw size={14} className={refreshing ? 'refresh-spinning' : ''} /> {refreshing ? 'Refreshing…' : 'Refresh status'}
              </button>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            {!loading && bookings.length > 0 && <nav className="customer-booking-filters" aria-label="Filter booking history">
              {statusFilters.map(({ key, label }) => <button key={key} type="button" className={statusFilter === key ? 'active' : ''} aria-pressed={statusFilter === key} onClick={() => setStatusFilter(key)}>
                {label}<span>{statusCounts[key]}</span>
              </button>)}
            </nav>}
            {loading && <p className="form-note">Loading your bookings…</p>}
            {!loading && !error && bookings.length === 0 && <div className="workspace-empty"><p>No booking requests yet.</p><Link to="/book">Send your first request <ArrowRight size={14} /></Link></div>}
            {!loading && !error && bookings.length > 0 && visibleBookings.length === 0 && <div className="workspace-empty"><p>No {statusLabels[statusFilter]?.toLowerCase() || 'matching'} requests in your history.</p></div>}
            {!loading && !error && <div className="customer-booking-list">
              {visibleBookings.map((booking) => <article className="booking-summary-card" key={booking.id}>
                <div className="booking-summary-top">
                  <span>{formatDate(booking.eventDate)} · {booking.eventTime}</span>
                  <span className={`status-pill status-${booking.status}`}>{statusLabels[booking.status] || booking.status}</span>
                </div>
                <h3>{booking.eventType}</h3>
                <p>{formatDuration(booking.durationMinutes)} · {booking.eventLocation}</p>
                {booking.additionalMessage && <p className="booking-summary-message">Your requirements: {booking.additionalMessage}</p>}
                <div className={`customer-booking-status-note status-note-${booking.status}`}>
                  <span>{statusMessages[booking.status] || 'The status of your request has been updated.'}</span>
                  {booking.updatedAt && <small>Last updated {formatUpdatedAt(booking.updatedAt)}</small>}
                </div>
              </article>)}
            </div>}
          </section>
        </div>
      </main>
      <Footer />
    </>
  )
}
