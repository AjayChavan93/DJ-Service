import multer from 'multer'

function imageOnly(_request, file, callback) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
    const error = new Error('Upload a JPEG, PNG, or WebP image.')
    error.code = 'INVALID_INPUT'
    return callback(error)
  }
  return callback(null, true)
}

export const galleryImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 8 },
  fileFilter: imageOnly,
})
