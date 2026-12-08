import { getClientOrigin } from '../config/clientOrigin.js'

export function requireSameOrigin(request, _response, next) {
  const requestOrigin = request.get('origin')
  const allowedOrigin = getClientOrigin()

  if (requestOrigin && requestOrigin !== allowedOrigin) {
    const error = new Error('This request origin is not allowed.')
    error.code = 'ORIGIN_NOT_ALLOWED'
    return next(error)
  }

  return next()
}
