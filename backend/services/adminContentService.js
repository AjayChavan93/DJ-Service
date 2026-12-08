import mongoose from 'mongoose'
import AvailabilityBlock from '../models/AvailabilityBlock.js'
import Booking from '../models/Booking.js'
import Gallery from '../models/Gallery.js'
import Service from '../models/Service.js'
import SiteContent from '../models/SiteContent.js'
import Testimonial from '../models/Testimonial.js'
import { validateDateRange } from './bookingValidation.js'

const HTTP_URL = /^https?:\/\/[^\s]+$/i
const MANAGED_IMAGE = /^\/uploads\/gallery\/[A-Za-z0-9_-]+\.(?:jpe?g|png|webp)$/i

export async function getDashboardOverview() {
  const today = todayInIndia()
  const [totalBookings, pendingBookings, confirmedBookings, rejectedBookings, cancelledBookings, upcomingEvents] = await Promise.all([
    Booking.countDocuments(),
    Booking.countDocuments({ status: 'pending' }),
    Booking.countDocuments({ status: 'confirmed' }),
    Booking.countDocuments({ status: 'rejected' }),
    Booking.countDocuments({ status: 'cancelled' }),
    Booking.find({ status: 'confirmed', eventDate: { $gte: new Date(`${today}T00:00:00.000Z`) } })
      .sort({ eventDate: 1, eventTime: 1 }).limit(5)
      .select('customerName eventType eventDate eventTime durationMinutes eventLocation status').lean(),
  ])
  return {
    totalBookings,
    pendingBookings,
    confirmedBookings,
    rejectedCancelledBookings: rejectedBookings + cancelledBookings,
    rejectedBookings,
    cancelledBookings,
    upcomingEventCount: await Booking.countDocuments({ status: 'confirmed', eventDate: { $gte: new Date(`${today}T00:00:00.000Z`) } }),
    upcomingEvents: upcomingEvents.map((booking) => ({
      customerName: booking.customerName,
      eventType: booking.eventType,
      eventDate: booking.eventDate.toISOString().slice(0, 10),
      eventTime: booking.eventTime,
      durationMinutes: booking.durationMinutes,
      eventLocation: booking.eventLocation,
      status: booking.status,
    })),
  }
}

export async function getAdminAvailabilityCalendar(query) {
  const { startDate, endDate } = validateDateRange(query)
  const from = new Date(`${startDate}T00:00:00.000Z`)
  const through = new Date(`${endDate}T23:59:59.999Z`)
  const [bookings, blocks] = await Promise.all([
    Booking.find({ status: 'confirmed', eventDate: { $gte: from, $lte: through } })
      .select('eventType eventDate eventTime durationMinutes customerName eventLocation').sort({ eventDate: 1, eventTime: 1 }).lean(),
    AvailabilityBlock.find({ date: { $gte: from, $lte: through } })
      .select('date startTime durationMinutes reason').sort({ date: 1, startTime: 1 }).lean(),
  ])
  const dayMap = new Map()
  const ensureDay = (date) => {
    if (!dayMap.has(date)) dayMap.set(date, { date, confirmedBookings: [], blocks: [] })
    return dayMap.get(date)
  }
  for (const booking of bookings) {
    const date = booking.eventDate.toISOString().slice(0, 10)
    ensureDay(date).confirmedBookings.push({
      eventType: booking.eventType,
      eventTime: booking.eventTime,
      durationMinutes: booking.durationMinutes,
      customerName: booking.customerName,
      eventLocation: booking.eventLocation,
    })
  }
  for (const block of blocks) {
    const date = block.date.toISOString().slice(0, 10)
    ensureDay(date).blocks.push({ id: String(block._id), startTime: block.startTime, durationMinutes: block.durationMinutes, reason: block.reason })
  }
  return { startDate, endDate, days: [...dayMap.values()] }
}

export async function listAdminServices() {
  return Service.find().sort({ displayOrder: 1, createdAt: -1 }).lean()
}

export async function createService(body) {
  const input = validateService(body)
  return Service.create(input)
}

export async function updateService(id, body) {
  assertId(id)
  const service = await Service.findByIdAndUpdate(id, validateService(body), { returnDocument: 'after', runValidators: true })
  if (!service) throw missing('Service not found.')
  return service
}

export async function deleteService(id) {
  assertId(id)
  const service = await Service.findByIdAndDelete(id)
  if (!service) throw missing('Service not found.')
  return { id: String(service._id), deleted: true }
}

export async function listAdminGallery() {
  return Gallery.find().sort({ displayOrder: 1, createdAt: -1 }).lean()
}

export async function createGalleryItem(body) {
  return Gallery.create(validateGallery(body))
}

export async function updateGalleryItem(id, body) {
  assertId(id)
  const previous = await Gallery.findById(id)
  if (!previous) throw missing('Gallery item not found.')
  const previousMediaUrl = previous.mediaUrl
  const previousStorageKey = previous.storageKey
  Object.assign(previous, validateGallery(body))
  if (previous.mediaUrl !== previousMediaUrl) previous.storageKey = ''
  await previous.save()
  return { item: previous, previousMediaUrl, previousStorageKey }
}

