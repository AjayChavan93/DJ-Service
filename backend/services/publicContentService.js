import { getRepository } from '../repositories/index.js'

export function listServices() {
  return getRepository().listServices()
}

export function listGallery() {
  return getRepository().listGallery()
}

export function listTestimonials() {
  return getRepository().listTestimonials()
}

export function listSiteContent() {
  return getRepository().listSiteContent()
}
