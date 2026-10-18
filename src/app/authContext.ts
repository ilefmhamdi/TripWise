import { createContext } from 'react'
import type { User } from '../types'
import type { LoginPayload, RegisterPayload } from '../types/auth'

export interface AuthState {
  user: User | null
  ready: boolean
  login: (payload: LoginPayload) => Promise<void>
  register: (payload: RegisterPayload) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)