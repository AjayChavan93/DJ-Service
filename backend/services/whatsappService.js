import Booking from '../models/Booking.js'
import WhatsAppNotification from '../models/WhatsAppNotification.js'

const STATUS_EVENTS = new Set(['confirmed', 'rejected', 'rescheduled', 'cancelled'])
const STATUS_RANK = { queued: 0, sent: 1, delivered: 2, read: 3, failed: 4 }

export function createWhatsAppService({
  BookingModel = Booking,
  NotificationModel = WhatsAppNotification,
  fetchImpl = globalThis.fetch,
  env = process.env,
  logger = console,
} = {}) {
  async function notifyNewBooking(bookingId) {
    return safelyDispatch('booking.created', async () => {
      const booking = await findBooking(BookingModel, bookingId)
      if (!booking) return
      await deliver({
        booking,
        event: 'booking.created',
        recipientRole: 'admin',
        recipient: env.ADMIN_WHATSAPP_NUMBER,
        templateName: env.WHATSAPP_TEMPLATE_BOOKING_CREATED,
        variables: [booking.customerName, booking.phone, booking.eventType, eventDate(booking), booking.eventTime, booking.eventLocation],
      })
    })
  }

  async function notifyBookingStatus(bookingId, status, bookingSnapshot = null) {
    if (!STATUS_EVENTS.has(status)) return
    return safelyDispatch(`booking.${status}`, async () => {
      const booking = bookingSnapshot || await findBooking(BookingModel, bookingId)
      if (!booking) return

      const event = `booking.${status}`
      if (!booking.whatsappConsent || !booking.whatsappConsentAt) {
        await recordSkipped(booking, event, 'customer', '', 'CONSENT_NOT_GIVEN')
        return
      }

      const templateKey = {
        confirmed: 'WHATSAPP_TEMPLATE_BOOKING_CONFIRMED',
        rejected: 'WHATSAPP_TEMPLATE_BOOKING_REJECTED',
        rescheduled: 'WHATSAPP_TEMPLATE_BOOKING_RESCHEDULED',
        cancelled: 'WHATSAPP_TEMPLATE_BOOKING_CANCELLED',
      }[status]
      const variables = status === 'rescheduled'
        ? [booking.customerName, booking.eventType, eventDate(booking), booking.eventTime, booking.eventLocation]
        : [booking.customerName, booking.eventType, eventDate(booking), booking.eventTime]

      await deliver({
        booking,
        event,
        recipientRole: 'customer',
        recipient: booking.phone,
        templateName: env[templateKey],
        variables,
      })
    })
  }

  async function updateDeliveryStatus({ messageId, status, timestamp, errorCode }) {
    if (!messageId || !Object.hasOwn(STATUS_RANK, status) || status === 'queued') return false
    const notification = await findNotification(NotificationModel, { providerMessageId: messageId })
    if (!notification || ['read', 'failed'].includes(notification.status)) return false
    if (status !== 'failed' && STATUS_RANK[status] <= STATUS_RANK[notification.status]) return false

    const update = { status, providerStatusAt: parseProviderTimestamp(timestamp) }
    if (errorCode) update.errorCode = safeCode(errorCode)
    await NotificationModel.updateOne({ _id: notification._id }, { $set: update })
    return true
  }

  async function deliver({ booking, event, recipientRole, recipient, templateName, variables }) {
    const bookingId = booking._id || booking.id
    const dedupeKey = `${String(bookingId)}:${event}:${recipientRole}`
    const claimed = await claimNotification(NotificationModel, {
      booking: bookingId,
      event,
      recipientRole,
      dedupeKey,
      templateName: templateName || '',
    })
    if (!claimed) return

    const missingConfig = getMissingConfiguration({ env, recipient, templateName, fetchImpl })
    if (missingConfig.length) {
      await NotificationModel.updateOne({ dedupeKey }, { $set: { status: 'skipped', errorCode: 'CONFIGURATION_MISSING' } })
      return
    }

    let normalizedRecipient
    try {
      normalizedRecipient = normalizeRecipient(recipient)
    } catch {
      await NotificationModel.updateOne({ dedupeKey }, { $set: { status: 'failed', errorCode: 'INVALID_RECIPIENT' } })
      return
    }

    try {
      const { messageId } = await postWhatsAppTemplate({
        fetchImpl,
        apiVersion: env.WHATSAPP_API_VERSION || 'v27.0',
        phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID,
        accessToken: env.WHATSAPP_ACCESS_TOKEN,
        recipient: normalizedRecipient,
        templateName,
        language: env.WHATSAPP_TEMPLATE_LANGUAGE || 'en_US',
        variables,
      })
      await NotificationModel.updateOne({ dedupeKey }, { $set: { status: 'sent', providerMessageId: messageId, errorCode: null } })
    } catch (error) {
      await NotificationModel.updateOne({ dedupeKey }, { $set: { status: 'failed', errorCode: safeCode(error.code || error.name) } })
      logger.warn?.('WhatsApp notification delivery failed.', { event, errorCode: safeCode(error.code || error.name) })
    }
  }

  async function recordSkipped(booking, event, recipientRole, templateName, errorCode) {
    const bookingId = booking._id || booking.id
    const dedupeKey = `${String(bookingId)}:${event}:${recipientRole}`
    const claimed = await claimNotification(NotificationModel, { booking: bookingId, event, recipientRole, dedupeKey, templateName })
    if (claimed) await NotificationModel.updateOne({ dedupeKey }, { $set: { status: 'skipped', errorCode } })
  }

  async function safelyDispatch(event, action) {
    try {
      await action()
    } catch (error) {
      logger.warn?.('WhatsApp notification processing failed.', { event, errorCode: safeCode(error.code || error.name) })
    }
  }

  return { notifyNewBooking, notifyBookingStatus, updateDeliveryStatus }
}

