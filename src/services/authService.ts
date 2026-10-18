import { env } from '../lib/env'
import type { User } from '../types'
import type { AuthResponse, LoginPayload, RegisterPayload } from '../types/auth'
import { api, refreshAccessToken, setAccessToken } from './api'

// Mock mode (VITE_USE_MOCK=true): an email starting with "admin" gets the ADMIN role.
const mockSession = (email: string, fullName?: string): AuthResponse => {
  const userName = (fullName ?? email.split('@')[0] ?? 'Voyageur').trim()
  const user: User = {
    id: crypto.randomUUID(),
    fullName: userName,
    displayName: userName.split(' ')[0] ?? userName,
    username: userName.toLowerCase().replace(/\s+/g, '.').replace(/[^a-z0-9.]/gi, ''),
    email,
    role: email.startsWith('admin') ? 'ADMIN' : 'TRAVELER',
    subscription: email.startsWith('admin') ? 'VIP' : 'PLUS',
    phone: '+216 12 345 678',
    country: 'Tunisie',
    city: 'Tunis',
    preferredLanguage: 'Français',
    timeZone: 'Europe/Paris',
    tripMiles: 620,
    emailVerified: true,
    mfaEnabled: false,
  }
  return { accessToken: 'mock-token', user }
}

const store = (res: AuthResponse) => {
  setAccessToken(res.accessToken)
  return res
}

export const authService = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    if (env.useMock) return store(mockSession(payload.email))
    return store((await api.post<AuthResponse>('/auth/login', payload)).data)
  },
  async register(payload: RegisterPayload): Promise<AuthResponse> {
    if (env.useMock) return store(mockSession(payload.email, payload.fullName))
    return store((await api.post<AuthResponse>('/auth/register', payload)).data)
  },
  async refresh(): Promise<AuthResponse | null> {
    return env.useMock ? null : refreshAccessToken()
  },
  async logout(): Promise<void> {
    try {
      if (!env.useMock) await api.post('/auth/logout')
    } finally {
      setAccessToken(null)
    }
  },
}