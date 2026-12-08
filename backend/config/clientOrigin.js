export function getClientOrigin() {
  const isProduction = process.env.NODE_ENV === 'production'
  const configuredOrigin = process.env.CLIENT_URL || (isProduction ? '' : 'http://localhost:5173')
  if (!configuredOrigin) throw new Error('CLIENT_URL must be configured for production.')

  let parsed
  try {
    parsed = new URL(configuredOrigin)
  } catch {
    throw new Error('CLIENT_URL must be a valid frontend origin.')
  }

  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.pathname !== '/' || parsed.search || parsed.hash || parsed.username || parsed.password) {
    throw new Error('CLIENT_URL must contain only the frontend origin, without a path or credentials.')
  }
  if (isProduction && parsed.protocol !== 'https:') {
    throw new Error('CLIENT_URL must use HTTPS in production.')
  }

  return parsed.origin
}
