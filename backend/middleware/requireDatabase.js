import mongoose from 'mongoose'
import { getDataProvider } from '../config/dataProvider.js'

export function requireDatabase(_request, _response, next) {
  if (getDataProvider() === 'mock') {
    return next()
  }

  if (mongoose.connection.readyState !== 1) {
    const error = new Error('Database connection is not available.')
    error.code = 'DATABASE_UNAVAILABLE'
    return next(error)
  }

  return next()
}
