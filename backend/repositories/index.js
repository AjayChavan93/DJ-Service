import mockRepository from './mock/index.js'
import mongoRepository from './mongodb/index.js'
import { getDataProvider } from '../config/dataProvider.js'

const repositories = { mock: mockRepository, mongodb: mongoRepository }

export function getRepository() {
  return repositories[getDataProvider()]
}
