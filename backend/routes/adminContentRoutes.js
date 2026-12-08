import { Router } from 'express'
import {
  getAdminContent,
  getAdminGallery,
  getAdminServices,
  getAdminTestimonials,
  patchAdminContent,
  patchAdminGalleryItem,
  patchAdminService,
  patchAdminTestimonial,
  postAdminContent,
  postAdminGalleryItem,
  postAdminService,
  postAdminTestimonial,
  removeAdminContent,
  removeAdminGalleryItem,
  removeAdminService,
  removeAdminTestimonial,
  uploadAdminGalleryImage,
} from '../controllers/adminContentController.js'
import { authenticate } from '../middleware/authenticate.js'
import { galleryImageUpload } from '../middleware/galleryUpload.js'
import { requireAdmin } from '../middleware/requireAdmin.js'
import { requireMongoDatabase } from '../middleware/requireMongoDatabase.js'

const router = Router()
router.use(requireMongoDatabase, authenticate, requireAdmin)

router.get('/services', getAdminServices)
router.post('/services', postAdminService)
router.patch('/services/:id', patchAdminService)
router.delete('/services/:id', removeAdminService)

router.get('/gallery', getAdminGallery)
router.post('/gallery', postAdminGalleryItem)
router.post('/gallery/upload', galleryImageUpload.single('image'), uploadAdminGalleryImage)
router.patch('/gallery/:id', patchAdminGalleryItem)
router.delete('/gallery/:id', removeAdminGalleryItem)

router.get('/content', getAdminContent)
router.post('/content', postAdminContent)
router.patch('/content/:id', patchAdminContent)
router.delete('/content/:id', removeAdminContent)

router.get('/testimonials', getAdminTestimonials)
router.post('/testimonials', postAdminTestimonial)
router.patch('/testimonials/:id', patchAdminTestimonial)
router.delete('/testimonials/:id', removeAdminTestimonial)

export default router
