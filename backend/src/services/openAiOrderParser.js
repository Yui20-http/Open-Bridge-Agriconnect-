const endpoint = 'https://api.openai.com/v1/chat/completions'

export const orderDraftSchema = {
  name: 'order_draft',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['items', 'explanation'],
    properties: {
      explanation: { type: 'string' },
      items: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['brand', 'product', 'pack', 'quantity', 'unit', 'confidence', 'uncertain', 'clarification'],
          properties: {
            brand: { type: 'string' },
            product: { type: 'string' },
            pack: { type: 'string' },
            quantity: { type: 'integer' },
            unit: { type: 'string' },
            confidence: { type: 'number' },
            uncertain: { type: 'boolean' },
            clarification: { type: 'string' },
          },
        },
      },
    },
  },
}

export class IntegrationError extends Error {
  constructor(message, status = 503, code = 'INTEGRATION_UNAVAILABLE') {
    super(message)
    this.name = 'IntegrationError'
    this.status = status
    this.code = code
  }
}

export function parseOrderResponse(content) {
  let parsed
  try {
    parsed = JSON.parse(content)
  } catch {
    throw new IntegrationError('The AI provider returned an invalid structured response.', 502, 'INVALID_AI_RESPONSE')
  }

  if (!parsed || !Array.isArray(parsed.items) || parsed.items.length < 1 || parsed.items.length > 50) {
    throw new IntegrationError('The AI provider returned an invalid order draft.', 502, 'INVALID_AI_RESPONSE')
  }

  const items = parsed.items.map((item) => {
    if (!item || typeof item.brand !== 'string' || typeof item.product !== 'string' ||
      typeof item.pack !== 'string' || typeof item.unit !== 'string' ||
      !Number.isInteger(item.quantity) || item.quantity < 1 ||
      !Number.isFinite(item.confidence) || item.confidence < 0 || item.confidence > 1 ||
      typeof item.uncertain !== 'boolean' || typeof item.clarification !== 'string') {
      throw new IntegrationError('The AI provider returned an invalid line item.', 502, 'INVALID_AI_RESPONSE')
    }

    return {
      brand: item.brand.trim(),
      product: item.product.trim(),
      pack: item.pack.trim(),
      quantity: item.quantity,
      unit: item.unit.trim(),
      confidence: item.confidence,
      uncertain: Boolean(item.uncertain) || item.confidence < 0.8,
      clarification: item.clarification || '',
    }
  })

  return { items, explanation: typeof parsed.explanation === 'string' ? parsed.explanation.slice(0, 500) : '' }
}

export async function parseOrderWithOpenAI(message, catalogue, {
  apiKey = process.env.OPENAI_API_KEY,
  model = process.env.OPENAI_MODEL || 'gpt-4o-mini',
  fetchImpl = fetch,
} = {}) {
  if (!apiKey) {
    throw new IntegrationError('AI parsing is not configured. Set OPENAI_API_KEY in backend/.env.', 503, 'AI_NOT_CONFIGURED')
  }
  if (typeof message !== 'string' || !message.trim() || message.length > 2000) {
    throw new IntegrationError('Enter an order message between 1 and 2,000 characters.', 400, 'INVALID_ORDER_MESSAGE')
  }

  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: 'json_schema', json_schema: orderDraftSchema },
      messages: [
        {
          role: 'system',
          content: 'Parse retailer order text into line items. The user may write English, Hindi, Marathi, or Hinglish. Use only facts present in the message or exact matches in the supplied catalogue. Never guess a pack size, variant, or unit. If anything is unclear, leave the unknown field as an empty string, set uncertain=true, lower confidence, and explain what the retailer should confirm. Keep the original quantities and do not place, approve, or send an order.',
        },
        {
          role: 'user',
          content: JSON.stringify({ message: message.trim(), catalogue }),
        },
      ],
    }),
    signal: AbortSignal.timeout(20000),
  })

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new IntegrationError('OpenAI rejected the configured API key. Check OPENAI_API_KEY.', 502, 'AI_AUTH_FAILED')
    }
    if (response.status === 429) {
      throw new IntegrationError('The AI provider rate limit was reached. Try again shortly.', 429, 'AI_RATE_LIMITED')
    }
    console.error('OpenAI order parsing failed with status:', response.status)
    throw new IntegrationError('The AI provider could not parse this order right now.', 502, 'AI_PROVIDER_ERROR')
  }

  const payload = await response.json()
  const content = payload.choices?.[0]?.message?.content
  if (typeof content !== 'string') {
    throw new IntegrationError('The AI provider returned no order draft.', 502, 'INVALID_AI_RESPONSE')
  }

  return parseOrderResponse(content)
}

