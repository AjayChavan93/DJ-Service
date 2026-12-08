export function notFound(_request, response) {
  response.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: 'The requested endpoint was not found.' },
  })
}

export function errorHandler(error, request, response, _next) {
  const path = request.originalUrl.split('?')[0]
  const statusByCode = {
    INVALID_INPUT: 400,
    INVALID_ID: 400,
    INVALID_CREDENTIALS: 401,
    AUTHENTICATION_REQUIRED: 401,
    TOKEN_EXPIRED: 401,
    INVALID_TOKEN: 401,
    EMAIL_ALREADY_REGISTERED: 409,
    FORBIDDEN: 403,
    ORIGIN_NOT_ALLOWED: 403,
    SLOT_UNAVAILABLE: 409,
    INVALID_STATE: 409,
    NOT_FOUND_RESOURCE: 404,
  }

  if (error.type === 'entity.too.large') {
    return response.status(413).json({
      success: false,
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'The request body exceeds the 10 KB limit.' },
    })
  }

  if (error.code === 'LIMIT_FILE_SIZE') {
    return response.status(413).json({
      success: false,
      error: { code: 'FILE_TOO_LARGE', message: 'Gallery images must be 8 MB or smaller.' },
    })
  }

  if (error.name === 'MulterError') {
    return response.status(400).json({
      success: false,
      error: { code: 'INVALID_UPLOAD', message: 'Upload one supported JPEG, PNG, or WebP image.' },
    })
  }

  if (error.status === 404 && request.path.startsWith('/uploads/gallery/')) {
    return response.status(404).json({ success: false, error: { code: 'MEDIA_NOT_FOUND', message: 'Gallery image not found.' } })
  }

  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return response.status(400).json({
      success: false,
      error: { code: 'INVALID_JSON', message: 'The request body must contain valid JSON.' },
    })
  }

  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return response.status(400).json({
      success: false,
      error: { code: 'INVALID_REQUEST', message: 'The request contains invalid data.' },
    })
  }

  if (error.code === 11000) {
    return response.status(409).json({
      success: false,
      error: { code: 'CONFLICT', message: 'A record with those details already exists.' },
    })
  }

  if (error.code === 'DATABASE_UNAVAILABLE') {
    return response.status(503).json({
      success: false,
      error: { code: 'DATABASE_UNAVAILABLE', message: 'MongoDB-backed functionality is temporarily unavailable.' },
    })
  }

  if (error.code === 'STORAGE_NOT_CONFIGURED') {
    return response.status(503).json({
      success: false,
      error: { code: 'STORAGE_NOT_CONFIGURED', message: 'Cloud gallery storage is not configured on the server.' },
    })
  }

  if (error.code === 'CLOUD_STORAGE_FAILED') {
    return response.status(502).json({
      success: false,
      error: { code: 'CLOUD_STORAGE_FAILED', message: 'Gallery cloud storage could not complete the request.' },
    })
  }

  if (statusByCode[error.code]) {
    return response.status(statusByCode[error.code]).json({
      success: false,
      error: { code: error.code, message: error.message },
    })
  }

  // Keep logs useful without echoing database URLs, request bodies, or stack traces.
  console.error('API request failed:', request.method, path, error.name || 'Error')
  return response.status(500).json({
    success: false,
    error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected server error occurred.' },
  })
}
