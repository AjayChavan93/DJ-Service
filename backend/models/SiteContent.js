import mongoose from 'mongoose'

const siteContentSchema = new mongoose.Schema({
  sectionIdentifier: { type: String, required: true, trim: true, lowercase: true, maxlength: 100, unique: true },
  heading: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, trim: true, maxlength: 4000, default: '' },
  imageUrl: { type: String, trim: true, maxlength: 2048, default: '', match: [/^$|^https?:\/\/[^\s]+$/i, 'Image URL must use HTTP or HTTPS.'] },
  additionalContent: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
  active: { type: Boolean, default: true, index: true },
}, { timestamps: true, versionKey: false })

siteContentSchema.index({ active: 1, sectionIdentifier: 1 })

export default mongoose.model('SiteContent', siteContentSchema)
