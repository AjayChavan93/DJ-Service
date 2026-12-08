import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import test from 'node:test'
import { postWhatsAppTemplate, createWhatsAppService } from '../services/whatsappService.js'
import { verifyWhatsAppWebhookSignature, verifyWhatsAppWebhookToken } from '../services/whatsappWebhookSecurity.js'
import { validateNewBooking } from '../services/bookingValidation.js'
import { verifyWhatsAppWebhook } from '../controllers/whatsappWebhookController.js'

const testBooking = {
  _id: 'booking-1',
  id: 'booking-1',
  customerName: 'Demo Customer',
  phone: '+1 (555) 147-1483',
  email: 'demo@example.test',
  eventType: 'Demo celebration',
  eventDate: new Date('2030-02-03T00:00:00.000Z'),
  eventTime: '18:30',
  eventLocation: 'Demo venue',
  status: 'pending',
  whatsappConsent: true,
  whatsappConsentAt: new Date('2026-12-01T12:00:00.000Z'),
}

const completeEnvironment = {
  WHATSAPP_ACCESS_TOKEN: 'mock-access-token',
  WHATSAPP_PHONE_NUMBER_ID: 'mock-phone-number-id',
  WHATSAPP_BUSINESS_ACCOUNT_ID: 'mock-business-account-id',
  WHATSAPP_API_VERSION: 'v27.0',
  WHATSAPP_TEMPLATE_LANGUAGE: 'en_US',
  WHATSAPP_TEMPLATE_BOOKING_CREATED: 'booking_request_received',
  WHATSAPP_TEMPLATE_BOOKING_CONFIRMED: 'booking_confirmed',
  WHATSAPP_TEMPLATE_BOOKING_REJECTED: 'booking_rejected',
  WHATSAPP_TEMPLATE_BOOKING_RESCHEDULED: 'booking_rescheduled',
  WHATSAPP_TEMPLATE_BOOKING_CANCELLED: 'booking_cancelled',
  ADMIN_WHATSAPP_NUMBER: '+1 (555) 147-1483',
}

test('sends a template using the Graph API and never includes the token in the URL or payload', async () => {
  let captured
  const fetchImpl = async (url, options) => {
    captured = { url, options }
    return { ok: true, json: async () => ({ messages: [{ id: 'wamid.mock-1' }] }) }
  }

  const result = await postWhatsAppTemplate({
    fetchImpl,
    apiVersion: 'v27.0',
    phoneNumberId: '123456',
    accessToken: 'test-token',
    recipient: '15551471483',
    templateName: 'booking_confirmed',
    language: 'en_US',
    variables: ['Name', 'Event', '2030-02-03', '18:30'],
  })

  assert.equal(result.messageId, 'wamid.mock-1')
  assert.equal(captured.url, 'https://graph.facebook.com/v27.0/123456/messages')
  assert.equal(captured.options.headers.Authorization, 'Bearer test-token')
  const body = JSON.parse(captured.options.body)
  assert.equal(body.template.name, 'booking_confirmed')
  assert.deepEqual(body.template.components[0].parameters.map(({ text }) => text), ['Name', 'Event', '2030-02-03', '18:30'])
  assert.equal(captured.url.includes('test-token'), false)
  assert.equal(captured.options.body.includes('test-token'), false)
})

test('sanitizes Graph API failures to a safe code', async () => {
  await assert.rejects(
    postWhatsAppTemplate({
      fetchImpl: async () => ({ ok: false, status: 400, json: async () => ({ error: { code: 131009, message: 'contains sensitive response' } }) }),
      phoneNumberId: '123', accessToken: 'secret-test-token', recipient: '15551471483', templateName: 'approved_template',
    }),
    (error) => error.code === '131009' && !error.message.includes('secret-test-token') && !error.message.includes('sensitive response'),
  )
})

test('sends an owner notification once for a new booking', async () => {
  const state = fakeModels(testBooking)
  let sends = 0
  const service = createWhatsAppService({
    ...state,
    env: { ...completeEnvironment },
    logger: { warn() {} },
    fetchImpl: async () => {
      sends += 1
      return { ok: true, json: async () => ({ messages: [{ id: `wamid.mock-${sends}` }] }) }
    },
  })

  await service.notifyNewBooking('booking-1')
  await service.notifyNewBooking('booking-1')

  assert.equal(sends, 1)
  assert.equal(state.records[0].event, 'booking.created')
  assert.equal(state.records[0].recipientRole, 'admin')
  assert.equal(state.records[0].status, 'sent')
})

test('does not notify a customer without recorded WhatsApp consent', async () => {
  const state = fakeModels({ ...testBooking, whatsappConsent: false, whatsappConsentAt: null })
  let sends = 0
  const service = createWhatsAppService({
    ...state,
    env: { ...completeEnvironment },
    logger: { warn() {} },
    fetchImpl: async () => { sends += 1; throw new Error('should not send') },
  })

  await service.notifyBookingStatus('booking-1', 'confirmed', { ...testBooking, whatsappConsent: false, whatsappConsentAt: null })

  assert.equal(sends, 0)
  assert.equal(state.records[0].status, 'skipped')
  assert.equal(state.records[0].errorCode, 'CONSENT_NOT_GIVEN')
})

