import jwt from 'jsonwebtoken'
import Customer from '../models/Customer.js'
import { ACCESS_TOKEN_COOKIE, JWT_AUDIENCE, JWT_ISSUER, getJwtSecret } from '../config/jwt.js'

export function readAccessToken(request) {
  const cookieHeader = request.headers.cookie || ''
  const cookie = cookieHeader.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${ACCESS_TOKEN_COOKIE}=`))
  if (!cookie) return null
  try {
    return decodeURIComponent(cookie.slice(ACCESS_TOKEN_COOKIE.length + 1))
  } catch {
    return null
  }
}

export async function authenticate(request, _response, next) {
  try {
    const token = readAccessToken(request)
    if (!token) {
      return next(authError('AUTHENTICATION_REQUIRED', 'Please sign in to continue.'))
    }

    let claims
    try {
      claims = jwt.verify(token, getJwtSecret(), {
        algorithms: ['HS256'],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      })
    } catch (error) {
      const expired = error.name === 'TokenExpiredError'
      return next(authError(expired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN', expired ? 'Your session has expired. Please sign in again.' : 'Your session is invalid. Please sign in again.'))
    }

    if (!claims.sub || !Number.isInteger(claims.ver)) {
      return next(authError('INVALID_TOKEN', 'Your session is invalid. Please sign in again.'))
    }

    const customer = await Customer.findById(claims.sub).select('+tokenVersion')
    if (!customer || customer.tokenVersion !== claims.ver) {
      return next(authError('INVALID_TOKEN', 'Your session is invalid. Please sign in again.'))
    }

    request.user = customer
    return next()
  } catch (error) {
    return next(error)
  }
}

export function optionalAuthenticate(request, response, next) {
  if (!readAccessToken(request)) return next()
  return authenticate(request, response, next)
}

function authError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}
