import type { User } from './index'

export interface LoginPayload {
  email: string
  password: string
}
export interface RegisterPayload extends LoginPayload {
  fullName: string
}
export interface AuthResponse {
  accessToken: string
  user: User
}