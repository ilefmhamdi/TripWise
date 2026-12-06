import type { User } from '../types'
import { env } from '../lib/env'
import { api } from './api'

export interface TravelProfile {
  firstName: string
  lastName: string
  displayName: string
  username: string
  email: string
  pendingEmail: string | null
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

interface ApiAccount {
  id: string
  fullName: string
  displayName: string | null
  username: string | null
  email: string
  pendingEmail: string | null
  role: User['role']
  plan: User['subscription']
  emailVerified: boolean
  mfaEnabled: boolean
  avatarUrl: string | null
  phone: string | null
  dateOfBirth: string | null
  country: string | null
  city: string | null
  preferredLanguage: string | null
  timeZone: string | null
}

interface ApiTravelProfile {
  travelBudget: number | string | null
  travelTypes: string[]
  preferredDestinations: string[]
  interests: string[]
  accommodationStyle: string | null
  transportPreference: string | null
  travelersCount: number
  specialConstraints: string | null
  priority: 'SAVINGS' | 'BALANCE' | 'COMFORT'
}

const STORAGE_KEY = 'tripwise-demo-profile'
const storageKey = (user: User | null) => `${STORAGE_KEY}:${user?.id ?? user?.email ?? 'anonymous'}`

const fallbackBaseProfile = (user: User | null): Pick<TravelProfile, 'firstName' | 'lastName' | 'displayName' | 'username' | 'email' | 'pendingEmail' | 'phone' | 'country' | 'city' | 'preferredLanguage' | 'timeZone' | 'emailVerified' | 'mfaEnabled' | 'tripMiles' | 'subscription'> => ({
  firstName: user?.fullName?.trim().split(/\s+/)[0] ?? 'Sami',
  lastName: user?.fullName?.trim().split(/\s+/).slice(1).join(' ') ?? 'Ben Ali',
  displayName: user?.displayName ?? user?.fullName?.trim().split(/\s+/)[0] ?? 'Sami',
  username: user?.username ?? 'samib',
  email: user?.email ?? 'sami@example.com',
  pendingEmail: null,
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
  photoUrl: user?.avatarUrl ?? null,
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
    const raw = window.localStorage.getItem(storageKey(user))
    if (!raw) return fallback

    const parsed = JSON.parse(raw) as Partial<TravelProfile>
    return { ...fallback, ...parsed }
  } catch {
    return fallback
  }
}

export function saveUserProfile(profile: TravelProfile, user: User | null) {
  if (typeof window === 'undefined') return profile

  window.localStorage.setItem(storageKey(user), JSON.stringify(profile))
  return profile
}

function fromApiAccount(account: ApiAccount): User {
  return {
    id: account.id,
    fullName: account.fullName,
    email: account.email,
    role: account.role,
    subscription: account.plan,
    displayName: account.displayName ?? undefined,
    username: account.username ?? undefined,
    phone: account.phone ?? undefined,
    dateOfBirth: account.dateOfBirth ?? undefined,
    country: account.country ?? undefined,
    city: account.city ?? undefined,
    preferredLanguage: account.preferredLanguage ?? undefined,
    timeZone: account.timeZone ?? undefined,
    avatarUrl: account.avatarUrl,
    emailVerified: account.emailVerified,
    mfaEnabled: account.mfaEnabled,
  }
}

export async function fetchUserProfile(user: User | null): Promise<{ profile: TravelProfile; user: User } | null> {
  if (env.useMock) return null
  const [{ data: account }, { data: travel }] = await Promise.all([
    api.get<ApiAccount>('/users/me'),
    api.get<ApiTravelProfile | null>('/profile/travel'),
  ])
  const [firstName = '', ...lastName] = account.fullName.trim().split(/\s+/)
  const profile: TravelProfile = {
    ...emptyProfile(user),
    firstName,
    lastName: lastName.join(' '),
    displayName: account.displayName ?? firstName,
    username: account.username ?? '',
    email: account.email,
    pendingEmail: account.pendingEmail,
    phone: account.phone ?? '',
    dateOfBirth: account.dateOfBirth?.slice(0, 10) ?? '',
    country: account.country ?? '',
    city: account.city ?? '',
    preferredLanguage: account.preferredLanguage ?? '',
    timeZone: account.timeZone ?? '',
    photoUrl: account.avatarUrl,
    emailVerified: account.emailVerified,
    mfaEnabled: account.mfaEnabled,
    subscription: account.plan,
    travelBudget: travel?.travelBudget == null ? '' : String(travel.travelBudget),
    travelTypes: travel?.travelTypes ?? [],
    preferredDestinations: (travel?.preferredDestinations ?? []).join(', '),
    interests: travel?.interests ?? [],
    accommodationStyle: travel?.accommodationStyle ?? '',
    transportPreference: travel?.transportPreference ?? '',
    travelersCount: travel?.travelersCount ?? 1,
    specialConstraints: travel?.specialConstraints ?? '',
    priority: travel?.priority === 'SAVINGS' ? 'Économies' : travel?.priority === 'COMFORT' ? 'Confort' : 'Équilibre',
  }
  return { profile, user: fromApiAccount(account) }
}

export async function saveUserProfileToApi(
  profile: TravelProfile,
  emailDraft: string,
  originalPhotoUrl: string | null,
): Promise<{ profile: TravelProfile; user: User }> {
  const priority = profile.priority === 'Économies' ? 'SAVINGS' : profile.priority === 'Confort' ? 'COMFORT' : 'BALANCE'
  const normalizedEmail = emailDraft.trim().toLowerCase()
  const photoChanged = profile.photoUrl !== originalPhotoUrl
  const travelBudget = profile.travelBudget.trim() === '' ? null : Number(profile.travelBudget)
  if (travelBudget !== null && (!Number.isFinite(travelBudget) || travelBudget < 0)) {
    throw new Error('Invalid travel budget')
  }

  const travelRequest = api.put<ApiTravelProfile>('/profile/travel', {
    travelBudget,
    travelTypes: profile.travelTypes,
    preferredDestinations: profile.preferredDestinations.split(',').map((item) => item.trim()).filter(Boolean),
    interests: profile.interests,
    accommodationStyle: profile.accommodationStyle,
    transportPreference: profile.transportPreference,
    travelersCount: profile.travelersCount,
    specialConstraints: profile.specialConstraints,
    priority,
  })
  const accountRequest = api.patch<ApiAccount>('/users/me', {
    fullName: `${profile.firstName} ${profile.lastName}`.trim(),
    displayName: profile.displayName.trim() || null,
    username: profile.username.trim() || null,
    phone: profile.phone.trim() || null,
    dateOfBirth: profile.dateOfBirth || null,
    country: profile.country.trim() || null,
    city: profile.city.trim() || null,
    preferredLanguage: profile.preferredLanguage.trim() || null,
    timeZone: profile.timeZone.trim() || null,
    ...(photoChanged && profile.photoUrl === null ? { avatarUrl: null } : {}),
  })
  const photoRequest = photoChanged && profile.photoUrl
    ? (async () => {
      if (!profile.photoUrl?.startsWith('data:image/')) throw new Error('Unsupported profile image')
      const blob = await fetch(profile.photoUrl).then((response) => response.blob())
      const formData = new FormData()
      formData.append('avatar', blob, 'profile-image')
      const { data } = await api.post<{ avatarUrl: string }>('/users/me/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return data.avatarUrl
    })()
    : Promise.resolve(profile.photoUrl)

  const cancelPendingEmail = Boolean(profile.pendingEmail)
    && (!normalizedEmail || normalizedEmail === profile.email)
  const emailChanged = Boolean(normalizedEmail)
    && normalizedEmail !== profile.email
    && normalizedEmail !== profile.pendingEmail
  const emailRequest = cancelPendingEmail
    ? api.delete('/users/me/email').then(() => null)
    : emailChanged
      ? api.post<{ pendingEmail: string }>('/users/me/email', { email: normalizedEmail }).then(({ data }) => data.pendingEmail)
      : Promise.resolve(profile.pendingEmail)

  const [, { data: account }, avatarUrl, pendingEmail] = await Promise.all([travelRequest, accountRequest, photoRequest, emailRequest])
  const savedAvatarUrl = photoChanged ? avatarUrl : account.avatarUrl
  const updatedUser = fromApiAccount({ ...account, avatarUrl: savedAvatarUrl, pendingEmail })
  return {
    profile: {
      ...profile,
      email: account.email,
      pendingEmail,
      photoUrl: savedAvatarUrl,
      displayName: account.fullName.split(/\s+/)[0] ?? profile.displayName,
    },
    user: updatedUser,
  }
}

export function buildInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'T'
}
