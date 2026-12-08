import mongoose from 'mongoose'

const optionalHttpUrl = /^$|^https?:\/\/[^\s]+$/i

const serviceSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 140 },
  description: { type: String, required: true, trim: true, maxlength: 2000 },
  image: { type: String, trim: true, maxlength: 2048, default: '', match: [optionalHttpUrl, 'Image URL must use HTTP or HTTPS.'] },
  priceAmount: { type: Number, min: 0, max: 100000000, default: null, validate: { validator: (value) => value === null || Math.round(value * 100) === value * 100, message: 'Price can have at most two decimal places.' } },
  priceCurrency: { type: String, enum: ['INR'], default: 'INR' },
  active: { type: Boolean, default: true, index: true },
  displayOrder: { type: Number, min: 0, default: 0, index: true },
}, { timestamps: true, versionKey: false })

serviceSchema.index({ active: 1, displayOrder: 1 })

export default mongoose.model('Service', serviceSchema)
