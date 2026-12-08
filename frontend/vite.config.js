import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function validateProductionApiUrl(value) {
  if (!value?.trim()) {
    throw new Error('Set VITE_API_BASE_URL to the deployed HTTPS backend origin with the /api path before building for production.')
  }

  let apiUrl
  try {
    apiUrl = new URL(value.trim())
  } catch {
    throw new Error('VITE_API_BASE_URL must be a valid absolute HTTPS URL ending in /api.')
  }

  if (apiUrl.protocol !== 'https:' || apiUrl.pathname.replace(/\/+$/, '') !== '/api' || apiUrl.search || apiUrl.hash || apiUrl.username || apiUrl.password) {
    throw new Error('VITE_API_BASE_URL must be an HTTPS backend URL ending in /api, without credentials, query, or fragment.')
  }
}

export default defineConfig(({ mode }) => {
  const environment = loadEnv(mode, process.cwd(), '')
  if (mode === 'production') validateProductionApiUrl(environment.VITE_API_BASE_URL)

  return {
    plugins: [react(), tailwindcss()],
  }
})
