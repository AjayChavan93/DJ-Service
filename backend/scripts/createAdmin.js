import 'dotenv/config'
import bcrypt from 'bcrypt'
import mongoose from 'mongoose'
import Customer from '../models/Customer.js'
import { connectDatabase } from '../config/db.js'

function requireAdminInput() {
  const name = process.env.ADMIN_NAME?.trim()
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const phone = process.env.ADMIN_PHONE?.trim()
  const password = process.env.ADMIN_PASSWORD || ''
  if (!name || name.length > 120) throw new Error('Set a valid ADMIN_NAME (up to 120 characters).')
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Set a valid ADMIN_EMAIL.')
  if (!phone || !/^[+()\d\s.-]{7,25}$/.test(phone)) throw new Error('Set a valid ADMIN_PHONE.')
  const bytes = Buffer.byteLength(password, 'utf8')
  if (password.length < 12 || bytes > 72) throw new Error('ADMIN_PASSWORD must be at least 12 characters and no more than 72 UTF-8 bytes.')
  return { name, email, phone, password }
}

try {
  const input = requireAdminInput()
  await connectDatabase()

  const existingAdmin = await Customer.findOne({ role: 'admin' }).select('_id email')
  if (existingAdmin) {
    throw new Error(existingAdmin.email === input.email ? 'The configured administrator account already exists.' : 'An administrator account already exists; only one is allowed.')
  }

  if (await Customer.exists({ email: input.email })) {
    throw new Error('That email already belongs to a customer. Choose a different administrator email.')
  }

  const passwordHash = await bcrypt.hash(input.password, 12)
  const { password: _password, ...adminDetails } = input
  await Customer.create({ ...adminDetails, passwordHash, role: 'admin' })
  console.log('Administrator account created. Remove ADMIN_PASSWORD from the shell environment now.')
} catch (error) {
  console.error('Administrator account was not created:', error.name || 'Error', error.code || 'CONFIGURATION_ERROR')
  if (error.message?.startsWith('Set ') || error.message?.startsWith('ADMIN_PASSWORD') || error.message?.startsWith('The configured') || error.message?.startsWith('An administrator') || error.message?.startsWith('That email')) {
    console.error(error.message)
  }
  process.exitCode = 1
} finally {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect()
}
