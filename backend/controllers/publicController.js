import { getDataProvider } from '../config/dataProvider.js'
import { listGallery, listServices, listSiteContent, listTestimonials } from '../services/publicContentService.js'

function toPublicRecord(document) {
  const { _id, __v, active, id, ...record } = document
  return { id: id ?? _id?.toString(), ...record }
}

function sendList(response, records) {
  const data = records.map(toPublicRecord)
  const dataProvider = getDataProvider()
  return response.json({
    success: true,
    count: data.length,
    dataProvider,
    isDemoData: dataProvider === 'mock',
    data,
  })
}

export async function getServices(_request, response) {
  const records = await listServices()
  return sendList(response, records)
}

export async function getGallery(_request, response) {
  const records = await listGallery()
  return sendList(response, records)
}

export async function getTestimonials(_request, response) {
  const records = await listTestimonials()
  return sendList(response, records)
}

export async function getSiteContent(_request, response) {
  const records = await listSiteContent()
  return sendList(response, records)
}

