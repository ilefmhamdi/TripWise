import { createContext } from 'react'
import type { User } from '../types'
import type { LoginPayload, LoginResponse, RegisterPayload, RegistrationResponse } from '../types/auth'

export interface AuthState {
  user: User | null
  ready: boolean
  updateUser: (user: User) => void
  login: (payload: LoginPayload) => Promise<LoginResponse>
  register: (payload: RegisterPayload) => Promise<RegistrationResponse>
  verifyEmail: (email: string, code: string) => Promise<void>
  resendVerification: (email: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)