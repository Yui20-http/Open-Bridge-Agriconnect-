import assert from 'node:assert/strict'
import { test } from 'node:test'
import { IntegrationError } from './services/openAiOrderParser.js'
import { parseRateCardImage } from './services/openAiRateCardParser.js'

const image = `data:image/jpeg;base64,${Buffer.from('rate card').toString('base64')}`

test('rate-card parser sends the image to the provider and validates extracted products', async () => {
  let request
  const products = [{
    brand: 'Parle',
    product: 'Parle-G Gold',
    pack: '1 kg',
    unit: 'carton',
    unitsPerCase: 10,
    category: 'Biscuits',
    barcode: '',
    hsn: '',
    price: 1200,
  }]
  const result = await parseRateCardImage(image, {
    apiKey: 'test-secret',
    fetchImpl: async (url, options) => {
      request = { url, options }
      return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ items: products }) } }] }) }
    },
  })

  assert.equal(request.url, 'https://api.openai.com/v1/chat/completions')
  assert.equal(request.options.headers.Authorization, 'Bearer test-secret')
  assert.equal(JSON.parse(request.options.body).messages[1].content[1].image_url.url, image)
  assert.deepEqual(result, products)
})

test('rate-card parser rejects missing keys, invalid images, and malformed provider output', async () => {
  await assert.rejects(() => parseRateCardImage(image, { apiKey: '' }), error =>
    error instanceof IntegrationError && error.code === 'AI_NOT_CONFIGURED',
  )
  await assert.rejects(() => parseRateCardImage('data:image/svg+xml;base64,AA==', { apiKey: 'key' }), error =>
    error instanceof IntegrationError && error.code === 'INVALID_RATE_CARD_IMAGE',
  )
  await assert.rejects(() => parseRateCardImage(image, {
    apiKey: 'key',
    fetchImpl: async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: '{"items":[]}' } }] }) }),
  }), error => error instanceof IntegrationError && error.code === 'INVALID_AI_RESPONSE')
})
