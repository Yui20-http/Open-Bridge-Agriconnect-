const RESOURCE_URL = 'https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070'
const MAX_RESULTS = 100

export class MandiPriceError extends Error {
  constructor(message, status = 502, code = 'MANDI_UPSTREAM_ERROR') {
    super(message)
    this.name = 'MandiPriceError'
    this.status = status
    this.code = code
  }
}

function field(record, ...names) {
  const entries = Object.entries(record)
  const match = entries.find(([key]) => names.some(name => key.toLowerCase() === name.toLowerCase()))
  return match?.[1]
}

function price(record, ...names) {
  const raw = field(record, ...names)
  if (raw === undefined || raw === null || raw === '') return null
  const value = Number(raw)
  return Number.isFinite(value) && value >= 0 ? value : null
}

export async function fetchMandiPrices({
  apiKey = process.env.AGMARKNET_API_KEY,
  commodity = '',
  district = '',
  fetchImpl = fetch,
} = {}) {
  if (!apiKey?.trim()) {
    throw new MandiPriceError(
      'Daily mandi prices are not configured. Add AGMARKNET_API_KEY to the backend environment.',
      503,
      'MANDI_API_NOT_CONFIGURED',
    )
  }

  const url = new URL(RESOURCE_URL)
  url.searchParams.set('api-key', apiKey.trim())
  url.searchParams.set('format', 'json')
  url.searchParams.set('limit', String(MAX_RESULTS))
  url.searchParams.set('filters[state]', 'Maharashtra')
  url.searchParams.set('sort[Arrival_Date]', 'desc')
  if (commodity) url.searchParams.set('filters[commodity]', commodity)
  if (district) url.searchParams.set('filters[district]', district)

  let response
  try {
    response = await fetchImpl(url, { signal: AbortSignal.timeout(10000) })
  } catch {
    throw new MandiPriceError('The mandi price service could not be reached. Try again shortly.')
  }

  if (!response.ok) {
    throw new MandiPriceError(`The mandi price service returned HTTP ${response.status}. Check the API key and try again.`)
  }

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new MandiPriceError('The mandi price service returned an unreadable response.')
  }

  if (!Array.isArray(payload.records)) {
    throw new MandiPriceError('The mandi price service response did not contain market records.')
  }
  if (payload.records.some(record => !record || typeof record !== 'object' || Array.isArray(record))) {
    throw new MandiPriceError('The mandi price service returned records in an unsupported format.')
  }

  const records = payload.records.map(record => ({
    state: String(field(record, 'state') || ''),
    district: String(field(record, 'district') || ''),
    market: String(field(record, 'market') || ''),
    commodity: String(field(record, 'commodity') || ''),
    variety: String(field(record, 'variety') || ''),
    grade: String(field(record, 'grade') || ''),
    arrivalDate: String(field(record, 'arrival_date', 'Arrival_Date') || ''),
    minPrice: price(record, 'min_price', 'Min_Price'),
    maxPrice: price(record, 'max_price', 'Max_Price'),
    modalPrice: price(record, 'modal_price', 'Modal_Price'),
  })).filter(record =>
    record.market && record.commodity && record.arrivalDate &&
    record.minPrice !== null && record.maxPrice !== null && record.modalPrice !== null,
  )

  if (payload.records.length && !records.length) {
    throw new MandiPriceError('The mandi price service returned records in an unsupported format.')
  }

  return {
    source: 'AGMARKNET · data.gov.in',
    retrievedAt: new Date().toISOString(),
    records,
  }
}
