const whatsappMessage = 'Hello, I would like to ask about your DJ sound truck.'

export function getWhatsAppUrl(phoneNumber = import.meta.env.VITE_WHATSAPP_NUMBER) {
  const normalizedNumber = String(phoneNumber ?? '').replace(/\D/g, '')

  if (normalizedNumber.length < 8 || normalizedNumber.length > 15) {
    return null
  }

  return `https://wa.me/${normalizedNumber}?text=${encodeURIComponent(whatsappMessage)}`
}
