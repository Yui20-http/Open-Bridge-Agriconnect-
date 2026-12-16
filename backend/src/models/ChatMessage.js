import mongoose from 'mongoose'

const chatMessageSchema = new mongoose.Schema({
  supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
  retailerName: { type: String, required: true, trim: true, maxlength: 120 },
  sender: { type: String, enum: ['retailer', 'supplier'], required: true },
  channel: { type: String, enum: ['in_app', 'whatsapp'], required: true },
  body: { type: String, required: true, trim: true, maxlength: 4000 },
  externalId: { type: String, trim: true, sparse: true, unique: true },
  status: { type: String, enum: ['sent', 'received'], default: 'sent' },
  sentAt: { type: Date, default: Date.now },
}, { timestamps: true, versionKey: false })

chatMessageSchema.index({ supplierId: 1, retailerName: 1, sentAt: 1 })

export default mongoose.model('ChatMessage', chatMessageSchema)
