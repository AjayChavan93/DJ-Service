import {
  createContent,
  createGalleryItem,
  createService,
  createTestimonial,
  createUploadedImage,
  deleteContent,
  deleteGalleryItem,
  deleteService,
  deleteTestimonial,
  listAdminContent,
  listAdminGallery,
  listAdminServices,
  listAdminTestimonials,
  updateContent,
  updateGalleryItem,
  updateService,
  updateTestimonial,
  validateUploadedImageMetadata,
} from '../services/adminContentService.js'
import { deleteManagedGalleryImage, storeGalleryImage } from '../services/galleryStorage.js'

function record(document) {
  const value = document?.toObject ? document.toObject() : document
  const { _id, __v, storageKey, ...fields } = value
  return { id: String(_id ?? value.id), ...fields }
}

function send(response, data, status = 200) {
  return response.status(status).json({ success: true, data })
}

export async function getAdminServices(_request, response) {
  return send(response, { services: (await listAdminServices()).map(record) })
}

export async function postAdminService(request, response) {
  return send(response, { service: record(await createService(request.body)) }, 201)
}

export async function patchAdminService(request, response) {
  return send(response, { service: record(await updateService(request.params.id, request.body)) })
}

export async function removeAdminService(request, response) {
  return send(response, await deleteService(request.params.id))
}

export async function getAdminGallery(_request, response) {
  return send(response, { items: (await listAdminGallery()).map(record) })
}

export async function postAdminGalleryItem(request, response) {
  return send(response, { item: record(await createGalleryItem(request.body)) }, 201)
}

export async function patchAdminGalleryItem(request, response) {
  const { item, previousMediaUrl, previousStorageKey } = await updateGalleryItem(request.params.id, request.body)
  if (previousMediaUrl !== item.mediaUrl) await removeUploadSafely(previousMediaUrl, previousStorageKey)
  return send(response, { item: record(item) })
}

export async function removeAdminGalleryItem(request, response) {
  const result = await deleteGalleryItem(request.params.id)
  await removeUploadSafely(result.mediaUrl, result.storageKey)
  return send(response, { id: result.id, deleted: result.deleted })
}

export async function uploadAdminGalleryImage(request, response) {
  if (!request.file) {
    const error = new Error('Choose an image file to upload.')
    error.code = 'INVALID_INPUT'
    throw error
  }
  const metadata = validateUploadedImageMetadata(request.body)
  const asset = await storeGalleryImage(request.file.buffer, request.file.mimetype)
  try {
    const item = await createUploadedImage(metadata, asset)
    return send(response, { item: record(item), storageProvider: asset.provider || 'cloudinary' }, 201)
  } catch (error) {
    await removeUploadSafely(asset.url, asset.storageKey)
    throw error
  }
}

export async function getAdminContent(_request, response) {
  return send(response, { sections: (await listAdminContent()).map(record) })
}

export async function postAdminContent(request, response) {
  return send(response, { section: record(await createContent(request.body)) }, 201)
}

export async function patchAdminContent(request, response) {
  return send(response, { section: record(await updateContent(request.params.id, request.body)) })
}

export async function removeAdminContent(request, response) {
  return send(response, await deleteContent(request.params.id))
}

export async function getAdminTestimonials(_request, response) {
  return send(response, { testimonials: (await listAdminTestimonials()).map(record) })
}

export async function postAdminTestimonial(request, response) {
  return send(response, { testimonial: record(await createTestimonial(request.body)) }, 201)
}

export async function patchAdminTestimonial(request, response) {
  return send(response, { testimonial: record(await updateTestimonial(request.params.id, request.body)) })
}

export async function removeAdminTestimonial(request, response) {
  return send(response, await deleteTestimonial(request.params.id))
}

async function removeUploadSafely(mediaUrl, storageKey) {
  try {
    await deleteManagedGalleryImage(mediaUrl, storageKey)
  } catch (error) {
    console.error('Managed gallery file cleanup failed:', error.code || error.name || 'Error')
  }
}
