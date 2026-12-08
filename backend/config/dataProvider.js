const supportedProviders = new Set(['mock', 'mongodb'])

export function getDataProvider() {
  const provider = (process.env.DATA_PROVIDER || 'mock').trim().toLowerCase()

  if (!supportedProviders.has(provider)) {
    throw new Error('DATA_PROVIDER must be either "mock" or "mongodb".')
  }

  if (provider === 'mock' && process.env.NODE_ENV === 'production') {
    throw new Error('The mock data provider is disabled in production.')
  }

  return provider
}
