import { API_BASE } from './apiConfig.js'

async function request(path, options = {}) {
  const headers = { ...options.headers }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(result.error?.message || 'The request could not be completed.')
    error.code = result.error?.code
    error.status = response.status
    throw error
  }
  return result.data
}

export const bookingApi = {
  availability: (startDate, endDate) => request(`/availability?startDate=${startDate}&endDate=${endDate}`),
  create: (details) => request('/bookings', { method: 'POST', body: JSON.stringify(details) }),
  mine: () => request('/bookings/mine'),
  adminList: (filters) => {
    const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value))
    return request(`/admin/bookings${query.size ? `?${query}` : ''}`)
  },
  adminDetail: (id) => request(`/admin/bookings/${id}`),
  confirm: (id) => request(`/admin/bookings/${id}/confirm`, { method: 'PATCH', body: '{}' }),
  reject: (id) => request(`/admin/bookings/${id}/reject`, { method: 'PATCH', body: '{}' }),
  cancel: (id) => request(`/admin/bookings/${id}/cancel`, { method: 'PATCH', body: '{}' }),
  reschedule: (id, details) => request(`/admin/bookings/${id}/reschedule`, { method: 'PATCH', body: JSON.stringify(details) }),
  listBlocks: (startDate, endDate) => request(`/admin/availability/blocks?startDate=${startDate}&endDate=${endDate}`),
  createBlock: (details) => request('/admin/availability/blocks', { method: 'POST', body: JSON.stringify(details) }),
  removeBlock: (id) => request(`/admin/availability/blocks/${id}`, { method: 'DELETE' }),
}
