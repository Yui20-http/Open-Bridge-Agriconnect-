import mongoose from 'mongoose'

const quoteItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  productName: { type: String, required: true, trim: true },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: { type: Number, required: true, min: 0 },
  moq: { type: String, required: true, trim: true },
  inStock: { type: Boolean, default: false },
}, { _id: false })

const quoteSchema = new mongoose.Schema({
  rfqId: { type: mongoose.Schema.Types.ObjectId, ref: 'RFQ', required: true, index: true },
  supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
  confirmed: { type: Boolean, default: true },
  items: { type: [quoteItemSchema], required: true },
  itemTotal: { type: Number, required: true, min: 0 },
  freight: { type: Number, default: 0, min: 0 },
  gst: { type: Number, default: 0, min: 0 },
  discount: { type: Number, default: 0, min: 0 },
  totalLandedCost: { type: Number, required: true, min: 0 },
  deliveryDate: { type: Date },
  deliveryLabel: { type: String, trim: true },
  paymentTerms: { type: String, required: true, trim: true },
  validUntil: { type: Date },
  quotedAt: { type: Date, default: Date.now },
}, { timestamps: true, versionKey: false })

quoteSchema.index({ rfqId: 1, supplierId: 1 }, { unique: true })

export default mongoose.model('Quote', quoteSchema)
