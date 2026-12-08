import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import AvailabilityBlock from '../models/AvailabilityBlock.js'
import Booking from '../models/Booking.js'
import Customer from '../models/Customer.js'
import SlotReservation from '../models/SlotReservation.js'
import { connectDatabase } from '../config/db.js'
import { JWT_AUDIENCE, JWT_ISSUER } from '../config/jwt.js'

const API = 'http://localhost:5000'
const ORIGIN = process.env.CLIENT_URL || 'http://localhost:5173'
const tag = randomUUID()
const testEmail = `phase5-${tag}@example.test`
const testPassword = 'Temporary-Phase5-Passphrase-2032!'
const eventType = `Phase 5 integration ${tag}`
const bookingIds = []
const blockIds = []
const customerIds = []
const passed = []

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

async function request(path, { method = 'GET', body, cookie } = {}) {
  const headers = { Origin: ORIGIN }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (cookie) headers.Cookie = cookie
  const response = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return { response, data: await response.json().catch(() => ({})) }
}

function expectStatus(label, result, expected) {
  assert(result.response.status === expected, `${label}: expected HTTP ${expected}, got ${result.response.status} (${result.data.error?.code || 'no error code'}).`)
  passed.push(`${label}:${expected}`)
}

function guestBody(date, time, suffix, overrides = {}) {
  return {
    name: `Test Guest ${suffix}`,
    phone: '+919876543210',
    email: `guest-${suffix}-${tag}@example.test`,
    eventType,
    eventDate: date,
    eventTime: time,
    durationMinutes: 60,
    eventLocation: 'Temporary integration venue',
    additionalMessage: 'Temporary integration test only',
    ...overrides,
  }
}

async function createGuest(date, time, suffix, overrides = {}) {
  const result = await request('/api/bookings', {
    method: 'POST',
    body: guestBody(date, time, suffix, overrides),
  })
  if (result.response.status === 201) bookingIds.push(result.data.data.booking.id)
  return result
}

async function expectAvailability(date, state) {
  const result = await request(`/api/availability?startDate=${date}&endDate=${date}`)
  expectStatus(`availability-${date}`, result, 200)
  assert(result.data.data.days[0].availability === state, `Expected ${date} to be ${state}, got ${result.data.data.days[0].availability}.`)
}

async function adminSessionCookie() {
  const admin = await Customer.findOne({ role: 'admin' }).select('+tokenVersion')
  assert(admin, 'Provision one administrator before running this integration test.')
  const token = jwt.sign(
    { ver: admin.tokenVersion ?? 0 },
    process.env.JWT_ACCESS_SECRET,
    { algorithm: 'HS256', subject: admin.id, issuer: JWT_ISSUER, audience: JWT_AUDIENCE, expiresIn: '10m' },
  )
  return `dj_access_token=${token}`
}

