import { getClientOrigin } from './clientOrigin.js'
import { getDataProvider } from './dataProvider.js'
import { getJwtSecret } from './jwt.js'
import { getGalleryStorageProvider } from '../services/galleryStorage.js'

export function validateProductionConfig() {
  if (process.env.NODE_ENV !== 'production') return

  if (getDataProvider() !== 'mongodb') throw new Error('DATA_PROVIDER=mongodb is required in production.')
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required in production.')
  getClientOrigin()
  getJwtSecret()

  if (getGalleryStorageProvider() !== 'cloudinary') {
    throw new Error('GALLERY_STORAGE_PROVIDER=cloudinary is required for persistent production uploads.')
  }
  for (const key of ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) {
    if (!process.env[key]) throw new Error(`${key} is required for production gallery storage.`)
  }
}
