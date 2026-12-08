import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { getMyBookings, submitBooking } from '../controllers/bookingController.js'
import { authenticate, optionalAuthenticate } from '../middleware/authenticate.js'
import { requireMongoDatabase } from '../middleware/requireMongoDatabase.js'

const router = Router()
const bookingRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: process.env.NODE_ENV === 'production' ? 20 : 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many booking requests. Try again later.' } },
})

router.use(requireMongoDatabase)
router.post('/', bookingRateLimit, optionalAuthenticate, submitBooking)
router.get('/mine', authenticate, getMyBookings)

export default router
