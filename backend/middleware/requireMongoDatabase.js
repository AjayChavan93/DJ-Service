import mongoose from 'mongoose'
import { getDataProvider } from '../config/dataProvider.js'

export function requireMongoDatabase(_request, _response, next) {
  if (getDataProvider() !== 'mongodb' || mongoose.connection.readyState !== 1) {
    const error = new Error('MongoDB-backed functionality is temporarily unavailable.')
    error.code = 'DATABASE_UNAVAILABLE'
    return next(error)
  }
  return next()
}