export async function deleteGalleryItem(id) {
  assertId(id)
  const item = await Gallery.findByIdAndDelete(id)
  if (!item) throw missing('Gallery item not found.')
  return { id: String(item._id), mediaUrl: item.mediaUrl, storageKey: item.storageKey, deleted: true }
}

export async function createUploadedImage(body, asset) {
  const input = validateGallery({ ...body, mediaType: 'image', mediaUrl: asset.url })
  return Gallery.create({ ...input, storageKey: asset.storageKey })
}

export async function listAdminContent() {
  return SiteContent.find().sort({ sectionIdentifier: 1 }).lean()
}

export async function createContent(body) {
  return SiteContent.create(validateContent(body))
}

export async function updateContent(id, body) {
  assertId(id)
  const content = await SiteContent.findByIdAndUpdate(id, validateContent(body), { returnDocument: 'after', runValidators: true })
  if (!content) throw missing('Website content section not found.')
  return content
}

export async function deleteContent(id) {
  assertId(id)
  const content = await SiteContent.findByIdAndDelete(id)
  if (!content) throw missing('Website content section not found.')
  return { id: String(content._id), deleted: true }
}

export async function listAdminTestimonials() {
  return Testimonial.find().sort({ createdAt: -1 }).lean()
}

export async function createTestimonial(body) {
  return Testimonial.create(validateTestimonial(body))
}

export async function updateTestimonial(id, body) {
  assertId(id)
  const testimonial = await Testimonial.findByIdAndUpdate(id, validateTestimonial(body), { returnDocument: 'after', runValidators: true })
  if (!testimonial) throw missing('Testimonial not found.')
  return testimonial
}

export async function deleteTestimonial(id) {
  assertId(id)
  const testimonial = await Testimonial.findByIdAndDelete(id)
  if (!testimonial) throw missing('Testimonial not found.')
  return { id: String(testimonial._id), deleted: true }
}

export function validateUploadedImageMetadata(body) {
  assertBody(body)
  allowFields(body, ['title', 'category', 'active', 'displayOrder'])
  return {
    title: requiredText(body.title, 'title', 160),
    category: optionalText(body.category, 'category', 100),
    active: parseBoolean(body.active, false),
    displayOrder: parseOrder(body.displayOrder),
  }
}

function validateService(body) {
  assertBody(body)
  allowFields(body, ['title', 'description', 'image', 'priceAmount', 'priceCurrency', 'active', 'displayOrder'])
  const image = optionalText(body.image, 'image', 2048)
  if (image && !HTTP_URL.test(image)) throw input('Service image must use HTTP or HTTPS.')
  let priceAmount = null
  if (body.priceAmount !== undefined && body.priceAmount !== null && body.priceAmount !== '') {
    priceAmount = Number(body.priceAmount)
    if (!Number.isFinite(priceAmount) || priceAmount < 0 || priceAmount > 100000000 || Math.round(priceAmount * 100) !== priceAmount * 100) {
      throw input('Price must be a non-negative amount with at most two decimal places.')
    }
  }
  if (body.priceCurrency !== undefined && body.priceCurrency !== 'INR') throw input('Only INR prices are currently supported.')
  return {
    title: requiredText(body.title, 'title', 140),
    description: requiredText(body.description, 'description', 2000),
    image,
    priceAmount,
    priceCurrency: 'INR',
    active: parseBoolean(body.active, true),
    displayOrder: parseOrder(body.displayOrder),
  }
}

function validateGallery(body) {
  assertBody(body)
  allowFields(body, ['title', 'mediaType', 'mediaUrl', 'youtubeUrl', 'category', 'active', 'displayOrder'])
  const mediaType = body.mediaType
  if (!['image', 'video'].includes(mediaType)) throw input('Media type must be image or video.')
  const mediaUrl = requiredText(body.mediaUrl, 'mediaUrl', 2048)
  if (mediaType === 'image' ? !(HTTP_URL.test(mediaUrl) || MANAGED_IMAGE.test(mediaUrl)) : !HTTP_URL.test(mediaUrl)) {
    throw input('Provide a valid media URL.')
  }
  const youtubeUrl = optionalText(body.youtubeUrl, 'youtubeUrl', 2048)
  if (youtubeUrl && !HTTP_URL.test(youtubeUrl)) throw input('YouTube URL must use HTTP or HTTPS.')
  return {
    title: requiredText(body.title, 'title', 160),
    mediaType,
    mediaUrl,
    youtubeUrl,
    category: optionalText(body.category, 'category', 100),
    active: parseBoolean(body.active, false),
    displayOrder: parseOrder(body.displayOrder),
  }
}

