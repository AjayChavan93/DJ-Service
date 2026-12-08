import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3 } from 'lucide-react'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'
import { useAuth } from '../contexts/AuthContext.jsx'
import { bookingApi } from '../services/bookings.js'

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const durationOptions = [30, 60, 90, 120, 180, 240, 360, 480, 720]

function todayInIndia() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

function monthBounds(month) {
  const [year, number] = month.split('-').map(Number)
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate()
  return { start: `${month}-01`, end: `${month}-${String(count).padStart(2, '0')}`, count, offset: new Date(Date.UTC(year, number - 1, 1)).getUTCDay() }
}

function minutes(time) {
  if (time === '24:00') return 1440
  const [hour, minute] = time.split(':').map(Number)
  return hour * 60 + minute
}

function isTimeUnavailable(day, time, duration) {
  if (!day || !time || !duration) return false
  const start = minutes(time)
  const end = start + Number(duration)
  return day.unavailableSlots.some((slot) => start < minutes(slot.endTime) && end > minutes(slot.startTime))
}

export default function BookingPage() {
  const today = todayInIndia()
  const { user } = useAuth()
  const [month, setMonth] = useState(today.slice(0, 7))
  const [selectedDate, setSelectedDate] = useState(today)
  const [days, setDays] = useState([])
  const [availabilityLoading, setAvailabilityLoading] = useState(true)
  const [availabilityError, setAvailabilityError] = useState('')
  const [form, setForm] = useState({ name: '', phone: '', email: '', eventType: '', eventTime: '18:00', durationMinutes: 120, eventLocation: '', additionalMessage: '', whatsappConsent: false })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(null)

  const bounds = useMemo(() => monthBounds(month), [month])
  const dayMap = useMemo(() => new Map(days.map((day) => [day.date, day])), [days])
  const selectedDay = dayMap.get(selectedDate)
  const timeUnavailable = isTimeUnavailable(selectedDay, form.eventTime, form.durationMinutes)

  useEffect(() => {
    let active = true
    setAvailabilityLoading(true)
    setAvailabilityError('')
    bookingApi.availability(bounds.start, bounds.end)
      .then((result) => { if (active) setDays(result.days) })
      .catch((requestError) => { if (active) setAvailabilityError(requestError.message) })
      .finally(() => { if (active) setAvailabilityLoading(false) })
    return () => { active = false }
  }, [bounds.start, bounds.end])

  useEffect(() => {
    if (!user) return
    setForm((current) => ({
      ...current,
      name: current.name || user.name,
      phone: current.phone || user.phone,
      email: current.email || user.email,
    }))
  }, [user])

  function update(event) {
    const { name, type, value, checked } = event.target
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : name === 'durationMinutes' ? Number(value) : value }))
  }

  function changeMonth(amount) {
    const [year, value] = month.split('-').map(Number)
    const next = new Date(Date.UTC(year, value - 1 + amount, 1))
    const nextMonth = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}`
    setMonth(nextMonth)
    setSelectedDate(nextMonth === today.slice(0, 7) ? today : `${nextMonth}-01`)
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    setSuccess(null)
    if (!selectedDay || selectedDay.availability === 'unavailable') {
      setError('Choose a date with available time slots.')
      return
    }
    if (timeUnavailable) {
      setError('That time overlaps a confirmed event or blocked time. Choose another time.')
      return
    }
    setSubmitting(true)
    try {
      const result = await bookingApi.create({ ...form, eventDate: selectedDate, durationMinutes: Number(form.durationMinutes) })
      setSuccess(result.booking)
      setForm((current) => ({ ...current, eventType: '', additionalMessage: '' }))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <Navbar />
      <main className="workflow-page">
        <div className="page-width workflow-shell">
          <div className="workflow-heading">
            <p className="eyebrow"><span /> EVENT REQUEST</p>
            <h1>Make a date<br />for <i>celebration.</i></h1>
            <p>Choose a date and share a few details. Requests remain pending until an administrator confirms them.</p>
          </div>

          {success && (
            <div className="booking-success-backdrop">
              <section className="booking-success-dialog" role="dialog" aria-modal="true" aria-labelledby="booking-success-title" aria-describedby="booking-success-description">
                <span className="booking-success-icon"><Check size={22} aria-hidden="true" /></span>
                <p className="eyebrow"><span /> REQUEST SENT</p>
                <h2 id="booking-success-title">Event request submitted successfully.</h2>
                <p id="booking-success-description">Thank you for your request. It is now pending review. Your event date will be reserved once the request is confirmed.</p>
                <button className="button-primary booking-success-action" type="button" autoFocus onClick={() => setSuccess(null)}>
                  Close <Check size={16} />
                </button>
              </section>
            </div>
          )}

          <div className="booking-layout">
            <section className="calendar-card" aria-labelledby="calendar-title">
              <div className="workspace-section-heading">
                <span className="workspace-icon"><CalendarDays size={18} /></span>
                <div><h2 id="calendar-title">Choose a date</h2><p>Availability updates from confirmed events and admin blocks.</p></div>
              </div>
              <div className="calendar-toolbar">
                <button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)} disabled={`${month}-01` <= `${today.slice(0, 7)}-01`}><ArrowLeft size={16} /></button>
                <strong>{new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(`${month}-01T12:00:00Z`))}</strong>
                <button type="button" aria-label="Next month" onClick={() => changeMonth(1)}><ArrowRight size={16} /></button>
              </div>
              <div className="calendar-grid calendar-weekdays">{weekdays.map((day) => <span key={day}>{day}</span>)}</div>
              <div className="calendar-grid calendar-days">
                {Array.from({ length: bounds.offset }, (_, index) => <span className="calendar-blank" key={`blank-${index}`} />)}
                {Array.from({ length: bounds.count }, (_, index) => {
                  const dayNumber = index + 1
                  const date = `${month}-${String(dayNumber).padStart(2, '0')}`
                  const details = dayMap.get(date)
                  const past = date < today
                  const unavailable = details?.availability === 'unavailable'
                  const className = `calendar-day ${details?.availability || 'loading'} ${selectedDate === date ? 'selected' : ''} ${past ? 'past' : ''}`
                  return <button key={date} className={className} type="button" onClick={() => { setSelectedDate(date); setError('') }} disabled={past || unavailable || availabilityLoading} aria-pressed={selectedDate === date} aria-label={`${date}, ${details?.availability || 'checking availability'}`}>
                    <span>{dayNumber}</span>
                    <i aria-hidden="true" />
                  </button>
                })}
              </div>
              <div className="availability-legend"><span><i className="legend-open" /> Available</span><span><i className="legend-limited" /> Some times busy</span><span><i className="legend-closed" /> Unavailable</span></div>
              {availabilityLoading && <p className="form-note">Loading date availability…</p>}
              {availabilityError && <p className="form-error" role="alert">{availabilityError}</p>}
              {selectedDay?.unavailableSlots.length > 0 && <div className="busy-times"><strong>Unavailable times on {selectedDate}</strong><span>{selectedDay.unavailableSlots.map((slot) => `${slot.startTime}–${slot.endTime}`).join(' · ')}</span></div>}
            </section>

            <section className="booking-form-card" aria-labelledby="booking-form-title">
              <div className="workspace-section-heading">
                <span className="workspace-icon"><Clock3 size={18} /></span>
                <div><h2 id="booking-form-title">Event details</h2><p>{user ? `Requesting as ${user.name}` : 'You can send a request without creating an account.'}</p></div>
              </div>
              <form className="workflow-form" onSubmit={submit}>
                <div className="form-row-two">
                  <label>Name<input name="name" autoComplete="name" value={form.name} onChange={update} maxLength={120} required /></label>
                  <label>Phone<input name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={update} maxLength={25} required /></label>
                </div>
                <label>Email<input name="email" type="email" autoComplete="email" value={form.email} onChange={update} maxLength={254} required /></label>
                <label>Event type<input name="eventType" value={form.eventType} onChange={update} maxLength={100} placeholder="Wedding procession, celebration…" required /></label>
                <div className="form-row-two">
                  <label>Event time<input name="eventTime" type="time" step="900" value={form.eventTime} onChange={update} required /></label>
                  <label>Duration<select name="durationMinutes" value={form.durationMinutes} onChange={update}>{durationOptions.map((duration) => <option key={duration} value={duration}>{duration < 60 ? `${duration} minutes` : `${duration / 60} ${duration === 60 ? 'hour' : 'hours'}`}</option>)}</select></label>
                </div>
                <label>Event location<input name="eventLocation" value={form.eventLocation} onChange={update} maxLength={300} required /></label>
                <label>Additional requirements <span className="optional-label">Optional</span><textarea name="additionalMessage" value={form.additionalMessage} onChange={update} maxLength={2000} rows={3} /></label>
                <div className="whatsapp-consent">
                  <label><input name="whatsappConsent" type="checkbox" checked={form.whatsappConsent} onChange={update} /><span>I agree to receive WhatsApp updates about this event request and its booking status. (Optional)</span></label>
                </div>
                {timeUnavailable && <p className="form-error" role="alert">This time overlaps an unavailable slot. Select a different time.</p>}
                {error && <p className="form-error" role="alert">{error}</p>}
                <button className="button-primary workflow-submit" type="submit" disabled={submitting || availabilityLoading || selectedDay?.availability === 'unavailable'}>{submitting ? 'Sending request…' : 'Send booking request'} <ArrowRight size={16} /></button>
                <p className="form-note">Your request starts as Pending. A date is only reserved after administrator confirmation. Times are shown in India time.</p>
              </form>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </>
  )
}
