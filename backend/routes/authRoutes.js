import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { currentUser, login, logout, register } from '../controllers/authController.js'
import { authenticate } from '../middleware/authenticate.js'
import { requireMongoDatabase } from '../middleware/requireMongoDatabase.js'
import { requireSameOrigin } from '../middleware/sameOrigin.js'

const router = Router()
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, error: { code: 'TOO_MANY_ATTEMPTS', message: 'Too many authentication attempts. Try again later.' } },
})

router.use(requireMongoDatabase)
router.post('/register', requireSameOrigin, authRateLimit, register)
router.post('/login', requireSameOrigin, authRateLimit, login)
router.post('/logout', requireSameOrigin, logout)
router.get('/me', authenticate, currentUser)

export default router
