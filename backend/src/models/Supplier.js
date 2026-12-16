import mongoose from 'mongoose'

const supplierSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
  name: { type: String, required: true, trim: true },
  location: { type: String, required: true, trim: true },
  initials: { type: String, required: true, trim: true, maxlength: 4 },
  color: { type: String, enum: ['blue', 'purple', 'green'], default: 'blue' },
  phone: { type: String, trim: true, maxlength: 32 },
  whatsappPhone: { type: String, trim: true, maxlength: 32 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true, versionKey: false })

export default mongoose.model('Supplier', supplierSchema)
