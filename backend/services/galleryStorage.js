import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PassThrough } from 'node:stream'
import { v2 as cloudinary } from 'cloudinary'

const uploadDirectory = fileURLToPath(new URL('../uploads/gallery/', import.meta.url))
const managedLocalUrl = /^\/uploads\/gallery\/([A-Za-z0-9_-]+\.(?:jpe?g|png|webp))$/i
let configuredCloudinary = false

export function getGalleryStorageProvider() {
  const provider = (process.env.GALLERY_STORAGE_PROVIDER || 'local').trim().toLowerCase()
  if (!['local', 'cloudinary'].includes(provider)) throw new Error('GALLERY_STORAGE_PROVIDER must be local or cloudinary.')
  return provider
}

export async function storeGalleryImage(buffer, declaredMimeType, { allowDevelopmentFallback = true } = {}) {
  const fileType = detectImageType(buffer)
  if (!fileType || fileType.mime !== declaredMimeType) {
    const error = new Error('The uploaded file does not match a supported image format.')
    error.code = 'INVALID_INPUT'
    throw error
  }

  if (getGalleryStorageProvider() === 'cloudinary') {
    try {
      return await storeInCloudinary(buffer, fileType)
    } catch (error) {
      const canFallback = allowDevelopmentFallback
        && process.env.NODE_ENV !== 'production'
        && (error.code === 'STORAGE_NOT_CONFIGURED' || (error.code === 'CLOUD_STORAGE_FAILED' && error.http_code === 403))
      if (!canFallback) throw error
      console.warn('Cloudinary rejected the gallery upload; using local development storage for this image.')
      return storeLocally(buffer, fileType, 'local-development')
    }
  }

  return storeLocally(buffer, fileType, 'local')
}

async function storeLocally(buffer, fileType, provider) {
  await mkdir(uploadDirectory, { recursive: true })
  const filename = `${randomUUID()}.${fileType.extension}`
  const absolutePath = path.resolve(uploadDirectory, filename)
  if (path.dirname(absolutePath) !== path.resolve(uploadDirectory)) throw new Error('Invalid upload path.')
  await writeFile(absolutePath, buffer, { flag: 'wx' })
  return { url: `/uploads/gallery/${filename}`, storageKey: `local:${filename}`, provider }
}

export async function deleteManagedGalleryImage(mediaUrl, storageKey = '') {
  if (typeof storageKey === 'string' && storageKey.startsWith('cloudinary:')) {
    const publicId = storageKey.slice('cloudinary:'.length)
    if (!/^[A-Za-z0-9_/-]{1,400}$/.test(publicId)) throw new Error('Invalid Cloudinary asset key.')
    configureCloudinary()
    let result
    try {
      result = await cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true })
    } catch (error) {
      throw storageFailure(error, 'delete')
    }
    if (!['ok', 'not found'].includes(result.result)) throw new Error('Cloudinary did not confirm asset deletion.')
    return
  }

  const match = typeof mediaUrl === 'string' ? managedLocalUrl.exec(mediaUrl) : null
  if (!match) return
  const absolutePath = path.resolve(uploadDirectory, match[1])
  if (path.dirname(absolutePath) !== path.resolve(uploadDirectory)) throw new Error('Invalid managed media path.')
  try {
    await unlink(absolutePath)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

async function storeInCloudinary(buffer, fileType) {
  configureCloudinary()
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream({
      resource_type: 'image',
      folder: 'dj-band/gallery',
      public_id: randomUUID(),
      overwrite: false,
      format: fileType.extension === 'jpg' ? 'jpg' : fileType.extension,
    }, (error, result) => {
      if (error) reject(storageFailure(error, 'upload'))
    else resolve({ url: result.secure_url, storageKey: `cloudinary:${result.public_id}`, provider: 'cloudinary' })
    })
    const source = new PassThrough()
    source.pipe(uploadStream)
    source.end(buffer)
  })
}

function storageFailure(cause, operation) {
  const error = new Error(`Cloud gallery storage could not complete the ${operation} request.`)
  error.code = 'CLOUD_STORAGE_FAILED'
  if (cause.http_code) error.http_code = cause.http_code
  return error
}

function configureCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET
  if (!cloudName || !apiKey || !apiSecret) {
    const error = new Error('Cloud gallery storage requires CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET on the backend.')
    error.code = 'STORAGE_NOT_CONFIGURED'
    throw error
  }
  if (!configuredCloudinary) {
    cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true })
    configuredCloudinary = true
  }
}

function detectImageType(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return { mime: 'image/jpeg', extension: 'jpg' }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', extension: 'png' }
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return { mime: 'image/webp', extension: 'webp' }
  return null
}
