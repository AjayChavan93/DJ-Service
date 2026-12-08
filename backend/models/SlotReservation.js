import mongoose from 'mongoose'

const slotReservationSchema = new mongoose.Schema({
  slotKey: { type: String, required: true },
  kind: { type: String, enum: ['booking', 'block'], required: true },
  booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
  block: { type: mongoose.Schema.Types.ObjectId, ref: 'AvailabilityBlock', default: null },
}, { timestamps: true, versionKey: false })

slotReservationSchema.index({ slotKey: 1 }, { unique: true, name: 'unique_reserved_quarter_hour' })
slotReservationSchema.index({ booking: 1 })
slotReservationSchema.index({ block: 1 })

export default mongoose.model('SlotReservation', slotReservationSchema)
