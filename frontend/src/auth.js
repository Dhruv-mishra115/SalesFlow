import { API_BASE_URL } from './apiConfig'

const API = `${API_BASE_URL}/auth`
const TOKEN_KEY = 'salesflow.access-token'
const EXPIRY_KEY = 'salesflow.access-token-expires-at'

export const getToken = () => sessionStorage.getItem(TOKEN_KEY)
export const clearSession = () => {
  sessionStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(EXPIRY_KEY)
}
export const getTokenExpiry = () => sessionStorage.getItem(EXPIRY_KEY)

export async function authFetch(url, options = {}) {
  const headers = new Headers(options.headers || {})
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(url, { ...options, headers })
  if (response.status === 401 && token) {
    clearSession()
    window.dispatchEvent(new Event('auth-expired'))
  }
  return response
}

export async function restoreSession() {
  const token = getToken()
  if (!token) return null
  const response = await authFetch(`${API}/me`)
  if (!response.ok) {
    clearSession()
    return null
  }
  return response.json()
}

export async function login(email, password) {
  const response = await fetch(`${API}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!response.ok) {
    const result = await response.json().catch(() => ({}))
    throw new Error(result.message || (response.status === 429 ? 'Too many attempts. Try again shortly.' : 'Invalid email or password.'))
  }
  const result = await response.json()
  sessionStorage.setItem(TOKEN_KEY, result.accessToken)
  sessionStorage.setItem(EXPIRY_KEY, result.expiresAt)
  return restoreSession()
}

export async function logout() {
  const token = getToken()
  clearSession()
  if (token) {
    await fetch(`${API}/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {})
  }
}
