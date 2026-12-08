import { whatsAppService } from '../services/whatsappService.js'
import { verifyWhatsAppWebhookSignature, verifyWhatsAppWebhookToken } from '../services/whatsappWebhookSecurity.js'

export function verifyWhatsAppWebhook(request, response) {
  const mode = request.query['hub.mode']
  const token = request.query['hub.verify_token']
  const challenge = request.query['hub.challenge']
  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN || process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN
  if (mode !== 'subscribe' || !verifyWhatsAppWebhookToken(token, expectedToken)) {
    return response.sendStatus(403)
  }
  return response.status(200).type('text/plain').send(String(challenge || ''))
}

export async function receiveWhatsAppWebhook(request, response) {
  const rawBody = request.body
  const signature = request.get('x-hub-signature-256')
  if (!verifyWhatsAppWebhookSignature(rawBody, signature, process.env.WHATSAPP_APP_SECRET)) {
    return response.sendStatus(401)
  }

  let payload
  try {
    payload = JSON.parse(rawBody.toString('utf8'))
  } catch {
    return response.sendStatus(400)
  }
  if (payload.object !== 'whatsapp_business_account' || !Array.isArray(payload.entry)) {
    return response.sendStatus(400)
  }

  try {
    for (const entry of payload.entry) {
      if (process.env.WHATSAPP_BUSINESS_ACCOUNT_ID && String(entry.id) !== process.env.WHATSAPP_BUSINESS_ACCOUNT_ID) continue
      for (const change of entry.changes || []) {
        const value = change.value || {}
        if (process.env.WHATSAPP_PHONE_NUMBER_ID && value.metadata?.phone_number_id && value.metadata.phone_number_id !== process.env.WHATSAPP_PHONE_NUMBER_ID) continue
        for (const status of value.statuses || []) {
          await whatsAppService.updateDeliveryStatus({
            messageId: status.id,
            status: status.status,
            timestamp: status.timestamp,
            errorCode: status.errors?.[0]?.code,
          })
        }
      }
    }
  } catch {
    return response.sendStatus(500)
  }

  return response.status(200).type('text/plain').send('EVENT_RECEIVED')
}
