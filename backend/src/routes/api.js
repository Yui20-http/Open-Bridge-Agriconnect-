import { Router } from 'express'
import mongoose from 'mongoose'
import Approval from '../models/Approval.js'
import Product from '../models/Product.js'
import Quote from '../models/Quote.js'
import RFQ from '../models/RFQ.js'
import Supplier from '../models/Supplier.js'
import { requireDatabase } from '../middleware/requireDatabase.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()

const hasText = (value, maxLength) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLength
const isNonNegative = (value) => Number.isFinite(value) && value >= 0
const isOptionalDate = (value) => value === undefined || value === null || (typeof value === 'string' && !Number.isNaN(Date.parse(value)))

router.get('/suppliers', requireDatabase, asyncHandler(async (_req, res) => {
  const suppliers = await Supplier.find({ isActive: true }).sort({ name: 1 }).lean()
  res.json({ data: suppliers })
}))

router.get('/products', requireDatabase, asyncHandler(async (_req, res) => {
  const products = await Product.find({ isActive: true }).sort({ brand: 1, product: 1 }).lean()
  res.json({ data: products })
}))

router.get('/rfqs', requireDatabase, asyncHandler(async (_req, res) => {
  const rfqs = await RFQ.find().populate('suppliers', 'name location initials color').sort({ createdAt: -1 }).limit(100).lean()
  res.json({ data: rfqs })
}))

router.get('/rfqs/:rfqId', requireDatabase, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.rfqId)) {
    return res.status(400).json({ error: 'Invalid RFQ id.', code: 'INVALID_ID' })
  }
  const rfq = await RFQ.findById(req.params.rfqId)
    .populate('suppliers', 'name location initials color')
    .populate('items.productId', 'sku brand product pack')
    .lean()
  if (!rfq) return res.status(404).json({ error: 'RFQ not found.', code: 'RFQ_NOT_FOUND' })
  res.json({ data: rfq })
}))

router.post('/rfqs', requireDatabase, asyncHandler(async (req, res) => {
  const { retailerName, message, items, supplierIds } = req.body ?? {}
  if (!hasText(retailerName, 120) || !hasText(message, 2000) || !Array.isArray(items) || items.length < 1 || items.length > 100) {
    return res.status(400).json({ error: 'Provide a retailer name, order message, and 1–100 line items.', code: 'INVALID_RFQ' })
  }
  if (items.some((item) => !item || typeof item !== 'object' || !hasText(item.brand, 100) || !hasText(item.product, 160) || !hasText(item.pack, 120) || !hasText(item.unit, 32) || !Number.isInteger(item.quantity) || item.quantity < 1)) {
    return res.status(400).json({ error: 'Each line item needs a brand, product, pack, positive quantity, and unit.', code: 'INVALID_RFQ_ITEM' })
  }
  if (!Array.isArray(supplierIds) || supplierIds.length < 1 || supplierIds.length > 50 || supplierIds.some((id) => !mongoose.isValidObjectId(id))) {
    return res.status(400).json({ error: 'Select at least one valid supplier.', code: 'INVALID_SUPPLIERS' })
  }

  const suppliers = await Supplier.find({ _id: { $in: supplierIds }, isActive: true }).select('_id').lean()
  if (suppliers.length !== new Set(supplierIds).size) {
    return res.status(400).json({ error: 'One or more selected suppliers are unavailable.', code: 'SUPPLIER_NOT_FOUND' })
  }

  const rfq = await RFQ.create({
    retailerName: retailerName.trim(),
    message: message.trim(),
    items: items.map((item) => ({
      productId: item.productId && mongoose.isValidObjectId(item.productId) ? item.productId : undefined,
      brand: item.brand.trim(),
      product: item.product.trim(),
      pack: item.pack.trim(),
      quantity: item.quantity,
      unit: item.unit.trim(),
      uncertain: Boolean(item.uncertain),
    })),
    suppliers: suppliers.map((supplier) => supplier._id),
    status: 'requested',
  })
  await rfq.populate('suppliers', 'name location initials color')
  res.status(201).json({ data: rfq })
}))

router.get('/rfqs/:rfqId/quotes', requireDatabase, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.rfqId)) {
    return res.status(400).json({ error: 'Invalid RFQ id.', code: 'INVALID_ID' })
  }
  const quotes = await Quote.find({ rfqId: req.params.rfqId })
    .populate('supplierId', 'name location initials color')
    .sort({ totalLandedCost: 1 })
    .lean()
  res.json({ data: quotes })
}))

