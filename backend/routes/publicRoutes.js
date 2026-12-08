import { Router } from 'express'
import { getGallery, getServices, getSiteContent, getTestimonials } from '../controllers/publicController.js'
import { requireDatabase } from '../middleware/requireDatabase.js'

const router = Router()

router.get('/services', requireDatabase, getServices)
router.get('/gallery', requireDatabase, getGallery)
router.get('/testimonials', requireDatabase, getTestimonials)
router.get('/content', requireDatabase, getSiteContent)

export default router
