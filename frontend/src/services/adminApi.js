import { API_BASE } from './apiConfig.js'

async function request(path, options = {}) {
  const headers = { ...options.headers }
  if (options.body !== undefined && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json'
  const response = await fetch(`${API_BASE}${path}`, { ...options, credentials: 'include', headers })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error?.message || 'The request could not be completed.')
  return result.data
}

const json = (method, value) => ({ method, body: JSON.stringify(value) })
export const adminApi = {
  overview: () => request('/admin/dashboard'),
  calendar: (startDate, endDate) => request(`/admin/dashboard/availability?startDate=${startDate}&endDate=${endDate}`),
  list: (type) => request(`/admin/${type}`),
  create: (type, value) => request(`/admin/${type}`, json('POST', value)),
  update: (type, id, value) => request(`/admin/${type}/${id}`, json('PATCH', value)),
  remove: (type, id) => request(`/admin/${type}/${id}`, { method: 'DELETE' }),
  uploadImage: async (formData) => request('/admin/gallery/upload', { method: 'POST', body: formData }),
}
