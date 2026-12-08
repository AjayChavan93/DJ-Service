import SlotReservation from '../models/SlotReservation.js'
import { dateRangeList, formatSlotTime, nextSlotTime, validateDateRange } from './bookingValidation.js'

export async function getAvailability(query) {
  const { startDate, endDate } = validateDateRange(query)
  const endExclusive = new Date(new Date(`${endDate}T00:00:00.000Z`).getTime() + 86_400_000)
  const startKey = `${startDate}T00:00`
  const endKey = `${endExclusive.toISOString().slice(0, 10)}T00:00`
  const reservations = await SlotReservation.find({ slotKey: { $gte: startKey, $lt: endKey } }).select('slotKey').lean()
  const byDate = new Map(dateRangeList(startDate, endDate).map((date) => [date, []]))

  for (const { slotKey } of reservations) {
    const date = slotKey.slice(0, 10)
    if (byDate.has(date)) byDate.get(date).push(slotKey)
  }

  const days = [...byDate].map(([date, slotKeys]) => {
    slotKeys.sort()
    const intervals = []
    let current = null
    for (const key of slotKeys) {
      const startTime = formatSlotTime(key)
      const endTime = nextSlotTime(key)
      if (current && current.endTime === startTime) {
        current.endTime = endTime
        current.durationMinutes += 15
      } else {
        current = { startTime, endTime, durationMinutes: 15 }
        intervals.push(current)
      }
    }
    const unavailableQuarterHours = slotKeys.length
    return {
      date,
      availability: unavailableQuarterHours >= 96 ? 'unavailable' : unavailableQuarterHours ? 'limited' : 'available',
      unavailableSlots: intervals,
    }
  })

  return { startDate, endDate, timeZone: 'Asia/Kolkata', slotSizeMinutes: 15, days }
}

export async function assertSlotsAvailable(slotKeys, session = null) {
  let query = SlotReservation.findOne({ slotKey: { $in: slotKeys } }).select('slotKey')
  if (session) query = query.session(session)
  const existing = await query.lean()
  if (existing) throw slotUnavailable()
}

export async function reserveBookingSlots(bookingId, slotKeys, session) {
  const records = slotKeys.map((slotKey) => ({ slotKey, kind: 'booking', booking: bookingId }))
  try {
    await SlotReservation.insertMany(records, { session, ordered: true })
  } catch (error) {
    if (isDuplicateKey(error)) throw slotUnavailable()
    throw error
  }
}

export async function reserveBlockSlots(blockId, slotKeys, session) {
  const records = slotKeys.map((slotKey) => ({ slotKey, kind: 'block', block: blockId }))
  try {
    await SlotReservation.insertMany(records, { session, ordered: true })
  } catch (error) {
    if (isDuplicateKey(error)) throw slotUnavailable()
    throw error
  }
}

export function slotUnavailable() {
  const error = new Error('That event time is already confirmed or blocked. Choose another time.')
  error.code = 'SLOT_UNAVAILABLE'
  return error
}

export function isDuplicateKey(error) {
  return error?.code === 11000 || error?.writeErrors?.some((item) => item.code === 11000)
}
