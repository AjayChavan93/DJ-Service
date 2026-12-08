import bookings from './data/bookings.js'
import customers from './data/customers.js'
import gallery from './data/gallery.js'
import services from './data/services.js'
import siteContent from './data/siteContent.js'
import testimonials from './data/testimonials.js'

function copySorted(records, sortField = 'displayOrder') {
  return records
    .filter((record) => record.active !== false)
    .slice()
    .sort((first, second) => {
      const left = first[sortField] ?? ''
      const right = second[sortField] ?? ''
      return typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right))
    })
    .map((record) => structuredClone(record))
}

export default {
  provider: 'mock',
  async listServices() { return copySorted(services) },
  async listGallery() { return copySorted(gallery) },
  async listTestimonials() { return copySorted(testimonials, 'createdAt') },
  async listSiteContent() { return copySorted(siteContent, 'sectionIdentifier') },
  async listCustomers() { return customers.map((record) => structuredClone(record)) },
  async listBookings() { return bookings.map((record) => structuredClone(record)) },
}
