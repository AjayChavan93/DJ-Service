import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, CalendarDays, Clock3, ShieldCheck, X, LayoutDashboard, Images, Settings2, Star, Wrench } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { bookingApi } from '../services/bookings.js'
import AdminContentPanel from '../components/AdminContentPanel.jsx'
import { adminApi } from '../services/adminApi.js'
import { filterAdminBookings } from '../services/adminBookingSearch.js'

function todayIndia() {
  const values = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

function monthEnd(date) {
  const [year, month] = date.split('-').map(Number)
  return `${year}-${String(month).padStart(2, '0')}-${new Date(Date.UTC(year, month, 0)).getUTCDate()}`
}

function formatDate(date) {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }).format(new Date(`${date}T12:00:00+05:30`))
}

function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return `${hours ? `${hours}h` : ''}${remaining ? ` ${remaining}m` : ''}`.trim()
}

function AdminGuard({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <main className="workflow-page"><p className="page-width form-note">Checking administrator session…</p></main>
  if (!user) return <Navigate to="/login" state={{ from: '/admin' }} replace />
  if (user.role !== 'admin') return <Navigate to="/account" replace />
  return children
}

export default function AdminPage() {
  return <AdminGuard><AdminDashboard /></AdminGuard>
}

function AdminDashboard() {
  const today = todayIndia()
  const { user } = useAuth()
  const [filters, setFilters] = useState({ status: '', startDate: '', endDate: '' })
  const [bookings, setBookings] = useState([])
  const [blocks, setBlocks] = useState([])
  const [blockRange, setBlockRange] = useState({ startDate: today.slice(0, 7) + '-01', endDate: monthEnd(today) })
  const [blockForm, setBlockForm] = useState({ date: today, startTime: '', durationMinutes: 60, reason: '' })
  const [allDay, setAllDay] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState('')
  const [detail, setDetail] = useState(null)
  const [rescheduleId, setRescheduleId] = useState('')
  const [tab, setTab] = useState('overview')
  const [search, setSearch] = useState('')
  const [overview, setOverview] = useState(null)
  const [overviewLoading, setOverviewLoading] = useState(true)
  const [calendar, setCalendar] = useState(null)
  const [calendarMonth, setCalendarMonth] = useState(today.slice(0, 7))
  const [calendarLoading, setCalendarLoading] = useState(false)

  const loadBookings = useCallback(async (nextFilters = filters) => {
    if (Boolean(nextFilters.startDate) !== Boolean(nextFilters.endDate)) {
      setError('Select both filter dates, or clear both.')
      return
    }
    setError('')
    setLoading(true)
    try {
      const result = await bookingApi.adminList(nextFilters)
      setBookings(result.bookings)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }, [filters])

  const loadBlocks = useCallback(async () => {
    if (!blockRange.startDate || !blockRange.endDate) return
    try {
      const result = await bookingApi.listBlocks(blockRange.startDate, blockRange.endDate)
      setBlocks(result.blocks)
    } catch (requestError) {
      setError(requestError.message)
    }
  }, [blockRange])

  useEffect(() => { void loadBookings({ status: '', startDate: '', endDate: '' }) }, [])
  useEffect(() => { void loadBlocks() }, [loadBlocks])
  useEffect(() => { void loadOverview() }, [])
  useEffect(() => { void loadCalendar() }, [calendarMonth])

  async function loadOverview() {
    setOverviewLoading(true)
    try { setOverview(await adminApi.overview()) } catch (requestError) { setError(requestError.message) } finally { setOverviewLoading(false) }
  }

  async function loadCalendar() {
    const [year, month] = calendarMonth.split('-').map(Number)
    const startDate = `${calendarMonth}-01`
    const endDate = `${calendarMonth}-${String(new Date(year, month, 0).getDate()).padStart(2, '0')}`
    setCalendarLoading(true)
    try { setCalendar(await adminApi.calendar(startDate, endDate)) } catch (requestError) { setError(requestError.message) } finally { setCalendarLoading(false) }
  }

  const visibleBookings = filterAdminBookings(bookings, search)
  const [calendarYear, calendarMonthNumber] = calendarMonth.split('-').map(Number)
  const calendarOffset = new Date(`${calendarMonth}-01T00:00:00.000Z`).getUTCDay()
  const calendarCount = new Date(calendarYear, calendarMonthNumber, 0).getDate()
  const calendarLookup = new Map((calendar?.days || []).map((day) => [day.date, day]))
  const calendarCells = Array.from({ length: calendarOffset + calendarCount }, (_, index) => index < calendarOffset ? null : index - calendarOffset + 1)

  async function changeBooking(booking, action) {
    setBusyId(booking.id)
    setError('')
    setNotice('')
    try {
      const result = await bookingApi[action](booking.id)
      setNotice(`Booking ${result.booking.status}.`)
      await loadBookings()
      if (detail?.id === booking.id) setDetail(result.booking)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyId('')
    }
  }

  async function showDetails(id) {
    setError('')
    try {
      const result = await bookingApi.adminDetail(id)
      setDetail(result.booking)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function submitBlock(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      await bookingApi.createBlock({
        date: blockForm.date,
        startTime: allDay ? '' : blockForm.startTime,
        durationMinutes: allDay ? 1440 : Number(blockForm.durationMinutes),
        reason: blockForm.reason,
      })
      setNotice('Availability block created.')
      await loadBlocks()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function removeBlock(block) {
    setBusyId(block.id)
    setError('')
    try {
      await bookingApi.removeBlock(block.id)
      setNotice('Availability block removed.')
      await loadBlocks()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusyId('')
    }
  }

  return (
    <>
      <Navbar />
      <main className="workflow-page admin-page">
        <div className="page-width workspace-shell">
          <header className="workspace-titlebar">
            <div><p className="eyebrow"><span /> ADMINISTRATION</p><h1>Control<br /><i>desk.</i></h1><p>Signed in as {user.name}. Manage bookings, availability and website content.</p></div>
            <span className="admin-shield"><ShieldCheck size={20} /> ADMIN ACCESS</span>
          </header>
          {error && <p className="form-error workspace-alert" role="alert">{error}</p>}
          {notice && <p className="form-success workspace-alert" role="status">{notice}</p>}

          <nav className="admin-tabs" aria-label="Admin dashboard sections">
            {[['overview','Overview',LayoutDashboard],['bookings','Bookings',CalendarDays],['availability','Availability',Clock3],['services','Services',Wrench],['gallery','Gallery',Images],['content','Website content',Settings2],['testimonials','Testimonials',Star]].map(([key,label,Icon]) => <button key={key} className={tab === key ? 'active' : ''} type="button" onClick={() => setTab(key)}><Icon size={15} />{label}</button>)}
          </nav>

          {tab === 'overview' && <section className="workspace-section admin-overview">
            <div className="workspace-section-heading"><span className="workspace-icon"><LayoutDashboard size={18} /></span><div><h2>Dashboard overview</h2><p>Current booking totals and the next confirmed events.</p></div><button type="button" className="admin-refresh" onClick={() => { void loadOverview(); void loadBookings({ status: '', startDate: '', endDate: '' }) }}>Refresh</button></div>
            {overviewLoading ? <p className="form-note">Loading dashboard overview…</p> : overview && <>
              <div className="admin-stat-grid">{[['Total bookings',overview.totalBookings],['Pending',overview.pendingBookings],['Confirmed',overview.confirmedBookings],['Rejected / cancelled',overview.rejectedCancelledBookings],['Upcoming events',overview.upcomingEventCount]].map(([label,value]) => <article key={label}><span>{label}</span><strong>{value}</strong></article>)}</div>
              <div className="admin-upcoming"><h3>Upcoming confirmed events</h3>{overview.upcomingEvents.length ? overview.upcomingEvents.map((event,index) => <article key={`${event.eventDate}-${index}`}><time>{formatDate(event.eventDate)} · {event.eventTime}</time><strong>{event.eventType}</strong><span>{event.customerName} · {event.eventLocation}</span></article>) : <p className="form-note">No upcoming confirmed events.</p>}</div>
            </>}
          </section>}

          {tab === 'bookings' && <section className="workspace-section">
            <div className="workspace-section-heading"><span className="workspace-icon"><CalendarDays size={18} /></span><div><h2>Booking requests</h2><p>Pending requests do not reserve a date. Confirming one locks its time slots.</p></div></div>
            <form className="admin-filter-form" onSubmit={(event) => { event.preventDefault(); void loadBookings(filters) }}>
              <label className="admin-search">Search<input type="search" placeholder="Customer, event, phone…" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
              <label>Status<select value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}><option value="">All statuses</option><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="rejected">Rejected</option><option value="cancelled">Cancelled</option></select></label>
              <label>From date<input type="date" value={filters.startDate} onChange={(event) => setFilters((current) => ({ ...current, startDate: event.target.value }))} /></label>
              <label>To date<input type="date" value={filters.endDate} onChange={(event) => setFilters((current) => ({ ...current, endDate: event.target.value }))} /></label>
              <button className="button-primary admin-filter-button" type="submit">Filter <ArrowRight size={15} /></button>
            </form>
            {loading && <p className="form-note">Loading booking requests…</p>}
            {!loading && visibleBookings.length === 0 && <div className="workspace-empty"><p>No booking requests match these filters.</p><Link to="/book">Open the customer booking form <ArrowRight size={14} /></Link></div>}
            <div className="admin-booking-list">
              {visibleBookings.map((booking) => <article className="admin-booking-card" key={booking.id}>
                <div className="booking-summary-top"><span>{formatDate(booking.eventDate)} · {booking.eventTime} · {formatDuration(booking.durationMinutes)}</span><span className={`status-pill status-${booking.status}`}>{booking.status}</span></div>
                <h3>{booking.eventType}</h3>
                <p className="admin-booking-contact">{booking.customerName} · {booking.phone} · {booking.email}</p>
                <p>{booking.eventLocation}</p>
                {booking.additionalMessage && <p className="booking-summary-message">{booking.additionalMessage}</p>}
                <div className="admin-actions">
                  <button type="button" onClick={() => void showDetails(booking.id)}>View details</button>
                  {booking.status === 'pending' && <><button type="button" disabled={busyId === booking.id} onClick={() => void changeBooking(booking, 'confirm')}>Confirm</button><button type="button" disabled={busyId === booking.id} onClick={() => void changeBooking(booking, 'reject')}>Reject</button></>}
                  {['pending', 'confirmed'].includes(booking.status) && <button type="button" disabled={busyId === booking.id} onClick={() => setRescheduleId(rescheduleId === booking.id ? '' : booking.id)}>Reschedule</button>}
                  {booking.status !== 'cancelled' && <button className="action-danger" type="button" disabled={busyId === booking.id} onClick={() => void changeBooking(booking, 'cancel')}>Cancel</button>}
                </div>
                {rescheduleId === booking.id && <RescheduleForm booking={booking} today={today} onCancel={() => setRescheduleId('')} onSave={async (details) => {
                  setBusyId(booking.id)
                  setError('')
                  try {
                    const result = await bookingApi.reschedule(booking.id, details)
                    setNotice('Booking rescheduled. Its status remains ' + result.booking.status + '.')
                    setRescheduleId('')
                    await loadBookings()
                  } catch (requestError) { setError(requestError.message) } finally { setBusyId('') }
                }} />}
              </article>)}
            </div>
          </section>}

          {tab === 'availability' && <>
          <section className="workspace-section admin-calendar-section">
            <div className="workspace-section-heading"><span className="workspace-icon"><CalendarDays size={18} /></span><div><h2>Confirmed events calendar</h2><p>Confirmed bookings and blocked slots by local date. Customer details stay inside the admin dashboard.</p></div></div>
            <label className="calendar-month-picker">Calendar month<input type="month" value={calendarMonth} onChange={(event) => { if (event.target.value) setCalendarMonth(event.target.value) }} /></label>
            {calendarLoading ? <p className="form-note">Loading calendar…</p> : <div className="admin-calendar-grid"><div className="admin-calendar-weekdays">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((day) => <span key={day}>{day}</span>)}</div><div className="admin-calendar-days">{calendarCells.map((date, index) => {
              if (!date) return <div className="admin-calendar-blank" key={`blank-${index}`} />
              const dateKey = `${calendarMonth}-${String(date).padStart(2, '0')}`
              const day = calendarLookup.get(dateKey)
              return <article key={dateKey}><strong>{date}</strong>{day?.confirmedBookings.map((event,eventIndex) => <p key={`event-${eventIndex}`} className="admin-calendar-event"><b>{event.eventTime}</b> · {event.eventType}<small>{event.customerName} · {event.eventLocation}</small></p>)}{day?.blocks.map((block) => <p key={block.id} className="admin-calendar-block">Blocked · {block.durationMinutes === 1440 ? 'All day' : `${block.startTime} · ${formatDuration(block.durationMinutes)}`}{block.reason && <small>{block.reason}</small>}</p>)}</article>
            })}</div></div>}
          </section>
          <section className="workspace-section availability-admin-section">
            <div className="workspace-section-heading"><span className="workspace-icon"><Clock3 size={18} /></span><div><h2>Availability blocks</h2><p>Block an entire date or a specific time window. Blocks never override confirmed bookings.</p></div></div>
            <form className="block-form" onSubmit={submitBlock}>
              <label>Date<input type="date" min={today} value={blockForm.date} onChange={(event) => setBlockForm((current) => ({ ...current, date: event.target.value }))} required /></label>
              <label className="all-day-toggle"><input type="checkbox" checked={allDay} onChange={(event) => setAllDay(event.target.checked)} /> Block the full day</label>
              {!allDay && <><label>Start time<input type="time" step="900" value={blockForm.startTime} onChange={(event) => setBlockForm((current) => ({ ...current, startTime: event.target.value }))} required /></label><label>Duration<select value={blockForm.durationMinutes} onChange={(event) => setBlockForm((current) => ({ ...current, durationMinutes: Number(event.target.value) }))}>{[15, 30, 60, 120, 240, 480, 720, 1440].map((duration) => <option key={duration} value={duration}>{formatDuration(duration)}</option>)}</select></label></>}
              <label className="block-reason">Reason <span className="optional-label">Optional</span><input maxLength={160} value={blockForm.reason} onChange={(event) => setBlockForm((current) => ({ ...current, reason: event.target.value }))} /></label>
              <button className="button-primary admin-filter-button" type="submit">Create block <ArrowRight size={15} /></button>
            </form>
            <div className="block-range-form">
              <label>Show blocks from<input type="date" value={blockRange.startDate} onChange={(event) => setBlockRange((current) => ({ ...current, startDate: event.target.value }))} /></label>
              <label>Through<input type="date" value={blockRange.endDate} onChange={(event) => setBlockRange((current) => ({ ...current, endDate: event.target.value }))} /></label>
              <button type="button" onClick={() => void loadBlocks()}>Refresh blocks</button>
            </div>
            {blocks.length === 0 ? <p className="form-note">No admin blocks in this date range.</p> : <div className="availability-block-list">{blocks.map((block) => <article key={block.id}>
              <span><strong>{formatDate(block.date)}</strong> · {block.durationMinutes === 1440 ? 'All day' : `${block.startTime} · ${formatDuration(block.durationMinutes)}`}{block.reason ? ` · ${block.reason}` : ''}</span>
              <button type="button" disabled={busyId === block.id} onClick={() => void removeBlock(block)}>Unblock <X size={14} /></button>
            </article>)}</div>}
          </section>
          </>}
          {['services','gallery','content','testimonials'].includes(tab) && <AdminContentPanel key={tab} type={tab} onMessage={setNotice} />}
          {detail && <div className="detail-backdrop" role="presentation" onClick={() => setDetail(null)}><section className="detail-dialog" role="dialog" aria-modal="true" aria-labelledby="detail-title" onClick={(event) => event.stopPropagation()}>
            <button className="detail-close" type="button" onClick={() => setDetail(null)} aria-label="Close booking details"><X size={18} /></button>
            <p className="eyebrow"><span /> BOOKING DETAILS</p><h2 id="detail-title">{detail.eventType}</h2>
            <dl><dt>Status</dt><dd><span className={`status-pill status-${detail.status}`}>{detail.status}</span></dd><dt>Date & time</dt><dd>{formatDate(detail.eventDate)} · {detail.eventTime} · {formatDuration(detail.durationMinutes)}</dd><dt>Customer</dt><dd>{detail.customerName}</dd><dt>Phone</dt><dd>{detail.phone}</dd><dt>Email</dt><dd>{detail.email}</dd><dt>Location</dt><dd>{detail.eventLocation}</dd><dt>Additional requirements</dt><dd>{detail.additionalMessage || 'None provided.'}</dd></dl>
          </section></div>}
        </div>
      </main>
      <Footer />
    </>
  )
}

function RescheduleForm({ booking, today, onCancel, onSave }) {
  const [date, setDate] = useState(booking.eventDate)
  const [time, setTime] = useState(booking.eventTime)
  const [durationMinutes, setDurationMinutes] = useState(booking.durationMinutes)
  const [eventLocation, setEventLocation] = useState(booking.eventLocation)
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    await onSave({ eventDate: date, eventTime: time, durationMinutes: Number(durationMinutes), eventLocation })
    setSaving(false)
  }

  return <form className="reschedule-form" onSubmit={submit}>
    <label>New date<input type="date" min={today} value={date} onChange={(event) => setDate(event.target.value)} required /></label>
    <label>New time<input type="time" step="900" value={time} onChange={(event) => setTime(event.target.value)} required /></label>
    <label>Duration (minutes)<input type="number" min={30} max={720} step={15} value={durationMinutes} onChange={(event) => setDurationMinutes(event.target.value)} required /></label>
    <label>Location<input value={eventLocation} maxLength={300} onChange={(event) => setEventLocation(event.target.value)} required /></label>
    <button className="button-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save reschedule'}</button><button type="button" onClick={onCancel}>Close</button>
  </form>
}
