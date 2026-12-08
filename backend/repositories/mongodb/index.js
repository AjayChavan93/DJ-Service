import Booking from '../../models/Booking.js'
import Customer from '../../models/Customer.js'
import Gallery from '../../models/Gallery.js'
import Service from '../../models/Service.js'
import SiteContent from '../../models/SiteContent.js'
import Testimonial from '../../models/Testimonial.js'

export default {
  provider: 'mongodb',
  async listServices() {
    return Service.find({ active: true }).select('title description image priceAmount priceCurrency displayOrder').sort({ displayOrder: 1, createdAt: -1 }).lean()
  },
  async listGallery() {
    return Gallery.find({ active: true }).select('title mediaType mediaUrl youtubeUrl category displayOrder').sort({ displayOrder: 1, createdAt: -1 }).lean()
  },
  async listTestimonials() {
    return Testimonial.find({ active: true }).select('customerName review rating').sort({ createdAt: -1 }).lean()
  },
  async listSiteContent() {
    return SiteContent.find({ active: true }).select('sectionIdentifier heading description imageUrl additionalContent').sort({ sectionIdentifier: 1 }).lean()
  },
  async listCustomers() {
    return Customer.find().select('name email phone createdAt').sort({ createdAt: -1 }).lean()
  },
  async listBookings() {
    return Booking.find().select('customer customerName phone email eventType eventDate eventTime eventLocation additionalMessage status createdAt').sort({ createdAt: -1 }).lean()
  },
}
