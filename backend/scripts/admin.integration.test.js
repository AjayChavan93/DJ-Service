import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import { access, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import jwt from 'jsonwebtoken'
import Customer from '../models/Customer.js'
import Booking from '../models/Booking.js'
import Service from '../models/Service.js'
import Gallery from '../models/Gallery.js'
import SiteContent from '../models/SiteContent.js'
import Testimonial from '../models/Testimonial.js'
import { connectDatabase } from '../config/db.js'
import { JWT_AUDIENCE, JWT_ISSUER } from '../config/jwt.js'
import { filterAdminBookings } from '../../frontend/src/services/adminBookingSearch.js'
import { adminApi } from '../../frontend/src/services/adminApi.js'
import { storeGalleryImage } from '../services/galleryStorage.js'
import { deleteManagedGalleryImage, getGalleryStorageProvider } from '../services/galleryStorage.js'
import { v2 as cloudinary } from 'cloudinary'

const API = 'http://localhost:5000'
const ORIGIN = process.env.CLIENT_URL || 'http://localhost:5173'
const tag = randomUUID()
const ids = { bookings: [], services: [], gallery: [], content: [], testimonials: [] }
const cloudStorageKeys = []
const passed = []

function assert(condition, message) { if (!condition) throw new Error(message) }
async function request(path, { method = 'GET', body, cookie, formData } = {}) {
  const headers = { Origin: ORIGIN }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (cookie) headers.Cookie = cookie
  const response = await fetch(`${API}${path}`, { method, headers, body: formData || (body === undefined ? undefined : JSON.stringify(body)) })
  return { response, data: await response.json().catch(() => ({})) }
}
async function expect(label, path, options, status) {
  const result = await request(path, options)
  assert(result.response.status === status, `${label}: expected ${status}, got ${result.response.status} (${result.data.error?.code || 'no error code'}).`)
  passed.push(label)
  return result.data.data
}
async function createSession() {
  const admin = await Customer.findOne({ role: 'admin' }).select('+tokenVersion')
  assert(admin, 'Provision an administrator before running this test.')
  const token = jwt.sign({ ver: admin.tokenVersion ?? 0 }, process.env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256', subject: admin.id, issuer: JWT_ISSUER, audience: JWT_AUDIENCE, expiresIn: '10m',
  })
  return `dj_access_token=${token}`
}

