export const ACCESS_TOKEN_COOKIE = 'dj_access_token'
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60
export const JWT_ISSUER = 'dj-band-api'
export const JWT_AUDIENCE = 'dj-band-website'

export function getJwtSecret() {
  const secret = process.env.JWT_ACCESS_SECRET

  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('JWT_ACCESS_SECRET must contain at least 32 bytes of random data.')
  }

  return secret
}

export function accessCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production'
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/api',
    maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000,
  }
}
