import mongoose from 'mongoose'

const whatsappNotificationSchema = new mongoose.Schema({
  booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
  event: {
    type: String,
    required: true,
    enum: ['booking.created', 'booking.confirmed', 'booking.rejected', 'booking.rescheduled', 'booking.cancelled'],
  },
  recipientRole: { type: String, required: true, enum: ['admin', 'customer'] },
  dedupeKey: { type: String, required: true, unique: true },
  templateName: { type: String, default: '' },
  status: {
    type: String,
    required: true,
    enum: ['queued', 'sent', 'delivered', 'read', 'failed', 'skipped'],
    default: 'queued',
    index: true,
  },
  providerMessageId: { type: String, default: null },
  providerStatusAt: { type: Date, default: null },
  errorCode: { type: String, default: null },
}, { timestamps: true, versionKey: false })

whatsappNotificationSchema.index({ providerMessageId: 1 }, { unique: true, partialFilterExpression: { providerMessageId: { $type: 'string' } } })

export default mongoose.model('WhatsAppNotification', whatsappNotificationSchema)
