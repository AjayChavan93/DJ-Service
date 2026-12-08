import { getAvailability } from '../services/availabilityService.js'

export async function getPublicAvailability(request, response) {
  const availability = await getAvailability(request.query)
  return response.json({ success: true, data: availability })
}
