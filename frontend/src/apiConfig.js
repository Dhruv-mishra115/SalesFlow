const DEVELOPMENT_API_ORIGIN = 'http://localhost:5213'
const configuredApiOrigin = import.meta.env.VITE_API_BASE_URL?.trim()

function normalizeApiOrigin(value) {
  let parsed

  try {
    parsed = new URL(value)
  } catch {
    throw new Error('VITE_API_BASE_URL must be a valid API origin, such as https://api.example.com.')
  }

  if (
    !['http:', 'https:'].includes(parsed.protocol) ||
    !parsed.hostname ||
    parsed.username ||
    parsed.password ||
    (parsed.pathname !== '/' && parsed.pathname !== '') ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error('VITE_API_BASE_URL must contain only the API origin, without a path, query, or credentials.')
  }

  return parsed.origin
}

if (!configuredApiOrigin && !import.meta.env.DEV) {
  throw new Error('VITE_API_BASE_URL is required for production builds.')
}

const API_ORIGIN = configuredApiOrigin
  ? normalizeApiOrigin(configuredApiOrigin)
  : DEVELOPMENT_API_ORIGIN

export const API_BASE_URL = `${API_ORIGIN}/api`
