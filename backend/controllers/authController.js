import jwt from 'jsonwebtoken'
import Customer from '../models/Customer.js'
import { ACCESS_TOKEN_COOKIE, JWT_AUDIENCE, JWT_ISSUER, accessCookieOptions, getJwtSecret } from '../config/jwt.js'
import { authenticateCustomer, registerCustomer, signAccessToken, validateLogin, validateRegistration } from '../services/authService.js'

function publicUser(customer) {
  return {
    id: customer.id,
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    role: customer.role,
  }
}

function setAccessCookie(response, customer) {
  response.cookie(ACCESS_TOKEN_COOKIE, signAccessToken(customer), accessCookieOptions())
}

export async function register(request, response, next) {
  try {
    const input = validateRegistration(request.body)
    const customer = await registerCustomer(input)
    setAccessCookie(response, customer)
    return response.status(201).json({ success: true, data: { user: publicUser(customer) } })
  } catch (error) {
    if (error.code === 11000) {
      error.code = 'EMAIL_ALREADY_REGISTERED'
      error.status = 409
      error.message = 'An account with this email already exists.'
    }
    return next(error)
  }
}

export async function login(request, response, next) {
  try {
    const { email, password } = validateLogin(request.body)
    const customer = await authenticateCustomer(email, password)
    setAccessCookie(response, customer)
    return response.json({ success: true, data: { user: publicUser(customer) } })
  } catch (error) {
    return next(error)
  }
}

export async function logout(request, response) {
  const cookie = (request.headers.cookie || '').split(';').map((part) => part.trim()).find((part) => part.startsWith(`${ACCESS_TOKEN_COOKIE}=`))
  if (cookie) {
    try {
      const token = decodeURIComponent(cookie.slice(ACCESS_TOKEN_COOKIE.length + 1))
      const claims = jwt.verify(token, getJwtSecret(), {
        algorithms: ['HS256'],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      })
      if (claims.sub) await Customer.updateOne({ _id: claims.sub }, { $inc: { tokenVersion: 1 } })
    } catch {
      // Always clear the browser cookie, including for expired or invalid sessions.
    }
  }

  const { maxAge: _maxAge, ...clearOptions } = accessCookieOptions()
  response.clearCookie(ACCESS_TOKEN_COOKIE, clearOptions)
  return response.json({ success: true, data: { loggedOut: true } })
}

export function currentUser(request, response) {
  return response.json({ success: true, data: { user: publicUser(request.user) } })
}
