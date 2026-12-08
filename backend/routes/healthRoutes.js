import { Router } from 'express'
import mongoose from 'mongoose'
import { getDataProvider } from '../config/dataProvider.js'

const router = Router()

router.get('/health', (_request, response) => {
  const dataProvider = getDataProvider()
  const connected = dataProvider === 'mongodb' && mongoose.connection.readyState === 1
  const healthy = dataProvider === 'mock' || connected

  response.status(healthy ? 200 : 503).json({
    success: healthy,
    data: {
      backend: 'ok',
      database: connected ? 'connected' : 'disconnected',
      dataProvider,
    },
  })
})

export default router
