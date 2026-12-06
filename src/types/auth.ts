import type { User } from './index'

export interface LoginPayload {
  email: string
  password: string
  mfaCode?: string
  mfaToken?: string
}
export interface RegisterPayload extends LoginPayload {
  fullName: string
}
export interface AuthResponse {
  accessToken: string
  user: User
}
export interface MfaChallenge {
  mfaRequired: true
  mfaToken: string
}
export type LoginResponse = AuthResponse | MfaChallenge
export interface RegistrationPending {
  verificationRequired: true
  email: string
}
export type RegistrationResponse =
  | RegistrationPending
  | { verificationRequired: false; user: User }