function validateContent(body) {
  assertBody(body)
  allowFields(body, ['sectionIdentifier', 'heading', 'description', 'imageUrl', 'additionalContent', 'active'])
  const sectionIdentifier = requiredText(body.sectionIdentifier, 'sectionIdentifier', 100).toLowerCase()
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(sectionIdentifier)) throw input('Section identifier may contain letters, numbers, hyphens and underscores.')
  const imageUrl = optionalText(body.imageUrl, 'imageUrl', 2048)
  if (imageUrl && !HTTP_URL.test(imageUrl)) throw input('Image URL must use HTTP or HTTPS.')
  const additionalContent = sanitizeAdditionalContent(body.additionalContent ?? {})
  if (Buffer.byteLength(JSON.stringify(additionalContent), 'utf8') > 8000) throw input('Additional content must be 8 KB or less.')
  validateStructuredContent(sectionIdentifier, additionalContent)
  return {
    sectionIdentifier,
    heading: requiredText(body.heading, 'heading', 200),
    description: optionalText(body.description, 'description', 4000),
    imageUrl,
    additionalContent,
    active: parseBoolean(body.active, true),
  }
}

function validateStructuredContent(section, content) {
  if (section === 'contact') {
    if (content.email !== undefined && content.email !== '' && (typeof content.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(content.email))) throw input('Contact email must be a valid email address.')
    if (content.phone !== undefined && content.phone !== '' && (typeof content.phone !== 'string' || !/^[+()\d\s.-]{7,25}$/.test(content.phone))) throw input('Contact phone is invalid.')
    if (content.serviceArea !== undefined && (typeof content.serviceArea !== 'string' || content.serviceArea.length > 200)) throw input('Service area must be a string up to 200 characters.')
  }
  if (section === 'social') {
    for (const [network, url] of Object.entries(content)) {
      if (!['instagram', 'facebook', 'youtube', 'tiktok', 'linkedin', 'x', 'website'].includes(network)) throw input(`Unsupported social link: ${network}.`)
      if (url !== '' && (typeof url !== 'string' || !HTTP_URL.test(url))) throw input(`${network} link must use HTTP or HTTPS.`)
    }
  }
}

function validateTestimonial(body) {
  assertBody(body)
  allowFields(body, ['customerName', 'review', 'rating', 'active'])
  const rating = Number(body.rating)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw input('Rating must be a whole number from 1 to 5.')
  return {
    customerName: requiredText(body.customerName, 'customerName', 120),
    review: requiredText(body.review, 'review', 3000),
    rating,
    active: parseBoolean(body.active, false),
  }
}

function sanitizeAdditionalContent(value, depth = 0) {
  if (depth > 4) throw input('Additional content is nested too deeply.')
  if (value === null || typeof value === 'boolean') return value
  if (typeof value === 'string') {
    if (value.length > 2000) throw input('Additional content values must be 2,000 characters or fewer.')
    return value
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw input('Additional content contains an invalid number.')
    return value
  }
  if (Array.isArray(value)) {
    if (value.length > 30) throw input('Additional content arrays can contain up to 30 items.')
    return value.map((item) => sanitizeAdditionalContent(item, depth + 1))
  }
  if (typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) throw input('Additional content must contain plain JSON values.')
  const entries = Object.entries(value)
  if (entries.length > 30) throw input('Additional content objects can contain up to 30 fields.')
  const safe = {}
  for (const [key, item] of entries) {
    if (!/^[A-Za-z][A-Za-z0-9_-]{0,49}$/.test(key) || ['__proto__', 'prototype', 'constructor'].includes(key)) throw input('Additional content contains an invalid field name.')
    safe[key] = sanitizeAdditionalContent(item, depth + 1)
  }
  return safe
}

function assertBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw input('Provide a valid JSON object.')
}

function allowFields(body, fields) {
  const allowed = new Set(fields)
  if (Object.keys(body).some((key) => !allowed.has(key))) throw input('Request contains unsupported fields.')
}

function requiredText(value, field, maxLength) {
  const text = optionalText(value, field, maxLength)
  if (!text) throw input(`${field} is required.`)
  return text
}

function optionalText(value, field, maxLength) {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') throw input(`${field} must be text.`)
  const text = value.trim()
  if (text.length > maxLength) throw input(`${field} must be ${maxLength} characters or fewer.`)
  return text
}

function parseBoolean(value, fallback) {
  if (value === undefined) return fallback
  if (typeof value === 'boolean') return value
  if (value === 'true') return true
  if (value === 'false') return false
  throw input('Active must be true or false.')
}

function parseOrder(value) {
  if (value === undefined || value === '') return 0
  const order = Number(value)
  if (!Number.isInteger(order) || order < 0 || order > 10000) throw input('Display order must be a whole number from 0 to 10,000.')
  return order
}

function assertId(id) {
  if (!mongoose.isValidObjectId(id)) {
    const error = new Error('Record ID is invalid.')
    error.code = 'INVALID_ID'
    throw error
  }
}

function missing(message) {
  const error = new Error(message)
  error.code = 'NOT_FOUND_RESOURCE'
  throw error
}

function input(message) {
  const error = new Error(message)
  error.code = 'INVALID_INPUT'
  return error
}

function todayInIndia() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date()).map(({ type, value }) => [type, value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}
