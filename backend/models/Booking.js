import mongoose from 'mongoose'

const bookingSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null, index: true },
  customerName: { type: String, required: true, trim: true, maxlength: 120 },
  phone: {
    type: String,
    required: true,
    trim: true,
    maxlength: 25,
    match: [/^[+()\d\s.-]{7,25}$/, 'Enter a valid phone number.'],
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    maxlength: 254,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address.'],
  },
  eventType: { type: String, required: true, trim: true, maxlength: 100 },
  eventDate: { type: Date, required: true },
  eventTime: { type: String, required: true, match: [/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm 24-hour time.'] },
  durationMinutes: { type: Number, required: true, min: 30, max: 720, validate: { validator: (value) => value % 15 === 0, message: 'Duration must use 15-minute increments.' } },
  eventLocation: { type: String, required: true, trim: true, maxlength: 300 },
  additionalMessage: { type: String, trim: true, maxlength: 2000, default: '' },
  whatsappConsent: { type: Boolean, default: false },
  whatsappConsentAt: { type: Date, default: null },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'rejected', 'cancelled'],
    default: 'pending',
    index: true,
  },
}, { timestamps: true, versionKey: false })

bookingSchema.index({ eventDate: 1, status: 1 })
bookingSchema.index({ customer: 1, createdAt: -1 })

export default mongoose.model('Booking', bookingSchema)