let adminCookie
try {
  await connectDatabase()
  adminCookie = await adminSessionCookie()

  let result = await request('/api/admin/bookings')
  expectStatus('admin-api-auth', result, 401)
  result = await request('/api/bookings', {
    method: 'POST',
    body: guestBody('2032-05-10', '18:00', 'role', { status: 'confirmed' }),
  })
  expectStatus('customer-status-injection', result, 400)

  const sameTimeRequests = await Promise.all([
    createGuest('2032-05-10', '18:00', 'race-a'),
    createGuest('2032-05-10', '18:00', 'race-b'),
  ])
  sameTimeRequests.forEach((item, index) => expectStatus(`guest-request-${index + 1}-pending`, item, 201))
  const competingIds = sameTimeRequests.map((item) => item.data.data.booking.id)
  await expectAvailability('2032-05-10', 'available')

  result = await request('/api/admin/bookings?status=pending&startDate=2032-05-10&endDate=2032-05-10', { cookie: adminCookie })
  expectStatus('admin-date-status-filter', result, 200)
  assert(result.data.data.count === 2, 'Expected both pending requests in the admin filter.')
  result = await request(`/api/admin/bookings/${competingIds[0]}`, { cookie: adminCookie })
  expectStatus('admin-booking-details', result, 200)

  const confirmations = await Promise.all(competingIds.map((id) => request(`/api/admin/bookings/${id}/confirm`, {
    method: 'PATCH', body: {}, cookie: adminCookie,
  })))
  const confirmCodes = confirmations.map((item) => item.response.status).sort((a, b) => a - b)
  assert(confirmCodes[0] === 200 && confirmCodes[1] === 409, `Concurrent confirmations returned ${confirmCodes.join(', ')}.`)
  passed.push('concurrent-confirmation:one-success-one-conflict')
  const winningBooking = confirmations.find((item) => item.response.status === 200).data.data.booking
  const rejectedIndex = confirmations.findIndex((item) => item.response.status === 409)
  const losingId = competingIds[rejectedIndex]
  await expectAvailability('2032-05-10', 'limited')

  result = await createGuest('2032-05-10', '18:30', 'overlap')
  expectStatus('guest-confirmed-overlap', result, 409)
  result = await request('/api/admin/availability/blocks', {
    method: 'POST', body: { date: '2032-05-10', startTime: '18:00', durationMinutes: 60, reason: eventType }, cookie: adminCookie,
  })
  expectStatus('block-confirmed-overlap', result, 409)
  result = await request(`/api/admin/bookings/${winningBooking.id}/cancel`, { method: 'PATCH', body: {}, cookie: adminCookie })
  expectStatus('admin-cancel', result, 200)
  assert(result.data.data.booking.status === 'cancelled', 'Cancel did not set cancelled status.')
  result = await request(`/api/admin/bookings/${losingId}/reject`, { method: 'PATCH', body: {}, cookie: adminCookie })
  expectStatus('admin-reject', result, 200)
  assert(result.data.data.booking.status === 'rejected', 'Reject did not set rejected status.')
  await expectAvailability('2032-05-10', 'available')

  result = await request('/api/auth/register', {
    method: 'POST', body: { name: 'Phase 5 Test Customer', phone: '+919876543211', email: testEmail, password: testPassword },
  })
  expectStatus('test-customer-register', result, 201)
  const customer = result.data.data.user
  customerIds.push(customer.id)
  const customerCookie = result.response.headers.get('set-cookie')?.split(';')[0]
  assert(customerCookie, 'Customer registration did not set an access cookie.')
  result = await request('/api/bookings', { method: 'POST', body: guestBody('2032-05-11', '18:00', 'customer'), cookie: customerCookie })
  expectStatus('signed-in-booking', result, 201)
  const customerBooking = result.data.data.booking
  bookingIds.push(customerBooking.id)
  assert(customerBooking.customer === customer.id && customerBooking.status === 'pending', 'Customer booking was not linked or did not start pending.')
  result = await request('/api/bookings/mine', { cookie: customerCookie })
  expectStatus('customer-history', result, 200)
  assert(result.data.data.count === 1 && result.data.data.bookings[0].id === customerBooking.id, 'Customer history returned unexpected records.')
  result = await request(`/api/admin/bookings/${customerBooking.id}/confirm`, { method: 'PATCH', body: {}, cookie: adminCookie })
  expectStatus('confirm-customer-booking', result, 200)
  result = await request('/api/bookings/mine', { cookie: customerCookie })
  expectStatus('customer-history-after-acceptance', result, 200)
  assert(result.data.data.bookings.find((booking) => booking.id === customerBooking.id)?.status === 'confirmed', 'Customer history did not show the accepted booking status.')

  result = await request('/api/bookings', { method: 'POST', body: guestBody('2032-05-12', '18:00', 'customer-rejected'), cookie: customerCookie })
  expectStatus('signed-in-rejected-booking', result, 201)
  const rejectedCustomerBooking = result.data.data.booking
  bookingIds.push(rejectedCustomerBooking.id)
  result = await request(`/api/admin/bookings/${rejectedCustomerBooking.id}/reject`, { method: 'PATCH', body: {}, cookie: adminCookie })
  expectStatus('reject-customer-booking', result, 200)
  result = await request('/api/bookings/mine', { cookie: customerCookie })
  expectStatus('customer-history-after-rejection', result, 200)
  assert(result.data.data.bookings.find((booking) => booking.id === rejectedCustomerBooking.id)?.status === 'rejected', 'Customer history did not show the rejected booking status.')

  result = await request('/api/admin/availability/blocks', {
    method: 'POST', body: { date: '2032-05-20', startTime: '18:00', durationMinutes: 60, reason: eventType }, cookie: adminCookie,
  })
  expectStatus('create-time-block', result, 201)
  const timeBlockId = result.data.data.block.id
  blockIds.push(timeBlockId)
  await expectAvailability('2032-05-20', 'limited')
  result = await createGuest('2032-05-20', '18:15', 'blocked-time')
  expectStatus('guest-blocked-time', result, 409)
  result = await request(`/api/admin/bookings/${customerBooking.id}/reschedule`, {
    method: 'PATCH', body: { eventDate: '2032-05-20', eventTime: '18:00', durationMinutes: 60 }, cookie: adminCookie,
  })
  expectStatus('reschedule-conflict', result, 409)
  result = await request(`/api/admin/bookings/${customerBooking.id}`, { cookie: adminCookie })
  assert(result.data.data.booking.eventDate === '2032-05-11', 'Failed reschedule changed the original booking.')
  await expectAvailability('2032-05-11', 'limited')
  result = await request(`/api/admin/availability/blocks?startDate=2032-05-20&endDate=2032-05-20`, { cookie: adminCookie })
  expectStatus('list-blocks', result, 200)
  assert(result.data.data.count === 1, 'Expected one block in the selected range.')
  result = await request(`/api/admin/availability/blocks/${timeBlockId}`, { method: 'DELETE', cookie: adminCookie })
  expectStatus('unblock-time', result, 200)
  await expectAvailability('2032-05-20', 'available')
  result = await request(`/api/admin/bookings/${customerBooking.id}/reschedule`, {
    method: 'PATCH', body: { eventDate: '2032-05-20', eventTime: '18:00', durationMinutes: 90 }, cookie: adminCookie,
  })
  expectStatus('reschedule-confirmed', result, 200)
  assert(result.data.data.booking.status === 'confirmed', 'Reschedule changed confirmed status.')
  await expectAvailability('2032-05-11', 'available')
  await expectAvailability('2032-05-20', 'limited')
  result = await request(`/api/admin/bookings/${customerBooking.id}/cancel`, { method: 'PATCH', body: {}, cookie: adminCookie })
  expectStatus('cancel-rescheduled', result, 200)
  await expectAvailability('2032-05-20', 'available')

  result = await request('/api/admin/availability/blocks', {
    method: 'POST', body: { date: '2032-05-21', startTime: '', durationMinutes: 1440, reason: eventType }, cookie: adminCookie,
  })
  expectStatus('create-full-day-block', result, 201)
  const dayBlockId = result.data.data.block.id
  blockIds.push(dayBlockId)
  await expectAvailability('2032-05-21', 'unavailable')
  result = await createGuest('2032-05-21', '12:00', 'full-day-block')
  expectStatus('guest-full-day-block', result, 409)
  result = await request(`/api/admin/availability/blocks/${dayBlockId}`, { method: 'DELETE', cookie: adminCookie })
  expectStatus('unblock-full-day', result, 200)
  await expectAvailability('2032-05-21', 'available')

  result = await createGuest('2032-05-22', '19:00', 'confirm-block-race')
  expectStatus('request-before-confirm-block-race', result, 201)
  const raceBookingId = result.data.data.booking.id
  const race = await Promise.all([
    request(`/api/admin/bookings/${raceBookingId}/confirm`, { method: 'PATCH', body: {}, cookie: adminCookie }),
    request('/api/admin/availability/blocks', {
      method: 'POST', body: { date: '2032-05-22', startTime: '19:00', durationMinutes: 60, reason: eventType }, cookie: adminCookie,
    }),
  ])
  if (race[1].response.status === 201) blockIds.push(race[1].data.data.block.id)
  const raceStatuses = race.map((item) => item.response.status)
  const oneWon = (raceStatuses[0] === 200 || raceStatuses[0] === 409)
    && (raceStatuses[1] === 201 || raceStatuses[1] === 409)
    && raceStatuses.filter((code) => code === 409).length === 1
    && raceStatuses.some((code) => code === 200 || code === 201)
  assert(oneWon, `Concurrent confirm/block returned ${raceStatuses.join(', ')}.`)
  if (race[0].response.status === 200) {
    result = await request(`/api/admin/bookings/${raceBookingId}/cancel`, { method: 'PATCH', body: {}, cookie: adminCookie })
    expectStatus('cancel-confirm-block-race', result, 200)
  }
  passed.push('concurrent-confirm-vs-block:one-success-one-conflict')

  console.log(`Booking integration passed (${passed.length} checks): ${passed.join(', ')}`)
} catch (error) {
  console.error('Booking integration failed:', error.name || 'Error', error.message)
  process.exitCode = 1
} finally {
  try {
    const testBookingIds = [...new Set(bookingIds.filter(Boolean))]
    const testBlockIds = [...new Set(blockIds.filter(Boolean))]
    if (testBookingIds.length) await SlotReservation.deleteMany({ booking: { $in: testBookingIds } })
    if (testBlockIds.length) await SlotReservation.deleteMany({ block: { $in: testBlockIds } })
    if (testBookingIds.length) await Booking.deleteMany({ _id: { $in: testBookingIds } })
    if (testBlockIds.length) await AvailabilityBlock.deleteMany({ _id: { $in: testBlockIds } })
    if (customerIds.length) await Customer.deleteMany({ _id: { $in: customerIds } })
    const [bookingsLeft, blocksLeft, reservationsLeft, customersLeft] = await Promise.all([
      Booking.countDocuments({ _id: { $in: testBookingIds } }),
      AvailabilityBlock.countDocuments({ _id: { $in: testBlockIds } }),
      SlotReservation.countDocuments({ $or: [
        { booking: { $in: testBookingIds } },
        { block: { $in: testBlockIds } },
      ] }),
      Customer.countDocuments({ _id: { $in: customerIds } }),
    ])
    assert(bookingsLeft + blocksLeft + reservationsLeft + customersLeft === 0, 'Temporary test fixtures were not fully cleaned up.')
    if (customerIds.length) await Customer.deleteMany({ _id: { $in: customerIds } })
  } catch {
    console.error('Test cleanup failed. Check temporary Phase 5 fixtures in MongoDB.')
    process.exitCode = 1
  }
  await mongoose.disconnect().catch(() => {})
}