export const handwrittenListSchema = {
  name: 'handwritten_order_list',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['items', 'explanation'],
    properties: {
      explanation: { type: 'string' },
      items: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['brand', 'product', 'pack', 'quantity', 'unit', 'confidence', 'uncertain', 'clarification'],
          properties: {
            brand: { type: 'string' },
            product: { type: 'string' },
            pack: { type: 'string' },
            quantity: { type: 'integer' },
            unit: { type: 'string' },
            confidence: { type: 'number' },
            uncertain: { type: 'boolean' },
            clarification: { type: 'string' },
          },
        },
      },
    },
  },
}

export const shelfScanSchema = {
  name: 'shelf_stock_estimate',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['items', 'explanation'],
    properties: {
      explanation: { type: 'string' },
      items: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['brand', 'product', 'pack', 'unit', 'confidence', 'uncertain', 'clarification'],
          properties: {
            brand: { type: 'string' },
            product: { type: 'string' },
            pack: { type: 'string' },
            unit: { type: 'string' },
            confidence: { type: 'number' },
            uncertain: { type: 'boolean' },
            clarification: { type: 'string' },
          },
        },
      },
    },
  },
}

export function parseHandwrittenListResponse(content) {
  return parseOrderResponse(content)
}

export function parseShelfScanResponse(content) {
  let parsed
  try {
    parsed = JSON.parse(content)
  } catch {
    throw new IntegrationError('The AI provider returned an invalid shelf-scan response.', 502, 'INVALID_AI_RESPONSE')
  }
  if (!parsed || !Array.isArray(parsed.items) || parsed.items.length < 1 || parsed.items.length > 50) {
    throw new IntegrationError('The AI provider returned no usable shelf-scan rows.', 502, 'INVALID_AI_RESPONSE')
  }
  return parsed.items.map(item => {
    if (!item || typeof item.brand !== 'string' || typeof item.product !== 'string' ||
      typeof item.pack !== 'string' || typeof item.unit !== 'string' ||
      !Number.isFinite(item.confidence) || item.confidence < 0 || item.confidence > 1 ||
      typeof item.uncertain !== 'boolean' || typeof item.clarification !== 'string') {
      throw new IntegrationError('The AI provider returned a malformed shelf-scan row.', 502, 'INVALID_AI_RESPONSE')
    }
    return {
      brand: item.brand.trim(),
      product: item.product.trim(),
      pack: item.pack.trim(),
      unit: item.unit.trim(),
      confidence: item.confidence,
      uncertain: Boolean(item.uncertain) || item.confidence < 0.8,
      clarification: item.clarification || '',
    }
  })
}

