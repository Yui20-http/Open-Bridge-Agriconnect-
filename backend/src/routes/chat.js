import { Router } from 'express'
import ChatMessage from '../models/ChatMessage.js'
import Supplier from '../models/Supplier.js'
import { requireDatabase } from '../middleware/requireDatabase.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { sendWhatsAppText } from '../services/whatsapp.js'

const router = Router()
const hasText = (value, limit) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= limit
const phoneDigits = (phone = '') => phone.replace(/\D/g, '')

router.get('/:supplierSlug/messages', requireDatabase, asyncHandler(async (req, res) => {
  const supplier = await Supplier.findOne({ slug: req.params.supplierSlug, isActive: true }).select('_id').lean()
  if (!supplier) return res.status(404).json({ error: 'Supplier not found.', code: 'SUPPLIER_NOT_FOUND' })
  const messages = await ChatMessage.find({ supplierId: supplier._id, retailerName: 'Rajesh Kirana Stores' })
    .sort({ sentAt: 1 })
    .limit(200)
    .lean()
  res.json({ data: messages })
}))

router.post('/:supplierSlug/messages', requireDatabase, asyncHandler(async (req, res) => {
  const { body, channel = 'in_app', consent = false } = req.body ?? {}
  if (!hasText(body, 4000) || !['in_app', 'whatsapp'].includes(channel)) {
    return res.status(400).json({ error: 'Provide a message and a supported channel.', code: 'INVALID_MESSAGE' })
  }
  const supplier = await Supplier.findOne({ slug: req.params.supplierSlug, isActive: true })
  if (!supplier) return res.status(404).json({ error: 'Supplier not found.', code: 'SUPPLIER_NOT_FOUND' })

  let externalId
  if (channel === 'whatsapp') {
    if (consent !== true) {
      return res.status(400).json({ error: 'Retailer consent is required before sending a WhatsApp message.', code: 'WHATSAPP_CONSENT_REQUIRED' })
    }
    if (!supplier.whatsappPhone) {
      return res.status(409).json({ error: 'This supplier does not have a WhatsApp number on file.', code: 'SUPPLIER_WHATSAPP_MISSING' })
    }
    const delivery = await sendWhatsAppText(phoneDigits(supplier.whatsappPhone), body.trim())
    externalId = delivery.messageId
  }

  const message = await ChatMessage.create({
    supplierId: supplier._id,
    retailerName: 'Rajesh Kirana Stores',
    sender: 'retailer',
    channel,
    body: body.trim(),
    externalId,
    status: 'sent',
  })
  res.status(201).json({ data: message })
}))

export default router