let cookie = ''
try {
  await connectDatabase()
  const health = await expect('health-mongodb-connected', '/api/health', {}, 200)
  assert(health.database === 'connected' && health.dataProvider === 'mongodb', 'Health should report MongoDB connected and mongodb provider active.')
  cookie = await createSession()
  const cloudEnv = Object.fromEntries(['GALLERY_STORAGE_PROVIDER','CLOUDINARY_CLOUD_NAME','CLOUDINARY_API_KEY','CLOUDINARY_API_SECRET'].map((key) => [key, process.env[key]]))
  process.env.GALLERY_STORAGE_PROVIDER = 'cloudinary'
  delete process.env.CLOUDINARY_CLOUD_NAME
  delete process.env.CLOUDINARY_API_KEY
  delete process.env.CLOUDINARY_API_SECRET
  let cloudConfigError
  try { await storeGalleryImage(Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'), 'image/png', { allowDevelopmentFallback: false }) } catch (error) { cloudConfigError = error }
  for (const [key, value] of Object.entries(cloudEnv)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  assert(cloudConfigError?.code === 'STORAGE_NOT_CONFIGURED', 'Cloud storage must fail closed when backend credentials are missing.')
  passed.push('cloud-storage-fails-closed-without-credentials')
  const unauthorized = [
    ['GET','/api/admin/dashboard'], ['GET','/api/admin/dashboard/availability?startDate=2099-04-01&endDate=2099-04-30'],
    ['GET','/api/admin/bookings'], ['GET','/api/admin/bookings/507f1f77bcf86cd799439011'],
    ['PATCH','/api/admin/bookings/507f1f77bcf86cd799439011/confirm'], ['PATCH','/api/admin/bookings/507f1f77bcf86cd799439011/reject'],
    ['PATCH','/api/admin/bookings/507f1f77bcf86cd799439011/cancel'], ['PATCH','/api/admin/bookings/507f1f77bcf86cd799439011/reschedule'],
    ['GET','/api/admin/availability/blocks?startDate=2099-04-01&endDate=2099-04-30'], ['POST','/api/admin/availability/blocks'],
    ['DELETE','/api/admin/availability/blocks/507f1f77bcf86cd799439011'],
    ['GET','/api/admin/services'], ['POST','/api/admin/services'], ['PATCH','/api/admin/services/507f1f77bcf86cd799439011'], ['DELETE','/api/admin/services/507f1f77bcf86cd799439011'],
    ['GET','/api/admin/gallery'], ['POST','/api/admin/gallery'], ['POST','/api/admin/gallery/upload'], ['PATCH','/api/admin/gallery/507f1f77bcf86cd799439011'], ['DELETE','/api/admin/gallery/507f1f77bcf86cd799439011'],
    ['GET','/api/admin/content'], ['POST','/api/admin/content'], ['PATCH','/api/admin/content/507f1f77bcf86cd799439011'], ['DELETE','/api/admin/content/507f1f77bcf86cd799439011'],
    ['GET','/api/admin/testimonials'], ['POST','/api/admin/testimonials'], ['PATCH','/api/admin/testimonials/507f1f77bcf86cd799439011'], ['DELETE','/api/admin/testimonials/507f1f77bcf86cd799439011'],
  ]
  for (const [method, path] of unauthorized) await expect(`unauthorized-${method}-${path.split('?')[0].split('/').slice(3).join('-')}`, path, { method, body: method === 'GET' || method === 'DELETE' ? undefined : {} }, 401)
  const nativeFetch = globalThis.fetch
  globalThis.fetch = (input, options = {}) => {
    const headers = new Headers(options.headers)
    headers.set('Cookie', cookie)
    return nativeFetch(input, { ...options, headers })
  }

  const clientOverview = await adminApi.overview()
  assert(Number.isInteger(clientOverview.totalBookings), 'Frontend adminApi should parse the dashboard response.')
  passed.push('frontend-adminApi-overview')
  const before = await expect('overview-baseline', '/api/admin/dashboard', { cookie }, 200)
  const eventDate = new Date('2099-04-15T00:00:00.000Z')
  const fixtureBookings = await Booking.create([
    { customerName: `Search Fixture ${tag}`, phone: '+919876543210', email: `phase6-${tag}@example.test`, eventType: `Searchable Baraat ${tag}`, eventDate, eventTime: '18:00', durationMinutes: 60, eventLocation: 'Temporary test venue', additionalMessage: '', status: 'pending' },
    { customerName: `Calendar Fixture ${tag}`, phone: '+919876543211', email: `phase6-confirmed-${tag}@example.test`, eventType: `Confirmed Calendar ${tag}`, eventDate: new Date('2099-04-16T00:00:00.000Z'), eventTime: '19:00', durationMinutes: 90, eventLocation: 'Temporary test venue', additionalMessage: '', status: 'confirmed' },
  ])
  ids.bookings.push(...fixtureBookings.map((booking) => booking._id))
  const overview = await expect('overview-statistics', '/api/admin/dashboard', { cookie }, 200)
  assert(overview.totalBookings === before.totalBookings + 2, 'Total booking count should include the two test bookings.')
  assert(overview.pendingBookings === before.pendingBookings + 1, 'Pending count should include the test request.')
  assert(overview.confirmedBookings === before.confirmedBookings + 1, 'Confirmed count should include the test event.')
  assert(overview.upcomingEvents.some((event) => event.eventType === `Confirmed Calendar ${tag}`), 'Overview should list the upcoming confirmed test event.')
  const bookingList = await expect('booking-list-for-search', '/api/admin/bookings', { cookie }, 200)
  assert(filterAdminBookings(bookingList.bookings, tag).length === 2, 'Frontend booking search should find both test records by unique text.')
  assert(filterAdminBookings(bookingList.bookings, 'no-such-booking-query').length === 0, 'Frontend booking search should return no unmatched records.')
  passed.push('booking-search')
  const calendar = await expect('availability-calendar', '/api/admin/dashboard/availability?startDate=2099-04-01&endDate=2099-04-30', { cookie }, 200)
  assert(calendar.days.some((day) => day.date === '2099-04-16' && day.confirmedBookings.some((booking) => booking.eventType === `Confirmed Calendar ${tag}`)), 'Calendar should show the confirmed test event on its date.')
  const clientCalendar = await adminApi.calendar('2099-04-01', '2099-04-30')
  assert(clientCalendar.days.length === calendar.days.length, 'Frontend adminApi should parse the calendar response.')
  passed.push('frontend-adminApi-calendar')
  for (const [type, key] of [['services','services'],['gallery','items'],['content','sections'],['testimonials','testimonials']]) {
    const collection = await adminApi.list(type)
    assert(Array.isArray(collection[key]), `Frontend adminApi should load ${type}.`)
  }
  passed.push('frontend-adminApi-content-lists')

  let data = await adminApi.create('services', { title: `Demo service ${tag}`, description: 'Temporary integration fixture', priceAmount: 1250, active: true })
  passed.push('frontend-adminApi-service-create')
  let service = data.service; ids.services.push(service.id)
  assert(service.priceAmount === 1250 && service.priceCurrency === 'INR', 'Service price should be returned in INR.')
  await expect('service-validation', '/api/admin/services', { method: 'POST', cookie, body: { title: '', description: 'Invalid' } }, 400)
  data = await adminApi.update('services', service.id, { title: `Updated ${tag}`, description: 'Updated fixture', priceAmount: null, active: false })
  passed.push('frontend-adminApi-service-update')
  assert(data.service.active === false, 'Service update should support hiding a record.')
  data = await expect('service-list', '/api/admin/services', { cookie }, 200)
  assert(data.services.some((item) => item.id === service.id), 'Admin service list should include created record.')
  await adminApi.remove('services', service.id); passed.push('frontend-adminApi-service-delete'); ids.services = []

  data = await adminApi.create('gallery', { title: `Demo video ${tag}`, mediaType: 'video', mediaUrl: 'https://example.test/video.mp4', youtubeUrl: 'https://www.youtube.com/watch?v=12345678901', category: 'Integration' })
  passed.push('frontend-adminApi-gallery-create')
  const video = data.item; ids.gallery.push(video.id)
  assert(video.active === false, 'New gallery records must remain hidden until an admin publishes them.')
  data = await expect('gallery-list', '/api/admin/gallery', { cookie }, 200)
  assert(data.items.some((item) => item.id === video.id), 'Gallery list should include the video fixture.')
  data = await adminApi.update('gallery', video.id, { title: `Updated ${tag}`, mediaType: 'video', mediaUrl: 'https://example.test/video.mp4', youtubeUrl: '', category: 'Baraat', active: true, displayOrder: 1 })
  passed.push('frontend-adminApi-gallery-update')
  assert(data.item.category === 'Baraat', 'Gallery category should update.')
  await expect('gallery-invalid-url', '/api/admin/gallery', { method: 'POST', cookie, body: { title: 'bad', mediaType: 'image', mediaUrl: 'javascript:alert(1)' } }, 400)
  await adminApi.remove('gallery', video.id); passed.push('frontend-adminApi-gallery-delete'); ids.gallery = []

  const formData = new FormData()
  const sampleImage = await readFile(new URL('../../frontend/src/assets/dj-truck-concept.webp', import.meta.url))
  formData.append('image', new Blob([sampleImage], { type: 'image/webp' }), 'phase6-storage-test.webp')
  formData.append('title', `Uploaded fixture ${tag}`); formData.append('category', 'Temporary test')
  const uploadResult = await adminApi.uploadImage(formData)
  data = { item: uploadResult.item }
  passed.push('frontend-adminApi-gallery-upload')
  const uploaded = data.item; ids.gallery.push(uploaded.id)
  assert(uploaded.active === false, 'Newly uploaded photos must remain hidden until an admin publishes them.')
  const storageProvider = uploadResult.storageProvider || getGalleryStorageProvider()
  if (storageProvider === 'cloudinary') {
    assert(uploaded.mediaUrl.startsWith('https://res.cloudinary.com/'), 'Cloud uploads should return the HTTPS Cloudinary delivery URL.')
    const storedGalleryItem = await Gallery.findById(uploaded.id).select('+storageKey')
    assert(storedGalleryItem?.storageKey.startsWith('cloudinary:'), 'Cloudinary provider key should be stored only in MongoDB.')
    cloudStorageKeys.push(storedGalleryItem.storageKey)
    cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET, secure: true })
  } else {
    assert(uploaded.mediaUrl.startsWith('/uploads/gallery/'), 'Local uploads should return the managed media path.')
  }
  assert(!('storageKey' in uploaded), 'Storage provider internals must not be returned by the admin API.')
  let localImagePath
  if (storageProvider === 'local') {
    localImagePath = fileURLToPath(new URL(`../uploads/gallery/${uploaded.mediaUrl.split('/').at(-1)}`, import.meta.url))
    await access(localImagePath)
  }
  await expect('gallery-upload-delete', `/api/admin/gallery/${uploaded.id}`, { method: 'DELETE', cookie }, 200)
  if (storageProvider === 'cloudinary') {
    const publicId = cloudStorageKeys.at(-1).slice('cloudinary:'.length)
    let missingOnCloud = false
    try { await cloudinary.api.resource(publicId, { resource_type: 'image' }) } catch (error) { missingOnCloud = (error.http_code ?? error.error?.http_code) === 404 }
    assert(missingOnCloud, 'Deleting a gallery item should remove its Cloudinary asset.')
    passed.push('cloudinary-upload-delete-persistence')
  } else {
    let removed = false
    try { await access(localImagePath) } catch (error) { removed = error.code === 'ENOENT' }
    assert(removed, 'Deleting a local gallery item should remove its stored image file.')
    passed.push(storageProvider === 'local-development' ? 'development-fallback-upload-delete-persistence' : 'local-upload-delete-persistence')
  }
  ids.gallery = []

  data = await adminApi.create('content', { sectionIdentifier: `phase6-${tag.slice(0, 8)}`, heading: 'Demo contact', description: 'Temporary integration fixture', additionalContent: { phone: '+919876543210', email: 'demo@example.test', serviceArea: 'Demo area' } })
  passed.push('frontend-adminApi-content-create')
  const content = data.section; ids.content.push(content.id)
  data = await adminApi.update('content', content.id, { sectionIdentifier: content.sectionIdentifier, heading: 'Updated demo contact', description: '', imageUrl: '', additionalContent: { phone: '', email: '', serviceArea: '' }, active: false })
  passed.push('frontend-adminApi-content-update')
  assert(data.section.active === false, 'Content section should be hideable.')
  data = await expect('content-list', '/api/admin/content', { cookie }, 200)
  assert(data.sections.some((section) => section.id === content.id), 'Content list should include the created section.')
  await expect('content-validation', '/api/admin/content', { method: 'POST', cookie, body: { sectionIdentifier: 'social', heading: 'Social', additionalContent: { instagram: 'javascript:bad' } } }, 400)
  await adminApi.remove('content', content.id); passed.push('frontend-adminApi-content-delete'); ids.content = []

  data = await adminApi.create('testimonials', { customerName: `Demo reviewer ${tag}`, review: 'Temporary demo review, not a real customer statement.', rating: 5 })
  passed.push('frontend-adminApi-testimonial-create')
  const testimonial = data.testimonial; ids.testimonials.push(testimonial.id)
  assert(testimonial.active === false, 'Testimonials must default to unpublished.')
  data = await adminApi.update('testimonials', testimonial.id, { customerName: `Demo reviewer ${tag}`, review: 'Temporary demo review, not a real customer statement.', rating: 4, active: true })
  passed.push('frontend-adminApi-testimonial-update')
  assert(data.testimonial.active === true, 'Admin should be able to publish verified testimonial content.')
  await expect('testimonial-list', '/api/admin/testimonials', { cookie }, 200)
  await adminApi.remove('testimonials', testimonial.id); passed.push('frontend-adminApi-testimonial-delete'); ids.testimonials = []

  console.log(`Phase 6 admin integration passed: ${passed.join(', ')}`)
} catch (error) {
  let message = String(error.message || 'Unknown test failure')
  for (const secret of [process.env.MONGODB_URI, process.env.JWT_ACCESS_SECRET, process.env.CLOUDINARY_API_KEY, process.env.CLOUDINARY_API_SECRET]) {
    if (secret) message = message.split(secret).join('[redacted]')
  }
  console.error(`Phase 6 admin integration failed (${error.name || 'Error'}${error.code ? `, ${error.code}` : ''}): ${message.slice(0, 400)}`)
  process.exitCode = 1
} finally {
  for (const storageKey of cloudStorageKeys) {
    try { await deleteManagedGalleryImage('', storageKey) } catch { /* Preserve test failure while attempting fixture cleanup. */ }
  }
  if (ids.bookings.length) await Booking.deleteMany({ _id: { $in: ids.bookings } })
  if (ids.services.length) await Service.deleteMany({ _id: { $in: ids.services } })
  if (ids.gallery.length) {
    const records = await Gallery.find({ _id: { $in: ids.gallery } }).select('mediaUrl').lean()
    await Gallery.deleteMany({ _id: { $in: ids.gallery } })
    const { deleteManagedGalleryImage } = await import('../services/galleryStorage.js')
    await Promise.all(records.map((record) => deleteManagedGalleryImage(record.mediaUrl)))
  }
  if (ids.content.length) await SiteContent.deleteMany({ _id: { $in: ids.content } })
  if (ids.testimonials.length) await Testimonial.deleteMany({ _id: { $in: ids.testimonials } })
  const mongoose = await import('mongoose')
  await mongoose.default.disconnect()
}
