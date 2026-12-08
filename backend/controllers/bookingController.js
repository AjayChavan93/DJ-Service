import {
  cancelBooking,
  confirmBooking,
  createAvailabilityBlock,
  createBooking,
  deleteAvailabilityBlock,
  getAdminBooking,
  listAdminBookings,
  listAvailabilityBlocks,
  listCustomerBookings,
  rejectBooking,
  rescheduleBooking,
} from '../services/bookingService.js'
import { whatsAppService } from '../services/whatsappService.js'

function sendResult(response, data, status = 200) {
  return response.status(status).json({ success: true, data })
}

export async function submitBooking(request, response) {
  const booking = await createBooking(request.body, request.user?._id || null)
  void whatsAppService.notifyNewBooking(booking.id)
  return sendResult(response, { booking }, 201)
}

export async function getMyBookings(request, response) {
  const bookings = await listCustomerBookings(request.user._id)
  return sendResult(response, { count: bookings.length, bookings })
}

export async function getBookings(request, response) {
  const bookings = await listAdminBookings(request.query)
  return sendResult(response, { count: bookings.length, bookings })
}

export async function getBookingDetails(request, response) {
  return sendResult(response, { booking: await getAdminBooking(request.params.id) })
}

export async function approveBooking(request, response) {
  const booking = await confirmBooking(request.params.id)
  void whatsAppService.notifyBookingStatus(booking.id, 'confirmed', booking)
  return sendResult(response, { booking: withoutWhatsAppConsent(booking) })
}

export async function declineBooking(request, response) {
  const booking = await rejectBooking(request.params.id)
  void whatsAppService.notifyBookingStatus(booking.id, 'rejected', booking)
  return sendResult(response, { booking: withoutWhatsAppConsent(booking) })
}

export async function cancelAdminBooking(request, response) {
  const booking = await cancelBooking(request.params.id)
  void whatsAppService.notifyBookingStatus(booking.id, 'cancelled', booking)
  return sendResult(response, { booking: withoutWhatsAppConsent(booking) })
}

export async function rescheduleAdminBooking(request, response) {
  const booking = await rescheduleBooking(request.params.id, request.body)
  void whatsAppService.notifyBookingStatus(booking.id, 'rescheduled', booking)
  return sendResult(response, { booking: withoutWhatsAppConsent(booking) })
}

function withoutWhatsAppConsent(booking) {
  const { whatsappConsent, whatsappConsentAt, ...publicBooking } = booking
  return publicBooking
}

export async function addAvailabilityBlock(request, response) {
  const block = await createAvailabilityBlock(request.body, request.user._id)
  return sendResult(response, { block }, 201)
}

export async function getAvailabilityBlocks(request, response) {
  const blocks = await listAvailabilityBlocks(request.query)
  return sendResult(response, { count: blocks.length, blocks })
}

export async function removeAvailabilityBlock(request, response) {
  return sendResult(response, await deleteAvailabilityBlock(request.params.id))
}
