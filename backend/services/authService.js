import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import Customer from '../models/Customer.js'
import { ACCESS_TOKEN_TTL_SECONDS, JWT_AUDIENCE, JWT_ISSUER, getJwtSecret } from '../config/jwt.js'

const PASSWORD_MIN_LENGTH = 12
const PASSWORD_MAX_BYTES = 72
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_PATTERN = /^[+()\d\s.-]{7,25}$/

export function validateRegistration(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw inputError('INVALID_INPUT', 'Provide name, email, phone and password.')
  }

  const allowed = new Set(['name', 'email', 'phone', 'password'])
  if (Object.keys(body).some((key) => !allowed.has(key))) {
    throw inputError('INVALID_INPUT', 'Registration contains unsupported fields.')
  }

  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const phone = typeof body.phone === 'string' ? body.phone.trim() : ''
  const password = typeof body.password === 'string' ? body.password : ''

  if (!name || name.length > 120) throw inputError('INVALID_INPUT', 'Enter a name up to 120 characters.')
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) throw inputError('INVALID_INPUT', 'Enter a valid email address.')
  if (!PHONE_PATTERN.test(phone)) throw inputError('INVALID_INPUT', 'Enter a valid phone number.')
  validatePassword(password)

  return { name, email, phone, password }
}

export function validateLogin(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  if (email.length > 254 || !EMAIL_PATTERN.test(email) || !password || Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {
    throw inputError('INVALID_INPUT', 'Enter a valid email and password.')
  }
  return { email, password }
}

export async function registerCustomer(input) {
  const passwordHash = await bcrypt.hash(input.password, 12)
  const customer = await Customer.create({
    name: input.name,
    email: input.email,
    phone: input.phone,
    passwordHash,
    role: 'customer',
  })
  return customer
}

export async function authenticateCustomer(email, password) {
  const customer = await Customer.findOne({ email }).select('+passwordHash +tokenVersion')
  const matches = customer && await bcrypt.compare(password, customer.passwordHash)
  if (!matches) {
    const error = new Error('Email or password is incorrect.')
    error.code = 'INVALID_CREDENTIALS'
    throw error
  }
  return customer
}

export function signAccessToken(customer) {
  return jwt.sign(
    { ver: customer.tokenVersion ?? 0 },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      subject: customer.id,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    },
  )
}

function validatePassword(password) {
  const byteLength = Buffer.byteLength(password, 'utf8')
  if (password.length < PASSWORD_MIN_LENGTH || byteLength > PASSWORD_MAX_BYTES) {
    throw inputError('INVALID_INPUT', `Password must be at least ${PASSWORD_MIN_LENGTH} characters and no more than ${PASSWORD_MAX_BYTES} UTF-8 bytes.`)
  }
}

function inputError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}
