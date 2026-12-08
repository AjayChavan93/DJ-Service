
import mongoose from 'mongoose'
import dns from 'node:dns'

export async function connectDatabase() {
  const mongoUri = process.env.MONGODB_URI

  if (!mongoUri) {
    throw new Error('MONGODB_URI is not configured.')
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection
  }

  const configuredDnsServers = (process.env.MONGODB_DNS_SERVERS || '')
    .split(',').map((server) => server.trim()).filter(Boolean)
  if (configuredDnsServers.length) {
    dns.setServers(configuredDnsServers)
  } else if (process.env.NODE_ENV !== 'production') {
    // Keep the local development workaround out of Render's production DNS path.
    dns.setServers(['8.8.8.8', '8.8.4.4'])
  }

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 15000,
      connectTimeoutMS: 10000
    })

    console.log('MongoDB connected successfully')
    return mongoose.connection
  } catch (error) {
    // Avoid logging the full Mongoose error, which may contain connection details.
    console.error('MongoDB connection failed:', error.name || 'Error', error.code || 'UNKNOWN_CODE')
    throw error
  }
}