test('records customer status delivery and applies webhook status updates monotonically', async () => {
  const state = fakeModels(testBooking)
  const service = createWhatsAppService({
    ...state,
    env: { ...completeEnvironment },
    logger: { warn() {} },
    fetchImpl: async () => ({ ok: true, json: async () => ({ messages: [{ id: 'wamid.customer-1' }] }) }),
  })

  await service.notifyBookingStatus('booking-1', 'confirmed', { ...testBooking, status: 'confirmed' })
  assert.equal(state.records[0].recipientRole, 'customer')
  assert.equal(state.records[0].status, 'sent')
  assert.equal(await service.updateDeliveryStatus({ messageId: 'wamid.customer-1', status: 'delivered', timestamp: '1790000000' }), true)
  assert.equal(await service.updateDeliveryStatus({ messageId: 'wamid.customer-1', status: 'delivered', timestamp: '1790000000' }), false)
  assert.equal(await service.updateDeliveryStatus({ messageId: 'wamid.customer-1', status: 'read', timestamp: '1790000001' }), true)
  assert.equal(await service.updateDeliveryStatus({ messageId: 'wamid.customer-1', status: 'sent', timestamp: '1789999999' }), false)
  assert.equal(state.records[0].status, 'read')
  assert.equal(state.records.length, 1)
})

test('records failed delivery status and the provider error code', async () => {
  const state = fakeModels(testBooking)
  const service = createWhatsAppService({
    ...state,
    env: { ...completeEnvironment },
    logger: { warn() {} },
    fetchImpl: async () => ({ ok: true, json: async () => ({ messages: [{ id: 'wamid.failed-1' }] }) }),
  })

  await service.notifyBookingStatus('booking-1', 'confirmed', { ...testBooking, status: 'confirmed' })
  assert.equal(await service.updateDeliveryStatus({ messageId: 'wamid.failed-1', status: 'failed', timestamp: '1790000000', errorCode: 131026 }), true)
  assert.equal(await service.updateDeliveryStatus({ messageId: 'wamid.failed-1', status: 'delivered', timestamp: '1790000001' }), false)
  assert.equal(await service.updateDeliveryStatus({ messageId: 'wamid.failed-1', status: 'failed', timestamp: '1790000000', errorCode: 131026 }), false)
  assert.equal(state.records[0].status, 'failed')
  assert.equal(state.records[0].errorCode, '131026')
})

test('validates Meta webhook verification tokens and raw-body signatures', () => {
  const body = Buffer.from('{"object":"whatsapp_business_account"}')
  const secret = 'mock-app-secret'
  const signature = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`

  assert.equal(verifyWhatsAppWebhookToken('verify-token', 'verify-token'), true)
  assert.equal(verifyWhatsAppWebhookToken('incorrect', 'verify-token'), false)
  assert.equal(verifyWhatsAppWebhookSignature(body, signature, secret), true)
  assert.equal(verifyWhatsAppWebhookSignature(body, signature, 'wrong-secret'), false)
})

test('accepts optional boolean consent and rejects malformed consent values', () => {
  const booking = {
    name: 'Demo Customer',
    phone: '+1 (555) 147-1483',
    email: 'demo@example.test',
    eventType: 'Demo celebration',
    eventDate: '2099-12-31',
    eventTime: '18:00',
    durationMinutes: 120,
    eventLocation: 'Demo venue',
  }

  assert.equal(validateNewBooking(booking).whatsappConsent, false)
  assert.equal(validateNewBooking({ ...booking, whatsappConsent: true }).whatsappConsent, true)
  assert.throws(() => validateNewBooking({ ...booking, whatsappConsent: 'yes' }), /WhatsApp consent/)
})

test('GET verification accepts the WHATSAPP_VERIFY_TOKEN and returns the challenge', () => {
  const previous = process.env.WHATSAPP_VERIFY_TOKEN
  const previousLegacy = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN
  process.env.WHATSAPP_VERIFY_TOKEN = 'expected-verify-token'
  process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = 'legacy-token'
  const response = {
    statusCode: null,
    contentType: null,
    body: null,
    sendStatus(statusCode) { this.statusCode = statusCode; return this },
    status(statusCode) { this.statusCode = statusCode; return this },
    type(contentType) { this.contentType = contentType; return this },
    send(body) { this.body = body; return this },
  }

  try {
    verifyWhatsAppWebhook({ query: { 'hub.mode': 'subscribe', 'hub.verify_token': 'expected-verify-token', 'hub.challenge': 'challenge-123' } }, response)
    assert.equal(response.statusCode, 200)
    assert.equal(response.contentType, 'text/plain')
    assert.equal(response.body, 'challenge-123')
  } finally {
    if (previous === undefined) delete process.env.WHATSAPP_VERIFY_TOKEN
    else process.env.WHATSAPP_VERIFY_TOKEN = previous
    if (previousLegacy === undefined) delete process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN
    else process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = previousLegacy
  }
})

function fakeModels(booking) {
  const records = []
  const BookingModel = { findById: async () => booking }
  const NotificationModel = {
    findOne: async (filter) => records.find((record) => Object.entries(filter).every(([key, value]) => record[key] === value)) || null,
    create: async (record) => {
      if (records.some((existing) => existing.dedupeKey === record.dedupeKey)) throw Object.assign(new Error('duplicate'), { code: 11000 })
      const created = { _id: `notification-${records.length + 1}`, ...record }
      records.push(created)
      return created
    },
    updateOne: async (filter, update) => {
      const found = records.find((record) => Object.entries(filter).every(([key, value]) => record[key] === value))
      if (!found) return { modifiedCount: 0 }
      Object.assign(found, update.$set)
      return { modifiedCount: 1 }
    },
  }
  return { BookingModel, NotificationModel, records }
}
