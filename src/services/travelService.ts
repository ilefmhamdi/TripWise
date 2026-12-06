import { env } from '../lib/env'
import { api } from './api'
import {
  generatePlans,
  totalCost,
  STRATEGIES,
  type Plan,
  type Search,
} from '../features/trip/engine'
import type {
  CreateTripPayload,
  SavedTrip,
  TravelRecommendation,
  TravelSearchPayload,
} from '../types/travel'

const STORAGE_KEY = 'tripwise.demo.saved-trips'

function readSavedTrips(): SavedTrip[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []

    const value: unknown = JSON.parse(raw)
    return Array.isArray(value) ? (value as SavedTrip[]) : []
  } catch {
    return []
  }
}

function writeSavedTrips(trips: SavedTrip[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(trips))
}

function explainPlan(plan: Plan, search: Search): string[] {
  const reasons: string[] = []

  reasons.push(
    `Stratégie : ${STRATEGIES[plan.key].label}.`,
  )

  reasons.push(
    `Compatibilité globale : ${plan.score.overall} %.`,
  )

  reasons.push(
    `Compatibilité avec les intérêts : ${plan.score.interests} %.`,
  )

  reasons.push(
    `Compatibilité avec la saison : ${plan.score.season} %.`,
  )

  const cost = totalCost(plan, search)

  reasons.push(
    cost <= search.budget
      ? 'Le coût estimé respecte le budget indiqué.'
      : 'Le coût estimé dépasse le budget indiqué.',
  )

  reasons.push(
    'Les coûts sont estimatifs et ne représentent pas des tarifs ou disponibilités vérifiés.',
  )

  return reasons
}

function toRecommendation(
  plan: Plan,
  search: Search,
): TravelRecommendation {
  const estimatedCost = totalCost(plan, search)

  return {
    id: `${plan.dest}-${plan.key}`,
    destination: plan.dest,
    strategy: plan.key,
    title: STRATEGIES[plan.key].label,
    estimatedCost,
    costPerPerson: estimatedCost / Math.max(search.pax, 1),
    compatibilityScore: plan.score.overall,
    budgetScore: plan.score.budget,
    interestsScore: plan.score.interests,
    seasonScore: plan.score.season,
    explanation: explainPlan(plan, search),
    withinBudget: estimatedCost <= search.budget,
  }
}

export const travelService = {
  searchRequestId: null as string | null,
  lastTripId: null as string | null,
  async recommend(
    search: TravelSearchPayload,
  ): Promise<TravelRecommendation[]> {
    if (env.useMock) {
      return generatePlans(search).map((plan) =>
        toRecommendation(plan, search),
      )
    }

    const { data } = await api.post<{ searchRequestId: string; recommendations: TravelRecommendation[] }>(
      '/travel/recommendations',
      search,
    )
    this.searchRequestId = data.searchRequestId
    return data.recommendations
  },

  async listTrips(): Promise<SavedTrip[]> {
    if (env.useMock) return readSavedTrips()

    const { data } = await api.get<{ items: ApiTrip[] } | ApiTrip[]>('/travel/trips')
    const items = Array.isArray(data) ? data : data.items
    return items.map((trip) => {
      const now = new Date().toISOString()
      return {
        id: trip.id,
        title: trip.title,
        destination: trip.destination?.name ?? trip.destinationId ?? trip.title,
        strategy: trip.strategy === 'SMART_SAVER' ? 'saver' : trip.strategy === 'PREMIUM_ESCAPE' ? 'premium' : 'balanced',
        search: trip.searchSnapshot ?? { budget: Number(trip.budget), dep: Number(trip.departureFactor), month: (trip.departureMonth ?? 1) - 1, days: trip.durationDays ?? 1, pax: trip.travelers ?? 1, interests: [] },
        plan: trip.plan ?? trip.searchSnapshot?.plan,
        createdAt: trip.createdAt ?? now,
        updatedAt: trip.updatedAt ?? now,
      } as SavedTrip
    })
  },

  async getTrip(id: string): Promise<SavedTrip> {
    if (env.useMock) {
      const trip = readSavedTrips().find((item) => item.id === id)

      if (!trip) {
        throw new Error('Voyage introuvable.')
      }

      return trip
    }

    const { data } = await api.get<SavedTrip>(
      `/travel/trips/${encodeURIComponent(id)}`,
    )

    return data
  },

  async saveTrip(payload: CreateTripPayload): Promise<SavedTrip> {
    if (!env.useMock) {
      if (!this.searchRequestId) throw new Error('Générez d’abord des recommandations.')
      const { data } = await api.post<ApiTrip & { destinationId: string }>('/travel/trips', {
        searchRequestId: payload.searchRequestId,
        strategy: payload.strategy,
        title: payload.title,
      })
      this.lastTripId = data.id
      const now = new Date().toISOString()
      return {
        id: data.id,
        title: data.title,
        destination: data.destination?.name ?? data.destinationId,
        strategy: payload.plan?.key ?? 'balanced',
        search: payload.search ?? { budget: 0, dep: 1, month: 0, days: 1, pax: 1, interests: [] },
        plan: payload.plan,
        createdAt: data.createdAt ?? now,
        updatedAt: data.updatedAt ?? now,
      } as SavedTrip
    }

    if (!payload.plan || !payload.search) throw new Error('Données locales du voyage manquantes.')
    const trips = readSavedTrips()
    const now = new Date().toISOString()

    const trip: SavedTrip = {
      id: crypto.randomUUID(),
      title: payload.title.trim() || `Voyage à ${payload.plan.dest}`,
      destination: payload.plan.dest,
      strategy: payload.plan.key,
      search: payload.search,
      plan: payload.plan,
      createdAt: now,
      updatedAt: now,
    }

    writeSavedTrips([trip, ...trips])
    this.lastTripId = trip.id

    return trip
  },

  async deleteTrip(id: string): Promise<void> {
    if (!env.useMock) {
      await api.delete(`/travel/trips/${encodeURIComponent(id)}`)
      return
    }

    writeSavedTrips(readSavedTrips().filter((trip) => trip.id !== id))
  },
}

interface ApiTrip {
  id: string
  title: string
  destinationId?: string
  destination?: { name?: string }
  strategy?: 'SMART_SAVER' | 'BALANCED_TRIP' | 'PREMIUM_ESCAPE' | 'SURPRISE_ME'
  searchSnapshot?: TravelSearchPayload & { plan?: Plan }
  budget?: number
  departureFactor?: number
  departureMonth?: number
  durationDays?: number
  travelers?: number
  plan?: Plan
  createdAt?: string
  updatedAt?: string
}