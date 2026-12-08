import mongoose from 'mongoose'

const mediaUrlPattern = /^(?:https?:\/\/[^\s]+|\/uploads\/gallery\/[A-Za-z0-9_-]+\.(?:jpe?g|png|webp))$/i

const gallerySchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  mediaType: { type: String, enum: ['image', 'video'], required: true },
  mediaUrl: { type: String, required: true, trim: true, maxlength: 2048, match: [mediaUrlPattern, 'Media URL must be HTTP(S) or a managed gallery upload.'] },
  storageKey: { type: String, trim: true, maxlength: 512, default: '' },
  youtubeUrl: { type: String, trim: true, maxlength: 2048, default: '', match: [/^$|^https?:\/\/[^\s]+$/i, 'YouTube URL must use HTTP or HTTPS.'] },
  category: { type: String, trim: true, maxlength: 100, default: '' },
  active: { type: Boolean, default: false, index: true },
  displayOrder: { type: Number, min: 0, default: 0, index: true },
}, { timestamps: true, versionKey: false })

gallerySchema.index({ active: 1, displayOrder: 1 })

export default mongoose.model('Gallery', gallerySchema)
