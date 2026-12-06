import type {
  Interest,
  Plan,
  Search,
  StrategyKey,
} from '../features/trip/engine'

export interface SavedTrip {
  id: string
  title: string
  destination: string
  strategy: StrategyKey
  search: Search
  plan: Plan
  createdAt: string
  updatedAt: string
}

export interface BudgetBreakdown {
  transport: number
  lodging: number
  meals: number
  activities: number
  total: number
  perPerson: number
  remaining: number
  percentageUsed: number
  isOverBudget: boolean
}

export interface TravelRecommendation {
  id: string
  destination: string
  strategy: StrategyKey
  title: string
  estimatedCost: number
  costPerPerson: number
  compatibilityScore: number
  budgetScore: number
  interestsScore: number
  seasonScore: number
  explanation: string[]
  withinBudget: boolean
}

export interface TravelSearchPayload extends Search {
  originName?: string
  destination?: string
  surpriseMe?: boolean
}

export interface CreateTripPayload {
  searchRequestId: string
  strategy: 'SMART_SAVER' | 'BALANCED_TRIP' | 'PREMIUM_ESCAPE' | 'SURPRISE_ME'
  title: string
  search?: TravelSearchPayload
  plan?: Plan
}

export interface GroupParticipant {
  id: string
  name: string
  interests: Interest[]
}

export interface GroupVote {
  activityId: string
  participantId: string
  value: 1 | -1
}

export interface GroupExpense {
  id: string
  payer: string
  amount: number
  label: string
  createdAt: string
}

export interface RescueAlternative {
  id: string
  title: string
  reason: string
  estimatedSavings: number
  changes: string[]
}

export interface ApiErrorResponse {
  message?: string
  errors?: Record<string, string>
}