export async function parseStructuredWithOpenAI({ schema, systemPrompt, userContent, image, apiKey, model, fetchImpl }) {
  if (!apiKey) {
    throw new IntegrationError('AI parsing is not configured. Set OPENAI_API_KEY in backend/.env.', 503, 'AI_NOT_CONFIGURED')
  }
  if (!schema || typeof schema !== 'object' || !schema.name || !schema.schema) {
    throw new IntegrationError('The AI provider request is misconfigured.', 500, 'AI_REQUEST_MISCONFIGURED')
  }
  if (typeof systemPrompt !== 'string' || !systemPrompt.trim() || systemPrompt.length > 2000) {
    throw new IntegrationError('The AI provider request is misconfigured.', 500, 'AI_REQUEST_MISCONFIGURED')
  }

  const content = []
  if (image) {
    const imageMatch = typeof image === 'string'
      ? /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(image)
      : null
    if (!imageMatch) {
      throw new IntegrationError('Send a valid JPEG, PNG, or WebP image to the AI provider.', 400, 'INVALID_IMAGE')
    }
    content.push({
      type: 'image_url',
      image_url: { url: image },
    })
  }
  if (typeof userContent === 'string') content.push({ type: 'text', text: userContent })
  else if (userContent && typeof userContent === 'object') content.push({ type: 'text', text: JSON.stringify(userContent) })
  else throw new IntegrationError('The AI provider request is misconfigured.', 500, 'AI_REQUEST_MISCONFIGURED')

  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: model || process.env.OPENAI_MODEL || 'gpt-4o-mini',
      temperature: 0,
      response_format: { type: 'json_schema', json_schema: schema },
      messages: [
        { role: 'system', content: systemPrompt.trim() },
        { role: 'user', content },
      ],
    }),
    signal: AbortSignal.timeout(20000),
  })

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new IntegrationError('OpenAI rejected the configured API key. Check OPENAI_API_KEY.', 502, 'AI_AUTH_FAILED')
    }
    if (response.status === 429) {
      throw new IntegrationError('The AI provider rate limit was reached. Try again shortly.', 429, 'AI_RATE_LIMITED')
    }
    console.error('OpenAI structured parsing failed with status:', response.status)
    throw new IntegrationError('The AI provider could not parse this request right now.', 502, 'AI_PROVIDER_ERROR')
  }

  const payload = await response.json()
  const contentText = payload.choices?.[0]?.message?.content
  if (typeof contentText !== 'string') {
    throw new IntegrationError('The AI provider returned no structured response.', 502, 'INVALID_AI_RESPONSE')
  }
  return contentText
}

export async function parseHandwrittenListImage(image, catalogue, {
  apiKey = process.env.OPENAI_API_KEY,
  model = process.env.OPENAI_MODEL || 'gpt-4o-mini',
  fetchImpl = fetch,
} = {}) {
  const contentText = await parseStructuredWithOpenAI({
    schema: handwrittenListSchema,
    systemPrompt: 'Read a photo of a retailer handwritten order list. The user may write English, Hindi, Marathi, or Hinglish. Use only facts visible in the photo or exact matches in the supplied catalogue. Never guess a pack size, variant, or unit. If anything is unclear, leave the unknown field as an empty string, set uncertain=true, lower confidence, and explain what the retailer should confirm. Keep the original quantities and do not place, approve, or send an order. This output is a draft for human review.',
    userContent: JSON.stringify({ catalogue }),
    image,
    apiKey,
    model,
    fetchImpl,
  })
  return parseHandwrittenListResponse(contentText)
}

export async function parseShelfStockImage(image, catalogue, {
  apiKey = process.env.OPENAI_API_KEY,
  model = process.env.OPENAI_MODEL || 'gpt-4o-mini',
  fetchImpl = fetch,
} = {}) {
  const contentText = await parseStructuredWithOpenAI({
    schema: shelfScanSchema,
    systemPrompt: 'Estimate the visible on-shelf stock from a photo of a retailer shelf. Use only products visible in the photo or exact matches in the supplied catalogue. Never invent a product that is not visible. For each visible product, report the brand, product name, pack size, unit, a confidence score, and whether the reading is uncertain. If a product is present but the quantity cannot be estimated, set uncertain=true and explain why in the clarification field. This output is a draft reorder suggestion for human review, never an approved purchase.',
    userContent: JSON.stringify({ catalogue }),
    image,
    apiKey,
    model,
    fetchImpl,
  })
  return parseShelfScanResponse(contentText)
}
