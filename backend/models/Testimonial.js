import mongoose from 'mongoose'

const testimonialSchema = new mongoose.Schema({
  customerName: { type: String, required: true, trim: true, maxlength: 120 },
  review: { type: String, required: true, trim: true, maxlength: 3000 },
  rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
  active: { type: Boolean, default: false, index: true },
}, { timestamps: true, versionKey: false })

testimonialSchema.index({ active: 1, createdAt: -1 })

export default mongoose.model('Testimonial', testimonialSchema)
