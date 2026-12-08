import { getAdminAvailabilityCalendar, getDashboardOverview } from '../services/adminContentService.js'

export async function getAdminDashboard(_request, response) {
  return response.json({ success: true, data: await getDashboardOverview() })
}

export async function getAdminAvailability(request, response) {
  return response.json({ success: true, data: await getAdminAvailabilityCalendar(request.query) })
}
