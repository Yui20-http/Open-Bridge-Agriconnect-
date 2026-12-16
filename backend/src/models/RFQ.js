import mongoose from 'mongoose'

const rfqItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  brand: { type: String, required: true, trim: true },
  product: { type: String, required: true, trim: true },
  pack: { type: String, required: true, trim: true },
  quantity: { type: Number, required: true, min: 1 },
  unit: { type: String, required: true, trim: true },
  uncertain: { type: Boolean, default: false },
}, { _id: false })

const rfqSchema = new mongoose.Schema({
  retailerName: { type: String, required: true, trim: true, maxlength: 120 },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  items: { type: [rfqItemSchema], required: true, validate: [(items) => items.length > 0, 'At least one line item is required'] },
  suppliers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true }],
  status: { type: String, enum: ['draft', 'requested', 'quotes_ready', 'approved'], default: 'requested' },
  requestedAt: { type: Date, default: Date.now },
}, { timestamps: true, versionKey: false })

rfqSchema.index({ status: 1, createdAt: -1 })

export default mongoose.model('RFQ', rfqSchema)
