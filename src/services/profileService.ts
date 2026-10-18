import type { User } from '../types'

export interface TravelProfile {
  firstName: string
  lastName: string
  displayName: string
  username: string
  email: string
  phone: string
  dateOfBirth: string
  country: string
  city: string
  preferredLanguage: string
  timeZone: string
  photoUrl: string | null
  emailVerified: boolean
  mfaEnabled: boolean
  tripMiles: number
  subscription: User['subscription']
  travelBudget: string
  travelTypes: string[]
  preferredDestinations: string
  interests: string[]
  accommodationStyle: string
  transportPreference: string
  travelersCount: number
  specialConstraints: string
  priority: 'Économies' | 'Équilibre' | 'Confort'
}

const STORAGE_KEY = 'tripwise-demo-profile'

const fallbackBaseProfile = (user: User | null): Pick<TravelProfile, 'firstName' | 'lastName' | 'displayName' | 'username' | 'email' | 'phone' | 'country' | 'city' | 'preferredLanguage' | 'timeZone' | 'emailVerified' | 'mfaEnabled' | 'tripMiles' | 'subscription'> => ({
  firstName: user?.fullName?.trim().split(/\s+/)[0] ?? 'Sami',
  lastName: user?.fullName?.trim().split(/\s+/).slice(1).join(' ') ?? 'Ben Ali',
  displayName: user?.displayName ?? user?.fullName?.trim().split(/\s+/)[0] ?? 'Sami',
  username: user?.username ?? 'samib',
  email: user?.email ?? 'sami@example.com',
  phone: user?.phone ?? '+216 12 345 678',
  country: user?.country ?? 'Tunisie',
  city: user?.city ?? 'Tunis',
  preferredLanguage: user?.preferredLanguage ?? 'Français',
  timeZone: user?.timeZone ?? 'Europe/Paris',
  emailVerified: user?.emailVerified ?? true,
  mfaEnabled: user?.mfaEnabled ?? false,
  tripMiles: user?.tripMiles ?? 620,
  subscription: user?.subscription ?? 'PLUS',
})

export const emptyProfile = (user: User | null): TravelProfile => ({
  ...fallbackBaseProfile(user),
  dateOfBirth: '1994-06-12',
  photoUrl: null,
  travelBudget: '1200',
  travelTypes: ['détente', 'culture'],
  preferredDestinations: 'Marrakech, Lisbonne, Barcelone',
  interests: ['culture', 'gastronomie', 'nature'],
  accommodationStyle: 'Boutique hotel',
  transportPreference: 'Train + taxi',
  travelersCount: 2,
  specialConstraints: 'Aucune',
  priority: 'Équilibre',
})

export function loadUserProfile(user: User | null): TravelProfile {
  const fallback = emptyProfile(user)

  if (typeof window === 'undefined') return fallback

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback

    const parsed = JSON.parse(raw) as Partial<TravelProfile>
    return { ...fallback, ...parsed }
  } catch {
    return fallback
  }
}

export function saveUserProfile(profile: TravelProfile) {
  if (typeof window === 'undefined') return profile

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile))
  return profile
}

export function buildInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'T'
}
