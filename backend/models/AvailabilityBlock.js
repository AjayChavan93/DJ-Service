import mongoose from 'mongoose'

const availabilityBlockSchema = new mongoose.Schema({
  date: { type: Date, required: true, index: true },
  startTime: { type: String, required: true, match: [/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm 24-hour time.'] },
  durationMinutes: {
    type: Number,
    required: true,
    min: 15,
    max: 1440,
    validate: { validator: (value) => value % 15 === 0, message: 'Duration must use 15-minute increments.' },
  },
  reason: { type: String, trim: true, maxlength: 160, default: '' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
}, { timestamps: true, versionKey: false })

availabilityBlockSchema.index({ date: 1, startTime: 1 })

export default mongoose.model('AvailabilityBlock', availabilityBlockSchema)
