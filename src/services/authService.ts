import { env } from '../lib/env'
import type { User } from '../types'
import type { AuthResponse, LoginPayload, LoginResponse, RegisterPayload, RegistrationResponse } from '../types/auth'
import { api, refreshAccessToken, setAccessToken } from './api'

// Mock mode (VITE_USE_MOCK=true): an email starting with "admin" gets the ADMIN role.
const mockSession = (email: string, fullName?: string): AuthResponse => {
  const userName = (fullName ?? email.split('@')[0] ?? 'Voyageur').trim()
  const user: User = {
    id: `demo:${email.toLowerCase()}`,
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
  async login(payload: LoginPayload): Promise<LoginResponse> {
    if (env.useMock) return store(mockSession(payload.email))
    const { data } = await api.post<LoginResponse>('/auth/login', payload)
    return 'accessToken' in data ? store(data) : data
  },
  async register(payload: RegisterPayload): Promise<RegistrationResponse> {
    if (env.useMock) {
      const session = store(mockSession(payload.email, payload.fullName))
      return { verificationRequired: false, user: session.user }
    }
    const { data } = await api.post<{ verificationRequired: true; email: string }>('/auth/register', payload)
    return data
  },
  async verifyEmail(email: string, code: string): Promise<AuthResponse> {
    if (env.useMock) return store(mockSession(email))
    return store((await api.post<AuthResponse>('/auth/verify-email', { email, code })).data)
  },
  async resendVerification(email: string): Promise<void> {
    if (!env.useMock) await api.post('/auth/resend-verification', { email })
  },
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    if (!env.useMock) await api.post('/users/me/password', { currentPassword, newPassword })
  },
  async requestPasswordReset(email: string): Promise<void> {
    if (!env.useMock) await api.post('/auth/forgot-password', { email })
  },
  async resetPassword(token: string, password: string): Promise<void> {
    if (!env.useMock) await api.post('/auth/reset-password', { token, password })
  },
  async setupMfa(): Promise<{ secret: string; otpauthUrl: string }> {
    if (env.useMock) return { secret: 'MOCKMFASECRET', otpauthUrl: 'otpauth://totp/TripWise:demo?secret=MOCKMFASECRET' }
    return (await api.post<{ secret: string; otpauthUrl: string }>('/auth/mfa/setup')).data
  },
  async verifyMfa(secret: string, code: string): Promise<void> {
    if (!env.useMock) await api.post('/auth/mfa/verify', { secret, code })
  },
  async disableMfa(password: string): Promise<void> {
    if (!env.useMock) await api.post('/auth/mfa/disable', { password })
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