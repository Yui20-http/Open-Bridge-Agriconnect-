import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchMandiPrices, MandiPriceError } from './services/mandiPrices.js'

test('daily mandi lookup normalizes AGMARKNET records and filters Maharashtra prices', async () => {
  let requestedUrl
  const result = await fetchMandiPrices({
    apiKey: 'server-test-key',
    commodity: 'Onion',
    district: 'Mumbai',
    fetchImpl: async url => {
      requestedUrl = new URL(url)
      return Response.json({
        records: [{
          State: 'Maharashtra',
          District: 'Mumbai',
          Market: 'Demo APMC',
          Commodity: 'Onion',
          Variety: 'Local',
          Arrival_Date: '01/11/2026',
          Min_Price: '1200',
          Max_Price: '1800',
          Modal_Price: '1500',
        }],
      })
    },
  })

  assert.equal(requestedUrl.searchParams.get('filters[state]'), 'Maharashtra')
  assert.equal(requestedUrl.searchParams.get('filters[commodity]'), 'Onion')
  assert.equal(requestedUrl.searchParams.get('filters[district]'), 'Mumbai')
  assert.equal(requestedUrl.searchParams.has('api-key'), true)
  assert.equal(result.records.length, 1)
  assert.deepEqual(result.records[0], {
    state: 'Maharashtra',
    district: 'Mumbai',
    market: 'Demo APMC',
    commodity: 'Onion',
    variety: 'Local',
    grade: '',
    arrivalDate: '01/11/2026',
    minPrice: 1200,
    maxPrice: 1800,
    modalPrice: 1500,
  })
  assert.equal(JSON.stringify(result).includes('server-test-key'), false)
})

test('daily mandi lookup reports a missing server API key explicitly', async () => {
  await assert.rejects(
    fetchMandiPrices({ apiKey: '' }),
    error => error instanceof MandiPriceError && error.status === 503 && error.code === 'MANDI_API_NOT_CONFIGURED',
  )
})

test('daily mandi lookup reports upstream failures instead of returning empty prices', async () => {
  await assert.rejects(
    fetchMandiPrices({ apiKey: 'server-test-key', fetchImpl: async () => new Response('', { status: 403 }) }),
    error => error instanceof MandiPriceError && error.status === 502 && error.message.includes('HTTP 403'),
  )
})

test('daily mandi lookup rejects malformed market records', async () => {
  await assert.rejects(
    fetchMandiPrices({
      apiKey: 'server-test-key',
      fetchImpl: async () => Response.json({ records: [{ commodity: 'Onion' }] }),
    }),
    error => error instanceof MandiPriceError && error.code === 'MANDI_UPSTREAM_ERROR',
  )
})
