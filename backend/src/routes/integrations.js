import { createHmac, timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import ChatMessage from '../models/ChatMessage.js'
import Product from '../models/Product.js'
import Quote from '../models/Quote.js'
import RFQ from '../models/RFQ.js'
import Supplier from '../models/Supplier.js'
import mongoose from 'mongoose'
import { requireDatabase } from '../middleware/requireDatabase.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { IntegrationError, parseOrderWithOpenAI } from '../services/openAiOrderParser.js'
import { verifyWhatsAppSignature } from '../services/whatsapp.js'

const router = Router()
function verifyErpWebhook(req, res, next) {
  const secret = process.env.ERP_WEBHOOK_SECRET
  if (!secret) {
    return res.status(503).json({ error: 'Supplier ERP webhooks are not configured.', code: 'ERP_WEBHOOK_NOT_CONFIGURED' })
  }
  const signature = req.get('x-orderbridge-signature') || ''
  const expected = `sha256=${createHmac('sha256', secret).update(req.rawBody || Buffer.alloc(0)).digest('hex')}`
  const providedBuffer = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expected)
  if (providedBuffer.length !== expectedBuffer.length || !timingSafeEqual(providedBuffer, expectedBuffer)) {
    return res.status(401).json({ error: 'Supplier ERP webhook signature is invalid.', code: 'INVALID_WEBHOOK_SIGNATURE' })
  }
  return next()
}

router.get('/ai/status', (_req, res) => {
  res.json({ provider: 'openai', configured: Boolean(process.env.OPENAI_API_KEY), model: process.env.OPENAI_MODEL || 'gpt-4o-mini' })
})

router.get('/whatsapp/status', (_req, res) => {
  res.json({
    configured: Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    webhookConfigured: Boolean(process.env.WHATSAPP_APP_SECRET && process.env.WHATSAPP_VERIFY_TOKEN),
  })
})

router.get('/erp/status', (_req, res) => {
  res.json({
    provider: 'supplier-erp',
    configured: Boolean(process.env.ERP_WEBHOOK_SECRET),
    endpoint: '/api/integrations/erp/rfqs/:rfqId/quotes',
    signatureHeader: 'x-orderbridge-signature',
  })
})

router.post('/erp/rfqs/:rfqId/quotes', verifyErpWebhook, requireDatabase, asyncHandler(async (req, res) => {
  const { supplierId, items, freight = 0, gst = 0, discount = 0, deliveryLabel, deliveryDate, paymentTerms, validUntil } = req.body ?? {}
  const { rfqId } = req.params
  const isAmount = value => Number.isFinite(value) && value >= 0
  if (!mongoose.isValidObjectId(rfqId) || !mongoose.isValidObjectId(supplierId)) {
    return res.status(400).json({ error: 'Provide valid RFQ and supplier ids.', code: 'INVALID_ID' })
  }
  if (!Array.isArray(items) || items.length < 1 || items.length > 100 ||
    items.some(item => !item || typeof item.productName !== 'string' || !item.productName.trim() || item.productName.length > 160 ||
      typeof item.moq !== 'string' || !item.moq.trim() || item.moq.length > 100 ||
      !Number.isInteger(item.quantity) || item.quantity < 1 || !isAmount(item.unitPrice))) {
    return res.status(400).json({ error: 'Each ERP quote line needs a product, positive quantity, price, and MOQ.', code: 'INVALID_QUOTE_ITEMS' })
  }
  if (![freight, gst, discount].every(isAmount) || typeof paymentTerms !== 'string' || !paymentTerms.trim() || paymentTerms.length > 300 ||
    (deliveryLabel !== undefined && (typeof deliveryLabel !== 'string' || deliveryLabel.length > 120)) ||
    (deliveryDate !== undefined && Number.isNaN(Date.parse(deliveryDate))) ||
    (validUntil !== undefined && Number.isNaN(Date.parse(validUntil)))) {
    return res.status(400).json({ error: 'Provide valid charges, delivery details, and payment terms.', code: 'INVALID_QUOTE_TERMS' })
  }
  const [rfq, supplier] = await Promise.all([
    RFQ.findById(rfqId),
    Supplier.findById(supplierId).select('_id').lean(),
  ])
  if (!rfq) return res.status(404).json({ error: 'RFQ not found.', code: 'RFQ_NOT_FOUND' })
  if (!supplier) return res.status(404).json({ error: 'Supplier not found.', code: 'SUPPLIER_NOT_FOUND' })
  if (!rfq.suppliers.some(id => id.equals(supplierId))) {
    return res.status(403).json({ error: 'This supplier was not selected for the RFQ.', code: 'SUPPLIER_NOT_SELECTED' })
  }
  if (items.length !== rfq.items.length || items.some((item, index) => item.quantity !== rfq.items[index].quantity)) {
    return res.status(400).json({ error: 'ERP quote lines must match the requested products and quantities.', code: 'QUOTE_LINES_MISMATCH' })
  }
  const itemTotal = items.reduce((total, item) => total + item.unitPrice * item.quantity, 0)
  if (discount > itemTotal + freight + gst) {
    return res.status(400).json({ error: 'Discount cannot exceed the quote total.', code: 'INVALID_DISCOUNT' })
  }
  const quote = await Quote.findOneAndUpdate(
    { rfqId, supplierId },
    {
      rfqId,
      supplierId,
      items: items.map(item => ({
        productName: item.productName.trim(),
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        moq: item.moq.trim(),
        inStock: Boolean(item.inStock),
      })),
      itemTotal,
      freight,
      gst,
      discount,
      totalLandedCost: itemTotal + freight + gst - discount,
      deliveryLabel: typeof deliveryLabel === 'string' ? deliveryLabel.trim() : undefined,
      deliveryDate: deliveryDate ? new Date(deliveryDate) : undefined,
      paymentTerms: paymentTerms.trim(),
      validUntil: validUntil ? new Date(validUntil) : undefined,
      confirmed: true,
      quotedAt: new Date(),
    },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  ).populate('supplierId', 'name location initials color')
  const quoteCount = await Quote.countDocuments({ rfqId, confirmed: true })
  if (quoteCount >= rfq.suppliers.length) {
    await RFQ.updateOne({ _id: rfqId, status: 'requested' }, { $set: { status: 'quotes_ready' } })
  }
  res.status(201).json({ data: quote })
}))

