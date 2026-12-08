import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { fileURLToPath } from 'node:url'
import healthRoutes from './routes/healthRoutes.js'
import publicRoutes from './routes/publicRoutes.js'
import authRoutes from './routes/authRoutes.js'
import adminRoutes from './routes/adminRoutes.js'
import adminContentRoutes from './routes/adminContentRoutes.js'
import bookingRoutes from './routes/bookingRoutes.js'
import availabilityRoutes from './routes/availabilityRoutes.js'
import whatsappWebhookRoutes from './routes/whatsappWebhookRoutes.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'
import { getClientOrigin } from './config/clientOrigin.js'

const app = express()
const clientUrl = getClientOrigin()
const galleryUploadDirectory = fileURLToPath(new URL('./uploads/gallery/', import.meta.url))

app.disable('x-powered-by')
app.set('trust proxy', process.env.NODE_ENV === 'production' ? 1 : false)
app.use(helmet())
app.use(cors({
  origin: clientUrl,
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type'],
}))
app.use('/api/webhooks/whatsapp', express.raw({ type: 'application/json', limit: '100kb' }), whatsappWebhookRoutes)
app.use(express.json({ limit: '10kb' }))
app.use('/uploads/gallery', express.static(galleryUploadDirectory, { dotfiles: 'deny', index: false, fallthrough: false, maxAge: '1d' }))

app.use('/api', healthRoutes)
app.use('/api', publicRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/bookings', bookingRoutes)
app.use('/api/availability', availabilityRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/admin', adminContentRoutes)
app.use(notFound)
app.use(errorHandler)

export default app
