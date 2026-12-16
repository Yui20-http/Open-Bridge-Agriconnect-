import mongoose from 'mongoose'

const approvalSchema = new mongoose.Schema({
  rfqId: { type: mongoose.Schema.Types.ObjectId, ref: 'RFQ', required: true, unique: true },
  quoteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Quote', required: true },
  retailerName: { type: String, required: true, trim: true },
  approved: { type: Boolean, required: true, enum: [true] },
  approvedAt: { type: Date, default: Date.now },
}, { timestamps: true, versionKey: false })

export default mongoose.model('Approval', approvalSchema)
