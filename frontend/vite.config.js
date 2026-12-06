import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  if (mode === 'production') {
    const configuredApiOrigin = loadEnv(mode, '.', '').VITE_API_BASE_URL?.trim()

    if (!configuredApiOrigin) {
      throw new Error('VITE_API_BASE_URL is required for production builds.')
    }

    let parsedApiOrigin
    try {
      parsedApiOrigin = new URL(configuredApiOrigin)
    } catch {
      throw new Error('VITE_API_BASE_URL must be a valid API origin, such as https://api.example.com.')
    }

    if (
      !['http:', 'https:'].includes(parsedApiOrigin.protocol) ||
      !parsedApiOrigin.hostname ||
      parsedApiOrigin.username ||
      parsedApiOrigin.password ||
      (parsedApiOrigin.pathname !== '/' && parsedApiOrigin.pathname !== '') ||
      parsedApiOrigin.search ||
      parsedApiOrigin.hash
    ) {
      throw new Error('VITE_API_BASE_URL must contain only the API origin, without a path, query, or credentials.')
    }
  }

  return {
    plugins: [react()],
  }
})
