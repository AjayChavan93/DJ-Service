import { createHmac, timingSafeEqual } from 'node:crypto'

export function verifyWhatsAppWebhookToken(receivedToken, expectedToken) {
  return constantTimeStringEqual(receivedToken, expectedToken)
}

export function verifyWhatsAppWebhookSignature(rawBody, signature, appSecret) {
  if (!Buffer.isBuffer(rawBody) || !signature?.startsWith('sha256=') || !appSecret) return false
  const expected = `sha256=${createHmac('sha256', appSecret).update(rawBody).digest('hex')}`
  const receivedBytes = Buffer.from(signature)
  const expectedBytes = Buffer.from(expected)
  return receivedBytes.length === expectedBytes.length && timingSafeEqual(receivedBytes, expectedBytes)
}

function constantTimeStringEqual(received, expected) {
  if (typeof received !== 'string' || typeof expected !== 'string' || !received || !expected) return false
  const receivedBytes = Buffer.from(received)
  const expectedBytes = Buffer.from(expected)
  return receivedBytes.length === expectedBytes.length && timingSafeEqual(receivedBytes, expectedBytes)
}
