import { API_BASE } from './apiConfig.js'

async function authRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}/auth${path}`, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(result.error?.message || 'Authentication request failed.')
    error.code = result.error?.code
    error.status = response.status
    throw error
  }
  return result.data
}

export const authApi = {
  register: (details) => authRequest('/register', { method: 'POST', body: JSON.stringify(details) }),
  login: (credentials) => authRequest('/login', { method: 'POST', body: JSON.stringify(credentials) }),
  logout: () => authRequest('/logout', { method: 'POST', body: '{}' }),
  currentUser: () => authRequest('/me'),
}
