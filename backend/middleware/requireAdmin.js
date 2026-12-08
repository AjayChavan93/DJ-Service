export function requireAdmin(request, _response, next) {
  if (request.user?.role !== 'admin') {
    const error = new Error('Administrator access is required.')
    error.code = 'FORBIDDEN'
    return next(error)
  }

  return next()
}
