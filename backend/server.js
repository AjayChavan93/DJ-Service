import 'dotenv/config'
import mongoose from 'mongoose'
import app from './app.js'
import { connectDatabase } from './config/db.js'
import { getDataProvider } from './config/dataProvider.js'
import { getJwtSecret } from './config/jwt.js'
import { validateProductionConfig } from './config/production.js'

const port = Number(process.env.PORT || 5000)
const host = '0.0.0.0'
let reconnectTimer = null
let reconnectDelayMs = 5000
let shuttingDown = false

function scheduleMongoReconnect() {
  if (getDataProvider() !== 'mongodb' || shuttingDown || reconnectTimer) return

  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null
    if (mongoose.connection.readyState === 1 || shuttingDown) return

    try {
      await connectDatabase()
      reconnectDelayMs = 5000
      console.log('MongoDB reconnection succeeded.')
    } catch (error) {
      console.error('MongoDB reconnection failed:', error.name || 'Error', error.code || 'UNKNOWN_CODE')
      reconnectDelayMs = Math.min(reconnectDelayMs * 2, 60000)
      scheduleMongoReconnect()
    }
  }, reconnectDelayMs)

  reconnectTimer.unref?.()
}

mongoose.connection.on('disconnected', scheduleMongoReconnect)
mongoose.connection.on('connected', () => {
  if (reconnectTimer) clearTimeout(reconnectTimer)
  reconnectTimer = null
  reconnectDelayMs = 5000
})

async function startServer() {
  validateProductionConfig()
  const dataProvider = getDataProvider()

  if (dataProvider === 'mongodb') {
    getJwtSecret()
  }

  const server = app.listen(port, host, () => {
    console.log(`Backend server is listening on ${host}:${port}`)
  })

  async function shutDown(signal) {
    shuttingDown = true
    if (reconnectTimer) clearTimeout(reconnectTimer)
    reconnectTimer = null
    console.log(`${signal} received; closing the server.`)
    server.close(async () => {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect()
      }
      process.exit(0)
    })
  }

  process.once('SIGINT', () => shutDown('SIGINT'))
  process.once('SIGTERM', () => shutDown('SIGTERM'))

  if (dataProvider === 'mongodb') {
    try {
      await connectDatabase()
      console.log('MongoDB connection is ready.')
    } catch (error) {
      // Do not log connection strings or server-selection messages.
      console.error('MongoDB connection failed; MongoDB-backed routes will return 503.', error.name, error.code || 'UNKNOWN_CODE')
      scheduleMongoReconnect()
    }
  } else {
    console.log('Mock data provider active; MongoDB remains disconnected.')
  }
}

startServer()
