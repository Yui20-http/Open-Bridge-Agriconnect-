import { createHmac, timingSafeEqual } from 'node:crypto'

export function verifyWhatsAppSignature(rawBody, signature, appSecret) {
  if (!Buffer.isBuffer(rawBody) || typeof signature !== 'string' || !appSecret) return false
  const expected = `sha256=${createHmac('sha256', appSecret).update(rawBody).digest('hex')}`
  const expectedBuffer = Buffer.from(expected)
  const signatureBuffer = Buffer.from(signature)
  return expectedBuffer.length === signatureBuffer.length && timingSafeEqual(expectedBuffer, signatureBuffer)
}

export async function sendWhatsAppText(to, body, {
  accessToken = process.env.WHATSAPP_ACCESS_TOKEN,
  phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID,
  apiVersion = process.env.WHATSAPP_API_VERSION || 'v22.0',
  fetchImpl = fetch,
} = {}) {
  if (!accessToken || !phoneNumberId) {
    const error = new Error('WhatsApp is not configured. Set WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in backend/.env.')
    error.status = 503
    error.code = 'WHATSAPP_NOT_CONFIGURED'
    throw error
  }

  const response = await fetchImpl(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: 'text',
      text: { preview_url: false, body },
    }),
    signal: AbortSignal.timeout(15000),
  })
  const payload = await response.json()

  if (!response.ok) {
    const error = new Error(payload.error?.message || 'WhatsApp could not deliver this message.')
    error.status = response.status === 429 ? 429 : 502
    error.code = response.status === 429 ? 'WHATSAPP_RATE_LIMITED' : 'WHATSAPP_DELIVERY_FAILED'
    throw error
  }

  const messageId = payload.messages?.[0]?.id
  if (!messageId) {
    const error = new Error('WhatsApp returned no delivery reference for this message.')
    error.status = 502
    error.code = 'WHATSAPP_INVALID_RESPONSE'
    throw error
  }
  return { messageId }
}