export async function postWhatsAppTemplate({
  fetchImpl = globalThis.fetch,
  apiVersion = 'v27.0',
  phoneNumberId,
  accessToken,
  recipient,
  templateName,
  language = 'en_US',
  variables = [],
}) {
  if (!fetchImpl) throw codedError('FETCH_UNAVAILABLE')
  if (!/^v\d+\.\d+$/.test(apiVersion)) throw codedError('INVALID_API_VERSION')
  const url = `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(phoneNumberId)}/messages`
  const body = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: recipient,
    type: 'template',
    template: {
      name: templateName,
      language: { code: language },
      components: [{
        type: 'body',
        parameters: variables.map((value) => ({ type: 'text', text: String(value ?? '') })),
      }],
    },
  }

  let response
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    })
  } catch (error) {
    throw codedError(safeCode(error.code || 'NETWORK_ERROR'))
  }

  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw codedError(safeCode(result?.error?.code || `HTTP_${response.status}`))
  const messageId = result?.messages?.[0]?.id
  if (typeof messageId !== 'string' || !messageId) throw codedError('MESSAGE_ID_MISSING')
  return { messageId }
}

export const whatsAppService = createWhatsAppService()

function getMissingConfiguration({ env, recipient, templateName, fetchImpl }) {
  const version = env.WHATSAPP_API_VERSION || 'v27.0'
  return [
    env.WHATSAPP_ACCESS_TOKEN,
    env.WHATSAPP_PHONE_NUMBER_ID,
    recipient,
    templateName,
    fetchImpl,
  ].some((value) => !value) || !/^v\d+\.\d+$/.test(version)
}

function normalizeRecipient(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (digits.length < 8 || digits.length > 15) throw codedError('INVALID_RECIPIENT')
  return digits
}

function eventDate(booking) {
  return booking.eventDate instanceof Date ? booking.eventDate.toISOString().slice(0, 10) : String(booking.eventDate).slice(0, 10)
}

async function findBooking(BookingModel, bookingId) {
  const query = BookingModel.findById(bookingId)
  return query && typeof query.lean === 'function' ? query.lean() : query
}

async function findNotification(NotificationModel, filter) {
  const query = NotificationModel.findOne(filter)
  return query && typeof query.lean === 'function' ? query.lean() : query
}

async function claimNotification(NotificationModel, notification) {
  const existing = await findNotification(NotificationModel, { dedupeKey: notification.dedupeKey })
  if (existing) {
    if (existing.status !== 'skipped' || existing.errorCode !== 'CONFIGURATION_MISSING') return false
    const result = await NotificationModel.updateOne(
      { dedupeKey: notification.dedupeKey, status: 'skipped', errorCode: 'CONFIGURATION_MISSING' },
      { $set: { ...notification, status: 'queued', errorCode: null } },
    )
    return result.modifiedCount === 1
  }

  try {
    await NotificationModel.create({ ...notification, status: 'queued' })
    return true
  } catch (error) {
    if (error.code === 11000) return false
    throw error
  }
}

function parseProviderTimestamp(value) {
  const seconds = Number(value)
  return Number.isFinite(seconds) && seconds > 0 ? new Date(seconds * 1000) : new Date()
}

function safeCode(value) {
  const candidate = String(value || 'UNKNOWN').slice(0, 40)
  return /^[A-Za-z0-9_.-]+$/.test(candidate) ? candidate : 'UNKNOWN'
}

function codedError(code) {
  return Object.assign(new Error('WhatsApp delivery failed.'), { code: safeCode(code) })
}
