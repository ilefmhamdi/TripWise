export type UserRole =
  | 'TRAVELER'
  | 'PARTNER'
  | 'SUPPORT'
  | 'ADMIN'

export type SubscriptionPlan =
  | 'EXPLORER'
  | 'PLUS'
  | 'VIP'

export type TravelStrategy =
  | 'SMART_SAVER'
  | 'BALANCED_TRIP'
  | 'PREMIUM_ESCAPE'
  | 'SURPRISE_ME'

export interface User {
  id: string
  fullName: string
  email: string
  role: UserRole
  subscription: SubscriptionPlan
  displayName?: string
  username?: string
  phone?: string
  dateOfBirth?: string
  country?: string
  city?: string
  preferredLanguage?: string
  timeZone?: string
  avatarUrl?: string | null
  tripMiles?: number
  emailVerified?: boolean
  mfaEnabled?: boolean
}

export interface TravelPreferences {
  destination?: string
  origin?: string
  budget: number
  currency: string
  numberOfTravelers: number
  durationDays: number
  interests: string[]
  strategy: TravelStrategy
}

export interface TravelRecommendation {
  id: string
  destination: string
  title: string
  estimatedCost: number
  currency: string
  compatibilityScore: number
  explanation: string
}