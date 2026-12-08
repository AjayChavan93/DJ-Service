import mongoose from 'mongoose'

const customerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    maxlength: 254,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address.'],
    unique: true,
  },
  phone: {
    type: String,
    required: true,
    trim: true,
    maxlength: 25,
    match: [/^[+()\d\s.-]{7,25}$/, 'Enter a valid phone number.'],
  },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer', required: true },
  tokenVersion: { type: Number, default: 0, select: false },
}, { timestamps: true, versionKey: false })

customerSchema.index({ createdAt: -1 })
customerSchema.index({ role: 1 }, { unique: true, partialFilterExpression: { role: 'admin' } })

export default mongoose.model('Customer', customerSchema)
