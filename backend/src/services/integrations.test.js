import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { test } from 'node:test'
import { parseOrderResponse, parseOrderWithOpenAI } from './openAiOrderParser.js'
import { sendWhatsAppText, verifyWhatsAppSignature } from './whatsapp.js'

test('order parser validates the structured AI draft and preserves uncertainty', () => {
  const draft = parseOrderResponse(JSON.stringify({
    explanation: 'One pack needs retailer confirmation.',
    items: [{
      brand: 'Surf Excel',
      product: 'Easy Wash',
      pack: '',
      quantity: 20,
      unit: 'packet',
      confidence: 0.62,
      uncertain: true,
      clarification: 'Please confirm the pack size.',
    }],
  }))

  assert.equal(draft.items.length, 1)
  assert.equal(draft.items[0].uncertain, true)
  assert.equal(draft.items[0].pack, '')
})

test('order parser rejects malformed and empty AI drafts', () => {
  assert.throws(() => parseOrderResponse('not json'), { code: 'INVALID_AI_RESPONSE' })
  assert.throws(() => parseOrderResponse('{"items":[],"explanation":""}'), { code: 'INVALID_AI_RESPONSE' })
})

test('order parser requires credentials without calling an external provider', async () => {
  let called = false
  await assert.rejects(
    parseOrderWithOpenAI('10 cartons of biscuits', [], {
      apiKey: '',
      fetchImpl: async () => { called = true },
    }),
    { code: 'AI_NOT_CONFIGURED' },
  )
  assert.equal(called, false)
})

test('order parser sends the server key to the provider and accepts a valid response', async () => {
  let request
  const draft = {
    explanation: 'Parsed from the retailer message.',
    items: [{
      brand: 'Parle',
      product: 'Parle-G',
      pack: '1 kg',
      quantity: 10,
      unit: 'carton',
      confidence: 0.94,
      uncertain: false,
      clarification: '',
    }],
  }
  const result = await parseOrderWithOpenAI('10 cartons Parle-G 1 kg', [], {
    apiKey: 'test-server-key',
    fetchImpl: async (url, options) => {
      request = { url, options }
      return {
        ok: true,
        json: async () => ({ choices: [{ message: { content: JSON.stringify(draft) } }] }),
      }
    },
  })

  assert.equal(request.url, 'https://api.openai.com/v1/chat/completions')
  assert.equal(request.options.headers.Authorization, 'Bearer test-server-key')
  assert.equal(result.items[0].product, 'Parle-G')
})

test('WhatsApp webhook signature verification uses the raw body', () => {
  const body = Buffer.from('{"entry":[]}')
  const secret = 'local-test-secret'
  const signature = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`

  assert.equal(verifyWhatsAppSignature(body, signature, secret), true)
  assert.equal(verifyWhatsAppSignature(body, signature, 'wrong-secret'), false)
  assert.equal(verifyWhatsAppSignature(Buffer.from('different body'), signature, secret), false)
})

test('WhatsApp sender authenticates and returns the provider message id', async () => {
  let requestUrl
  let requestOptions
  const result = await sendWhatsAppText('919999000000', 'Please confirm availability.', {
    accessToken: 'test-access-token',
    phoneNumberId: '123456',
    fetchImpl: async (url, options) => {
      requestUrl = url
      requestOptions = options
      return { ok: true, json: async () => ({ messages: [{ id: 'wamid.test' }] }) }
    },
  })

  assert.equal(requestUrl, 'https://graph.facebook.com/v22.0/123456/messages')
  assert.equal(requestOptions.headers.Authorization, 'Bearer test-access-token')
  assert.equal(JSON.parse(requestOptions.body).to, '919999000000')
  assert.deepEqual(result, { messageId: 'wamid.test' })
})
