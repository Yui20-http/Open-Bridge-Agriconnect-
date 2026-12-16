import { IntegrationError, parseStructuredWithOpenAI } from './openAiOrderParser.js'

const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])

export const rateCardSchema = {
  name: 'supplier_rate_card',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['items'],
    properties: {
      items: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['brand', 'product', 'pack', 'unit', 'unitsPerCase', 'category', 'barcode', 'hsn', 'price'],
          properties: {
            brand: { type: 'string' },
            product: { type: 'string' },
            pack: { type: 'string' },
            unit: { type: 'string' },
            unitsPerCase: { type: 'integer' },
            category: { type: 'string' },
            barcode: { type: 'string' },
            hsn: { type: 'string' },
            price: { type: 'number' },
          },
        },
      },
    },
  },
}

export async function parseRateCardImage(dataUrl, {
  apiKey = process.env.OPENAI_API_KEY,
  model = process.env.OPENAI_MODEL || 'gpt-4o-mini',
  fetchImpl = fetch,
} = {}) {
  if (typeof dataUrl !== 'string' || dataUrl.length > 200000 ||
    !/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.test(dataUrl)) {
    throw new IntegrationError('Upload a JPEG, PNG, or WebP rate-card image up to 150 KB.', 400, 'INVALID_RATE_CARD_IMAGE')
  }
  const mediaType = dataUrl.slice(5, dataUrl.indexOf(';'))
  if (!allowedTypes.has(mediaType)) {
    throw new IntegrationError('Upload a JPEG, PNG, or WebP rate-card image.', 400, 'INVALID_RATE_CARD_IMAGE')
  }

  const contentText = await parseStructuredWithOpenAI({
    schema: rateCardSchema,
    systemPrompt: 'Extract product rows from this supplier rate card. Never guess or infer a missing price, brand, product, pack, units per case, barcode, HSN, or category; use empty strings for unknown text and 0 for an unreadable price or unitsPerCase. Prices are numeric INR amounts; preserve decimal values. Do not treat printed promotional text as a price unless clearly associated with a product. The output is a draft for human review, never publish or send it.',
    userContent: 'Read this printed or handwritten supplier rate card into product rows for human review.',
    image: dataUrl,
    apiKey,
    model,
    fetchImpl,
  })

  let parsed
  try {
    parsed = JSON.parse(contentText)
  } catch {
    throw new IntegrationError('The AI provider returned an invalid rate-card response.', 502, 'INVALID_AI_RESPONSE')
  }
  if (!Array.isArray(parsed.items) || parsed.items.length < 1 || parsed.items.length > 100) {
    throw new IntegrationError('The AI provider returned no usable rate-card rows.', 502, 'INVALID_AI_RESPONSE')
  }
  return parsed.items.map(item => {
    if (!item || typeof item.brand !== 'string' || typeof item.product !== 'string' ||
      typeof item.pack !== 'string' || typeof item.unit !== 'string' ||
      !Number.isInteger(item.unitsPerCase) || !Number.isFinite(item.price) ||
      typeof item.category !== 'string' || typeof item.barcode !== 'string' || typeof item.hsn !== 'string') {
      throw new IntegrationError('The AI provider returned a malformed product row.', 502, 'INVALID_AI_RESPONSE')
    }
    return {
      brand: item.brand.trim(),
      product: item.product.trim(),
      pack: item.pack.trim(),
      unit: item.unit.trim() || 'case',
      unitsPerCase: item.unitsPerCase,
      category: item.category.trim(),
      barcode: item.barcode.trim(),
      hsn: item.hsn.trim(),
      price: item.price,
    }
  })
}