router.post('/ai/parse-order', requireDatabase, asyncHandler(async (req, res) => {
  const { message } = req.body ?? {}
  if (typeof message !== 'string' || !message.trim() || message.length > 2000) {
    return res.status(400).json({ error: 'Enter an order message between 1 and 2,000 characters.', code: 'INVALID_ORDER_MESSAGE' })
  }
  const catalogue = await Product.find({ isActive: true }).select('brand product pack unit category').limit(200).lean()
  try {
    const draft = await parseOrderWithOpenAI(message, catalogue)
    res.json({ data: { originalMessage: message, ...draft, requiresRetailerReview: true } })
  } catch (error) {
    if (error instanceof IntegrationError) {
      return res.status(error.status).json({ error: error.message, code: error.code })
    }
    throw error
  }
}))

router.get('/whatsapp', (req, res) => {
  const mode = req.query['hub.mode']
  const token = req.query['hub.verify_token']
  const challenge = req.query['hub.challenge']
  if (mode === 'subscribe' && process.env.WHATSAPP_VERIFY_TOKEN && token === process.env.WHATSAPP_VERIFY_TOKEN && typeof challenge === 'string') {
    return res.status(200).send(challenge)
  }
  return res.status(403).json({ error: 'WhatsApp webhook verification failed.', code: 'WEBHOOK_VERIFICATION_FAILED' })
})

router.post('/whatsapp', requireDatabase, asyncHandler(async (req, res) => {
  if (!verifyWhatsAppSignature(req.rawBody, req.get('x-hub-signature-256'), process.env.WHATSAPP_APP_SECRET)) {
    return res.status(401).json({ error: 'WhatsApp webhook signature is invalid.', code: 'INVALID_WEBHOOK_SIGNATURE' })
  }

  const entries = req.body?.entry || []
  const incoming = entries.flatMap((entry) => entry.changes || [])
    .flatMap((change) => change.value?.messages || [])
  const suppliers = await Supplier.find({ whatsappPhone: { $exists: true, $ne: '' } }).select('_id whatsappPhone').lean()

  for (const item of incoming) {
    if (!item.id || !item.from || typeof item.text?.body !== 'string' || !item.text.body.trim()) continue
    const from = item.from.replace(/\D/g, '')
    const supplier = suppliers.find((candidate) => candidate.whatsappPhone.replace(/\D/g, '') === from)
    if (!supplier) continue
    await ChatMessage.updateOne(
      { externalId: item.id },
      {
        $setOnInsert: {
          supplierId: supplier._id,
          retailerName: 'Rajesh Kirana Stores',
          sender: 'supplier',
          channel: 'whatsapp',
          body: item.text.body.slice(0, 4000),
          externalId: item.id,
          status: 'received',
          sentAt: item.timestamp ? new Date(Number(item.timestamp) * 1000) : new Date(),
        },
      },
      { upsert: true, runValidators: true },
    )
  }

  res.sendStatus(200)
}))

export default router
