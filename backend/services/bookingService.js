import mongoose from 'mongoose'
import AvailabilityBlock from '../models/AvailabilityBlock.js'
import Booking from '../models/Booking.js'
import SlotReservation from '../models/SlotReservation.js'
import { assertSlotsAvailable, reserveBlockSlots, reserveBookingSlots } from './availabilityService.js'
import {
  createSlotKeys,
  dateValue,
  validateAdminBookingFilters,
  validateAvailabilityBlock,
  validateDateRange,
  validateNewBooking,
  validateReschedule,
} from './bookingValidation.js'

export async function createBooking(body, customerId = null) {
  const input = validateNewBooking(body)
  const slotKeys = createSlotKeys(input.eventDateString, input.eventTime, input.durationMinutes)
  await assertSlotsAvailable(slotKeys)

  const booking = await Booking.create({
    customer: customerId,
    customerName: input.customerName,
    phone: input.phone,
    email: input.email,
    eventType: input.eventType,
    eventDate: input.eventDate,
    eventTime: input.eventTime,
    durationMinutes: input.durationMinutes,
    eventLocation: input.eventLocation,
    additionalMessage: input.additionalMessage,
    whatsappConsent: input.whatsappConsent,
    whatsappConsentAt: input.whatsappConsent ? new Date() : null,
    status: 'pending',
  })
  return publicBooking(booking.toObject())
}

export async function listCustomerBookings(customerId) {
  const bookings = await Booking.find({ customer: customerId }).sort({ createdAt: -1 }).lean()
  return bookings.map(publicBooking)
}

export async function listAdminBookings(filters) {
  const safeFilters = validateAdminBookingFilters(filters)
  const bookings = await Booking.find(safeFilters).sort({ eventDate: 1, eventTime: 1, createdAt: -1 }).lean()
  return bookings.map(publicBooking)
}

export async function getAdminBooking(id) {
  assertId(id)
  const booking = await Booking.findById(id).lean()
  if (!booking) throw notFound('Booking not found.')
  return publicBooking(booking)
}

export async function confirmBooking(id) {
  assertId(id)
  return inTransaction(async (session) => {
    const booking = await Booking.findById(id).session(session)
    if (!booking) throw notFound('Booking not found.')
    if (booking.status !== 'pending') throw invalidTransition('Only pending bookings can be confirmed.')
    const slotKeys = createSlotKeys(booking.eventDate.toISOString().slice(0, 10), booking.eventTime, booking.durationMinutes)
    await assertSlotsAvailable(slotKeys, session)
    await reserveBookingSlots(booking._id, slotKeys, session)
    booking.status = 'confirmed'
    await booking.save({ session })
    return publicBooking(booking.toObject(), true)
  })
}

export async function rejectBooking(id) {
  assertId(id)
  return inTransaction(async (session) => {
    const booking = await Booking.findById(id).session(session)
    if (!booking) throw notFound('Booking not found.')
    if (booking.status !== 'pending') throw invalidTransition('Only pending bookings can be rejected.')
    booking.status = 'rejected'
    await booking.save({ session })
    return publicBooking(booking.toObject(), true)
  })
}

export async function cancelBooking(id) {
  assertId(id)
  return inTransaction(async (session) => {
    const booking = await Booking.findById(id).session(session)
    if (!booking) throw notFound('Booking not found.')
    if (booking.status === 'cancelled') throw invalidTransition('This booking is already cancelled.')
    if (booking.status === 'confirmed') await SlotReservation.deleteMany({ booking: booking._id }, { session })
    booking.status = 'cancelled'
    await booking.save({ session })
    return publicBooking(booking.toObject(), true)
  })
}

export async function rescheduleBooking(id, body) {
  assertId(id)
  return inTransaction(async (session) => {
    const booking = await Booking.findById(id).session(session)
    if (!booking) throw notFound('Booking not found.')
    if (!['pending', 'confirmed'].includes(booking.status)) throw invalidTransition('Only pending or confirmed bookings can be rescheduled.')
    const schedule = validateReschedule(body, booking)
    const slotKeys = createSlotKeys(schedule.eventDateString, schedule.eventTime, schedule.durationMinutes)

    if (booking.status === 'confirmed') {
      await SlotReservation.deleteMany({ booking: booking._id }, { session })
      await assertSlotsAvailable(slotKeys, session)
      await reserveBookingSlots(booking._id, slotKeys, session)
    }

    booking.eventDate = schedule.eventDate
    booking.eventTime = schedule.eventTime
    booking.durationMinutes = schedule.durationMinutes
    booking.eventLocation = schedule.eventLocation
    await booking.save({ session })
    return publicBooking(booking.toObject(), true)
  })
}

export async function createAvailabilityBlock(body, adminId) {
  const input = validateAvailabilityBlock(body)
  const date = input.date.toISOString().slice(0, 10)
  const slotKeys = createSlotKeys(date, input.startTime, input.durationMinutes)

  return inTransaction(async (session) => {
    await assertSlotsAvailable(slotKeys, session)
    const [block] = await AvailabilityBlock.create([{ ...input, createdBy: adminId }], { session })
    await reserveBlockSlots(block._id, slotKeys, session)
    return publicBlock(block.toObject())
  })
}

export async function listAvailabilityBlocks(query) {
  const { startDate, endDate } = validateDateRange(query)
  const blocks = await AvailabilityBlock.find({ date: { $gte: dateValue(startDate), $lte: dateValue(endDate) } })
    .sort({ date: 1, startTime: 1 }).lean()
  return blocks.map(publicBlock)
}

export async function deleteAvailabilityBlock(id) {
  assertId(id)
  return inTransaction(async (session) => {
    const block = await AvailabilityBlock.findById(id).session(session)
    if (!block) throw notFound('Availability block not found.')
    await SlotReservation.deleteMany({ block: block._id }, { session })
    await AvailabilityBlock.deleteOne({ _id: block._id }, { session })
    return { id: block.id, removed: true }
  })
}

function publicBooking(booking, includeWhatsAppConsent = false) {
  const result = {
    id: String(booking._id),
    customer: booking.customer ? String(booking.customer) : null,
    customerName: booking.customerName,
    phone: booking.phone,
    email: booking.email,
    eventType: booking.eventType,
    eventDate: booking.eventDate.toISOString().slice(0, 10),
    eventTime: booking.eventTime,
    durationMinutes: booking.durationMinutes,
    eventLocation: booking.eventLocation,
    additionalMessage: booking.additionalMessage,
    status: booking.status,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
  }
  if (includeWhatsAppConsent) {
    result.whatsappConsent = booking.whatsappConsent === true
    result.whatsappConsentAt = booking.whatsappConsentAt || null
  }
  return result
}

function publicBlock(block) {
  return {
    id: String(block._id),
    date: block.date.toISOString().slice(0, 10),
    startTime: block.startTime,
    durationMinutes: block.durationMinutes,
    reason: block.reason,
    createdAt: block.createdAt,
  }
}

async function inTransaction(callback) {
  const session = await mongoose.startSession()
  try {
    let result
    await session.withTransaction(async () => { result = await callback(session) })
    return result
  } finally {
    await session.endSession()
  }
}

function assertId(id) {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error('Booking or block ID is invalid.')
    error.code = 'INVALID_ID'
    throw error
  }
}

function notFound(message) {
  const error = new Error(message)
  error.code = 'NOT_FOUND_RESOURCE'
  throw error
}

function invalidTransition(message) {
  const error = new Error(message)
  error.code = 'INVALID_STATE'
  return error
}