router.post('/rfqs/:rfqId/quotes', requireDatabase, asyncHandler(async (req, res) => {
  const { rfqId } = req.params
  const { supplierId, items, freight = 0, gst = 0, discount = 0, deliveryLabel, deliveryDate, paymentTerms, validUntil } = req.body ?? {}
  if (!mongoose.isValidObjectId(rfqId) || !mongoose.isValidObjectId(supplierId)) {
    return res.status(400).json({ error: 'Provide valid RFQ and supplier ids.', code: 'INVALID_ID' })
  }
  if (!Array.isArray(items) || items.length < 1 || items.length > 100 || items.some((item) =>
    !item || typeof item !== 'object' || !hasText(item.productName, 160) || !hasText(item.moq, 100) || !Number.isInteger(item.quantity) || item.quantity < 1 || !isNonNegative(item.unitPrice))) {
    return res.status(400).json({ error: 'Each quote line needs a product, positive quantity, non-negative price, and MOQ.', code: 'INVALID_QUOTE_ITEMS' })
  }
  if (![freight, gst, discount].every(isNonNegative) || !hasText(paymentTerms, 300) || !isOptionalDate(deliveryDate) || !isOptionalDate(validUntil)) {
    return res.status(400).json({ error: 'Charges must be non-negative and payment terms are required.', code: 'INVALID_QUOTE_TERMS' })
  }
  const rfq = await RFQ.findById(rfqId)
  if (!rfq) return res.status(404).json({ error: 'RFQ not found.', code: 'RFQ_NOT_FOUND' })
  if (items.length !== rfq.items.length || items.some((item, index) => item.quantity !== rfq.items[index].quantity)) {
    return res.status(400).json({ error: 'Quote lines must match the requested products and quantities.', code: 'QUOTE_LINES_MISMATCH' })
  }
  if (discount > items.reduce((total, item) => total + item.unitPrice * item.quantity, 0) + freight + gst) {
    return res.status(400).json({ error: 'Discount cannot exceed the quoted total.', code: 'INVALID_DISCOUNT' })
  }
  if (!rfq.suppliers.some((id) => id.equals(supplierId))) {
    return res.status(403).json({ error: 'This supplier was not selected for the RFQ.', code: 'SUPPLIER_NOT_SELECTED' })
  }

  const itemTotal = items.reduce((total, item) => total + item.unitPrice * item.quantity, 0)
  const quote = await Quote.findOneAndUpdate(
    { rfqId, supplierId },
    {
      rfqId,
      supplierId,
      items: items.map((item) => ({
        productId: item.productId && mongoose.isValidObjectId(item.productId) ? item.productId : undefined,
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
      deliveryLabel: hasText(deliveryLabel, 120) ? deliveryLabel.trim() : undefined,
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

router.post('/rfqs/:rfqId/approval', requireDatabase, asyncHandler(async (req, res) => {
  const { rfqId } = req.params
  const { quoteId, retailerName, approved } = req.body ?? {}
  if (!mongoose.isValidObjectId(rfqId) || !mongoose.isValidObjectId(quoteId)) {
    return res.status(400).json({ error: 'Provide valid RFQ and quote ids.', code: 'INVALID_ID' })
  }
  if (approved !== true || !hasText(retailerName, 120)) {
    return res.status(400).json({ error: 'Explicit retailer approval is required.', code: 'APPROVAL_REQUIRED' })
  }
  const [rfq, quote] = await Promise.all([RFQ.findById(rfqId), Quote.findById(quoteId)])
  if (!rfq || !quote || !quote.rfqId.equals(rfqId) || !quote.confirmed) {
    return res.status(404).json({ error: 'Confirmed quote for this RFQ was not found.', code: 'QUOTE_NOT_FOUND' })
  }
  if (rfq.status === 'approved' || await Approval.exists({ rfqId })) {
    return res.status(409).json({ error: 'This RFQ already has an approval.', code: 'ALREADY_APPROVED' })
  }

  const approval = await Approval.create({ rfqId, quoteId, retailerName: retailerName.trim(), approved: true })
  await RFQ.updateOne({ _id: rfqId }, { $set: { status: 'approved' } })
  res.status(201).json({ data: approval })
}))

export default router
