import { Router } from 'express'
import { getPublicAvailability } from '../controllers/availabilityController.js'
import { requireMongoDatabase } from '../middleware/requireMongoDatabase.js'

const router = Router()
router.get('/', requireMongoDatabase, getPublicAvailability)

export default router
