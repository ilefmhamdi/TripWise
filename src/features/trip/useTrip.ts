import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import {
  applyChanges,
  generatePlans,
  retime,
  type Change,
  type Plan,
  type Search,
  type StrategyKey,
} from './engine'
import { env } from '../../lib/env'
import { travelService } from '../../services/travelService'

interface TripState {
  search: Search | null
  plans: Plan[]
  selected: number | null
  history: string[]

  generate: (search: Search) => Promise<void>
  select: (index: number) => void
  removeActivity: (day: number, index: number) => void
  applyRescue: (label: string, changes: Change[]) => void
  reset: () => void
}

const patchSelected = (
  state: TripState,
  update: (plan: Plan) => Plan,
): Plan[] => {
  if (state.selected === null) return state.plans

  return state.plans.map((plan, index) =>
    index === state.selected ? update(plan) : plan,
  )
}

export const useTrip = create<TripState>()(
  persist(
    (set) => ({
      search: null,
      plans: [],
      selected: null,
      history: [],

      generate: async (search) => {
        if (!env.useMock) {
          const recommendations = await travelService.recommend({
            ...search,
            month: search.month + 1,
          })
          const strategyMap: Record<string, StrategyKey> = {
            SMART_SAVER: 'saver',
            BALANCED_TRIP: 'balanced',
            PREMIUM_ESCAPE: 'premium',
          }
          const fallback = generatePlans(search)
          const plans = recommendations.map((recommendation, index) => ({
            ...fallback[index],
            key: strategyMap[recommendation.strategy] ?? fallback[index].key,
            dest: recommendation.destination,
            score: {
              budget: recommendation.budgetScore,
              interests: recommendation.interestsScore,
              season: recommendation.seasonScore,
              overall: recommendation.compatibilityScore,
            },
          }))
          set({ search, plans, selected: null, history: [] })
          return
        }
        const plans = generatePlans(search)
        set({ search, plans, selected: null, history: [] })
      },

      select: (index) =>
        set((state) => {
          if (index < 0 || index >= state.plans.length) {
            return state
          }

          return {
            selected: index,
            history: [],
          }
        }),

      removeActivity: (day, index) =>
        set((state) => {
          if (state.selected === null) return state

          const plan = state.plans[state.selected]
          const activity = plan?.days[day]?.[index]

          if (!activity) return state

          const plans = patchSelected(state, (selectedPlan) => ({
            ...selectedPlan,
            days: retime(
              selectedPlan.days.map((activities, dayIndex) =>
                dayIndex === day
                  ? activities.filter(
                      (_, activityIndex) => activityIndex !== index,
                    )
                  : activities,
              ),
            ),
          }))

          return {
            plans,
            history: [
              ...state.history,
              `Retiré : ${activity.name} (jour ${day + 1})`,
            ],
          }
        }),

      applyRescue: (label, changes) =>
        set((state) => {
          if (state.selected === null || changes.length === 0) {
            return state
          }

          return {
            plans: patchSelected(state, (plan) =>
              applyChanges(plan, changes),
            ),
            history: [
              ...state.history,
              `${label} : ${changes.length} changement(s)`,
            ],
          }
        }),

      reset: () =>
        set({
          search: null,
          plans: [],
          selected: null,
          history: [],
        }),
    }),
    {
      name: 'tripwise.trip-state.v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        search: state.search,
        plans: state.plans,
        selected: state.selected,
        history: state.history,
      }),
    },
  ),
)

export const useSelectedPlan = () =>
  useTrip((state) =>
    state.selected === null
      ? null
      : (state.plans[state.selected] ?? null),
  )