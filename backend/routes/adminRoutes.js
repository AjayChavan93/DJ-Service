import { Router } from 'express'
import { getAdminAvailability, getAdminDashboard } from '../controllers/adminController.js'
import {
  addAvailabilityBlock,
  approveBooking,
  cancelAdminBooking,
  declineBooking,
  getAvailabilityBlocks,
  getBookingDetails,
  getBookings,
  removeAvailabilityBlock,
  rescheduleAdminBooking,
} from '../controllers/bookingController.js'
import { authenticate } from '../middleware/authenticate.js'
import { requireAdmin } from '../middleware/requireAdmin.js'
import { requireMongoDatabase } from '../middleware/requireMongoDatabase.js'

const router = Router()
router.use(requireMongoDatabase, authenticate, requireAdmin)
router.get('/dashboard', getAdminDashboard)
router.get('/dashboard/availability', getAdminAvailability)
router.get('/bookings', getBookings)
router.get('/bookings/:id', getBookingDetails)
router.patch('/bookings/:id/confirm', approveBooking)
router.patch('/bookings/:id/reject', declineBooking)
router.patch('/bookings/:id/cancel', cancelAdminBooking)
router.patch('/bookings/:id/reschedule', rescheduleAdminBooking)
router.get('/availability/blocks', getAvailabilityBlocks)
router.post('/availability/blocks', addAvailabilityBlock)
router.delete('/availability/blocks/:id', removeAvailabilityBlock)

export default router
