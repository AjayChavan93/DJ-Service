const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_PATTERN = /^[+()\d\s.-]{7,25}$/
const BOOKING_FIELDS = new Set(['customerName', 'name', 'phone', 'email', 'eventType', 'eventDate', 'eventTime', 'durationMinutes', 'eventLocation', 'additionalMessage', 'whatsappConsent'])
const RESCHEDULE_FIELDS = new Set(['eventDate', 'eventTime', 'durationMinutes', 'eventLocation'])
const BLOCK_FIELDS = new Set(['date', 'startTime', 'durationMinutes', 'reason'])
const BOOKING_STATUSES = new Set(['pending', 'confirmed', 'rejected', 'cancelled'])

export function validateNewBooking(body) {
  assertPlainObject(body)
  assertAllowedFields(body, BOOKING_FIELDS)

  const customerName = trimmed(body.customerName ?? body.name)
  const phone = trimmed(body.phone)
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const eventType = trimmed(body.eventType)
  const eventLocation = trimmed(body.eventLocation)
  const additionalMessage = typeof body.additionalMessage === 'string' ? body.additionalMessage.trim() : ''
  const whatsappConsent = body.whatsappConsent ?? false

  if (!customerName || customerName.length > 120) throw inputError('Enter a name up to 120 characters.')
  if (!PHONE_PATTERN.test(phone)) throw inputError('Enter a valid phone number.')
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) throw inputError('Enter a valid email address.')
  if (!eventType || eventType.length > 100) throw inputError('Enter an event type up to 100 characters.')
  if (!eventLocation || eventLocation.length > 300) throw inputError('Enter an event location up to 300 characters.')
  if (additionalMessage.length > 2000) throw inputError('Additional requirements must be 2,000 characters or fewer.')
  if (typeof whatsappConsent !== 'boolean') throw inputError('WhatsApp consent must be true or false.')

  const schedule = validateSchedule(body.eventDate, body.eventTime, body.durationMinutes)
  return { customerName, phone, email, eventType, eventLocation, additionalMessage, whatsappConsent, ...schedule }
}

export function validateReschedule(body, currentBooking) {
  assertPlainObject(body)
  assertAllowedFields(body, RESCHEDULE_FIELDS)
  if (Object.keys(body).length === 0) throw inputError('Provide at least one scheduling change.')

  const currentDate = currentBooking.eventDate.toISOString().slice(0, 10)
  const date = body.eventDate ?? currentDate
  const time = body.eventTime ?? currentBooking.eventTime
  const duration = body.durationMinutes ?? currentBooking.durationMinutes
  const eventLocation = body.eventLocation === undefined ? currentBooking.eventLocation : trimmed(body.eventLocation)
  if (!eventLocation || eventLocation.length > 300) throw inputError('Enter an event location up to 300 characters.')

  return { ...validateSchedule(date, time, duration), eventLocation }
}

export function validateAvailabilityBlock(body) {
  assertPlainObject(body)
  assertAllowedFields(body, BLOCK_FIELDS)

  const date = validateDate(body.date)
  const isAllDay = body.startTime === undefined || body.startTime === ''
  const startTime = isAllDay ? '00:00' : body.startTime
  if (typeof startTime !== 'string' || !TIME_PATTERN.test(startTime) || minuteOfDay(startTime) % 15 !== 0) {
    throw inputError('Choose a start time on a 15-minute boundary.')
  }
  const durationMinutes = isAllDay ? 1440 : Number(body.durationMinutes ?? 60)
  if (!Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 1440 || durationMinutes % 15 !== 0) {
    throw inputError('Block duration must be 15-minute increments, up to 24 hours.')
  }
  const reason = typeof body.reason === 'string' ? body.reason.trim() : ''
  if (reason.length > 160) throw inputError('Reason must be 160 characters or fewer.')
  assertFuture(date, startTime)

  return { date: dateValue(date), startTime, durationMinutes, reason }
}

export function validateDateRange(query) {
  const startDate = validateDate(query.startDate)
  const endDate = validateDate(query.endDate)
  const days = (dateValue(endDate).getTime() - dateValue(startDate).getTime()) / 86_400_000
  if (days < 0 || days > 62) throw inputError('Date range must be forward and no longer than 63 days.')
  return { startDate, endDate }
}

export function validateAdminBookingFilters(query) {
  const result = {}
  if (query.status !== undefined) {
    if (!BOOKING_STATUSES.has(query.status)) throw inputError('Choose a valid booking status.')
    result.status = query.status
  }
  if (query.startDate !== undefined || query.endDate !== undefined) {
    if (query.startDate === undefined || query.endDate === undefined) throw inputError('Provide both startDate and endDate.')
    const { startDate, endDate } = validateDateRange(query)
    result.eventDate = { $gte: dateValue(startDate), $lte: dateValue(endDate) }
  }
  return result
}

export function validateDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) throw inputError('Use a date in YYYY-MM-DD format.')
  const date = dateValue(value)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw inputError('Enter a real calendar date.')
  return value
}

export function dateValue(date) {
  return new Date(`${date}T00:00:00.000Z`)
}

export function createSlotKeys(date, time, durationMinutes) {
  const [year, month, day] = date.split('-').map(Number)
  const [hours, minutes] = time.split(':').map(Number)
  const start = Date.UTC(year, month - 1, day, hours, minutes)
  const count = durationMinutes / 15
  return Array.from({ length: count }, (_, index) => {
    const at = new Date(start + index * 15 * 60_000)
    return `${at.toISOString().slice(0, 10)}T${at.toISOString().slice(11, 16)}`
  })
}

export function dateRangeList(startDate, endDate) {
  const days = []
  for (let at = dateValue(startDate); at <= dateValue(endDate); at = new Date(at.getTime() + 86_400_000)) {
    days.push(at.toISOString().slice(0, 10))
  }
  return days
}

export function formatSlotTime(slotKey) {
  return slotKey.slice(11, 16)
}

export function nextSlotTime(slotKey) {
  const next = new Date(Date.parse(`${slotKey}:00Z`) + 15 * 60_000)
  return next.toISOString().slice(0, 10) !== slotKey.slice(0, 10) ? '24:00' : next.toISOString().slice(11, 16)
}

function validateSchedule(dateValueInput, timeValue, durationInput) {
  const eventDate = validateDate(dateValueInput)
  if (typeof timeValue !== 'string' || !TIME_PATTERN.test(timeValue) || minuteOfDay(timeValue) % 15 !== 0) {
    throw inputError('Choose an event time on a 15-minute boundary.')
  }
  const durationMinutes = Number(durationInput)
  if (!Number.isInteger(durationMinutes) || durationMinutes < 30 || durationMinutes > 720 || durationMinutes % 15 !== 0) {
    throw inputError('Event duration must be 30 minutes to 12 hours in 15-minute increments.')
  }
  assertFuture(eventDate, timeValue)
  return { eventDate: dateValue(eventDate), eventDateString: eventDate, eventTime: timeValue, durationMinutes }
}

function assertFuture(date, time) {
  const localStart = new Date(`${date}T${time}:00+05:30`)
  if (localStart.getTime() <= Date.now()) throw inputError('Choose a future event date and time (India time).')
}

function minuteOfDay(time) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

function trimmed(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function assertPlainObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw inputError('Provide a valid JSON object.')
}

function assertAllowedFields(value, allowed) {
  if (Object.keys(value).some((key) => !allowed.has(key))) throw inputError('Request contains unsupported fields.')
}

function inputError(message) {
  const error = new Error(message)
  error.code = 'INVALID_INPUT'
  return error
}
