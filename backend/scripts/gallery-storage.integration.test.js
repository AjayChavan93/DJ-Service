import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { v2 as cloudinary } from 'cloudinary'
import { deleteManagedGalleryImage, getGalleryStorageProvider, storeGalleryImage } from '../services/galleryStorage.js'

let uploadedAsset
let removed = false
try {
  if (getGalleryStorageProvider() !== 'cloudinary') throw new Error('Set GALLERY_STORAGE_PROVIDER=cloudinary before running this check.')
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  })
  await cloudinary.api.ping()
  console.log('Cloudinary authenticated API ping passed.')
  const image = await readFile(new URL('../../frontend/src/assets/dj-truck-concept.webp', import.meta.url))
  uploadedAsset = await storeGalleryImage(image, 'image/webp', { allowDevelopmentFallback: false })
  if (!uploadedAsset.url.startsWith('https://res.cloudinary.com/') || !uploadedAsset.storageKey.startsWith('cloudinary:')) {
    throw new Error('The storage provider returned an unexpected asset reference.')
  }

  const publicId = uploadedAsset.storageKey.slice('cloudinary:'.length)
  const persisted = await cloudinary.api.resource(publicId, { resource_type: 'image' })
  if (persisted.secure_url !== uploadedAsset.url) throw new Error('Cloudinary did not return the uploaded asset.')

  await deleteManagedGalleryImage(uploadedAsset.url, uploadedAsset.storageKey)
  removed = true
  try {
    const remaining = await cloudinary.api.resource(publicId, { resource_type: 'image' })
    if (remaining) throw new Error('Cloudinary still lists the deleted asset.')
  } catch (error) {
    if ((error.http_code ?? error.error?.http_code) !== 404) throw error
  }
  console.log('Cloudinary upload, persistence lookup, and deletion passed. Asset URL and credentials suppressed.')
} catch (error) {
  let detail = String(error.error?.message || error.message || 'Unknown provider error')
  for (const secret of [process.env.CLOUDINARY_CLOUD_NAME, process.env.CLOUDINARY_API_KEY, process.env.CLOUDINARY_API_SECRET]) {
    if (secret) detail = detail.split(secret).join('[redacted]')
  }
  console.error(`Cloudinary storage integration failed (${error.name || 'Error'}${error.http_code ? `, HTTP ${error.http_code}` : ''}): ${detail.slice(0, 300)}`)
  process.exitCode = 1
} finally {
  if (uploadedAsset && !removed) {
    try {
      await deleteManagedGalleryImage(uploadedAsset.url, uploadedAsset.storageKey)
      console.log('Temporary Cloudinary asset cleanup completed.')
    } catch {
      console.error('Temporary Cloudinary asset cleanup could not be confirmed; check the Cloudinary Media Library.')
    }
  }
}
