import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import app from './app.js'

let server
let baseUrl

before(async () => {
  server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
})

test('health endpoint reports API and database state', async () => {
  const response = await fetch(`${baseUrl}/api/health`)
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.status, 'degraded')
  assert.equal(body.database, 'disconnected')
  assert.equal(typeof body.timestamp, 'string')
})

test('local Vite origins are permitted by the API CORS policy', async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'http://127.0.0.1:5173' },
  })

  assert.equal(response.status, 200)
  assert.equal(response.headers.get('access-control-allow-origin'), 'http://127.0.0.1:5173')
})

test('data endpoints explicitly report when MongoDB is unavailable', async () => {
  const response = await fetch(`${baseUrl}/api/suppliers`)
  const body = await response.json()

  assert.equal(response.status, 503)
  assert.equal(body.code, 'DATABASE_UNAVAILABLE')
})

test('integration status endpoints disclose readiness without exposing credentials', async () => {
  const [aiResponse, whatsappResponse, erpResponse] = await Promise.all([
    fetch(`${baseUrl}/api/integrations/ai/status`),
    fetch(`${baseUrl}/api/integrations/whatsapp/status`),
    fetch(`${baseUrl}/api/integrations/erp/status`),
  ])
  const ai = await aiResponse.json()
  const whatsapp = await whatsappResponse.json()
  const erp = await erpResponse.json()

  assert.equal(aiResponse.status, 200)
  assert.equal(typeof ai.configured, 'boolean')
  assert.equal(ai.provider, 'openai')
  assert.equal(JSON.stringify(ai).includes('sk-'), false)
  assert.equal(whatsappResponse.status, 200)
  assert.equal(typeof whatsapp.configured, 'boolean')
  assert.equal(typeof whatsapp.webhookConfigured, 'boolean')
  assert.equal(erpResponse.status, 200)
  assert.equal(erp.provider, 'supplier-erp')
  assert.equal(typeof erp.configured, 'boolean')
  assert.equal(JSON.stringify(erp).includes(process.env.ERP_WEBHOOK_SECRET || 'never-match-secret'), false)
})

test('supplier ERP quote webhook rejects invalid signatures before database access', async () => {
  const previousSecret = process.env.ERP_WEBHOOK_SECRET
  process.env.ERP_WEBHOOK_SECRET = 'test-webhook-secret'
  try {
    const url = `${baseUrl}/api/integrations/erp/rfqs/507f1f77bcf86cd799439011/quotes`
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-orderbridge-signature': `sha256=${'0'.repeat(64)}` },
      body: JSON.stringify({ supplierId: '507f1f77bcf86cd799439012' }),
    })
    const body = await response.json()
    assert.equal(response.status, 401)
    assert.equal(body.code, 'INVALID_WEBHOOK_SIGNATURE')

    const { createHmac } = await import('node:crypto')
    const rawBody = JSON.stringify({ supplierId: '507f1f77bcf86cd799439012' })
    const signature = `sha256=${createHmac('sha256', process.env.ERP_WEBHOOK_SECRET).update(rawBody).digest('hex')}`
    const verified = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-orderbridge-signature': signature },
      body: rawBody,
    })
    const verifiedBody = await verified.json()
    assert.equal(verified.status, 503)
    assert.equal(verifiedBody.code, 'DATABASE_UNAVAILABLE')
  } finally {
    if (previousSecret === undefined) delete process.env.ERP_WEBHOOK_SECRET
    else process.env.ERP_WEBHOOK_SECRET = previousSecret
  }
})

test('WhatsApp webhook rejects failed verification tokens', async () => {
  const response = await fetch(`${baseUrl}/api/integrations/whatsapp?hub.mode=subscribe&hub.verify_token=invalid&hub.challenge=12345`)
  const body = await response.json()

  assert.equal(response.status, 403)
  assert.equal(body.code, 'WEBHOOK_VERIFICATION_FAILED')
})

test('chat API clearly reports when MongoDB is unavailable', async () => {
  const response = await fetch(`${baseUrl}/api/chat/sharma/messages`)
  const body = await response.json()

  assert.equal(response.status, 503)
  assert.equal(body.code, 'DATABASE_UNAVAILABLE')
})

test('unknown API routes return a JSON 404', async () => {
  const response = await fetch(`${baseUrl}/api/not-a-route`)
  const body = await response.json()

  assert.equal(response.status, 404)
  assert.equal(body.code, 'NOT_FOUND')
})

test('mandi price endpoint validates commodity filters', async () => {
  const response = await fetch(`${baseUrl}/api/market/mandi?commodity=Unknown`)
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.code, 'INVALID_MANDI_COMMODITY')
})

test('invalid JSON receives a client error', async () => {
  const response = await fetch(`${baseUrl}/api/rfqs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  })
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.code, 'INVALID_JSON')
})
