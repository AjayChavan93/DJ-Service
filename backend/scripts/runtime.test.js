import assert from 'node:assert/strict'
import test from 'node:test'
import { accessCookieOptions } from '../config/jwt.js'
import { getClientOrigin } from '../config/clientOrigin.js'
import { validateProductionConfig } from '../config/production.js'

test('production JWT cookies are secure and support cross-origin HTTPS frontends', () => withEnvironment({ NODE_ENV: 'production' }, () => {
  const options = accessCookieOptions()
  assert.equal(options.httpOnly, true)
  assert.equal(options.secure, true)
  assert.equal(options.sameSite, 'none')
  assert.equal(options.path, '/api')
}))

test('production client URL must be HTTPS and is normalized to an exact origin', () => withEnvironment({ NODE_ENV: 'production', CLIENT_URL: 'https://band.example.com/' }, () => {
  assert.equal(getClientOrigin(), 'https://band.example.com')
  process.env.CLIENT_URL = 'http://band.example.com'
  assert.throws(() => getClientOrigin(), /HTTPS in production/)
}))

test('production startup requires MongoDB, a strong JWT secret, and persistent Cloudinary storage', () => withEnvironment({
  NODE_ENV: 'production',
  DATA_PROVIDER: 'mongodb',
  MONGODB_URI: 'mongodb+srv://example.invalid/dj',
  CLIENT_URL: 'https://band.example.com',
  JWT_ACCESS_SECRET: 'a'.repeat(48),
  GALLERY_STORAGE_PROVIDER: 'cloudinary',
  CLOUDINARY_CLOUD_NAME: 'test-cloud',
  CLOUDINARY_API_KEY: 'test-key',
  CLOUDINARY_API_SECRET: 'test-secret',
}, () => {
  assert.doesNotThrow(() => validateProductionConfig())
  process.env.GALLERY_STORAGE_PROVIDER = 'local'
  assert.throws(() => validateProductionConfig(), /cloudinary is required/)
}))

function withEnvironment(values, run) {
  const previous = new Map(Object.keys(values).map((key) => [key, process.env[key]]))
  for (const [key, value] of Object.entries(values)) process.env[key] = value
  try {
    run()
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}
