import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { env } from '../lib/env'
import type { AuthResponse } from '../types/auth'

// Access token lives in memory only (never localStorage). The refresh token
// is an httpOnly cookie managed by the backend.
let accessToken: string | null = null
export const setAccessToken = (token: string | null) => {
  accessToken = token
}

export const api = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 15_000,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
})

export async function refreshAccessToken(): Promise<AuthResponse> {
  const { data } = await axios.post<AuthResponse>(`${env.apiBaseUrl}/auth/refresh`, {}, {
    withCredentials: true,
    timeout: 15_000,
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  })
  setAccessToken(data.accessToken)
  return data
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

let refreshing: Promise<AuthResponse> | null = null

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined
    const isAuthCall = original?.url?.startsWith('/auth/')
    if (!env.useMock && error.response?.status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true
      refreshing ??= refreshAccessToken().finally(() => {
        refreshing = null
      })
      try {
        await refreshing
      } catch {
        setAccessToken(null)
        window.dispatchEvent(new Event('auth:expired'))
        throw error
      }
      original.headers.Authorization = `Bearer ${accessToken}`
      return api(original)
    }
    throw error
  },
)