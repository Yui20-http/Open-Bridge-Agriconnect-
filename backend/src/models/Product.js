import mongoose from 'mongoose'

const productSchema = new mongoose.Schema({
  sku: { type: String, required: true, unique: true, trim: true, uppercase: true },
  brand: { type: String, required: true, trim: true },
  product: { type: String, required: true, trim: true },
  pack: { type: String, required: true, trim: true },
  quantity: { type: Number, min: 1 },
  unit: { type: String, trim: true },
  category: { type: String, default: 'Packaged FMCG', trim: true },
  uncertain: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
}, { timestamps: true, versionKey: false })

productSchema.index({ brand: 'text', product: 'text', sku: 'text' })

export default mongoose.model('Product', productSchema)
