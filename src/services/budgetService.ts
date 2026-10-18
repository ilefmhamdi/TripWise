import { env } from '../lib/env'
import { api } from './api'
import {
  activitiesCost,
  fixedCosts,
  totalCost,
  type Plan,
  type Search,
} from '../features/trip/engine'
import type { BudgetBreakdown } from '../types/travel'

export interface ActualExpense {
  id: string
  category: 'transport' | 'lodging' | 'meals' | 'activities' | 'other'
  label: string
  amount: number
  date: string
}

export interface BudgetReport {
  estimated: BudgetBreakdown
  actualExpenses: ActualExpense[]
  actualTotal: number
  difference: number
}

const STORAGE_PREFIX = 'tripwise.demo.expenses.'

function readExpenses(tripId: string): ActualExpense[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${tripId}`)
    if (!raw) return []

    const value: unknown = JSON.parse(raw)
    return Array.isArray(value) ? (value as ActualExpense[]) : []
  } catch {
    return []
  }
}

function writeExpenses(
  tripId: string,
  expenses: ActualExpense[],
): void {
  localStorage.setItem(
    `${STORAGE_PREFIX}${tripId}`,
    JSON.stringify(expenses),
  )
}

export const budgetService = {
  calculate(plan: Plan, search: Search): BudgetBreakdown {
    const fixed = fixedCosts(plan, search)
    const total = totalCost(plan, search)
    const budget = Math.max(search.budget, 0)

    return {
      transport: fixed.flight + fixed.transport,
      lodging: fixed.lodging,
      meals: fixed.meals,
      activities: activitiesCost(plan, search),
      total,
      perPerson: total / Math.max(search.pax, 1),
      remaining: budget - total,
      percentageUsed:
        budget > 0 ? Math.round((total / budget) * 100) : 0,
      isOverBudget: total > budget,
    }
  },

  async getExpenses(tripId: string): Promise<ActualExpense[]> {
    if (env.useMock) {
      return readExpenses(tripId)
    }

    const { data } = await api.get<ActualExpense[]>(
      `/budget/trips/${encodeURIComponent(tripId)}/expenses`,
    )

    return data
  },

  async addExpense(
    tripId: string,
    input: Omit<ActualExpense, 'id' | 'date'>,
  ): Promise<ActualExpense> {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new Error('Le montant doit être supérieur à zéro.')
    }

    if (!input.label.trim()) {
      throw new Error('Veuillez saisir un libellé.')
    }

    if (!env.useMock) {
      const { data } = await api.post<ActualExpense>(
        `/budget/trips/${encodeURIComponent(tripId)}/expenses`,
        input,
      )

      return data
    }

    const expense: ActualExpense = {
      ...input,
      label: input.label.trim(),
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
    }

    writeExpenses(tripId, [expense, ...readExpenses(tripId)])

    return expense
  },

  async deleteExpense(tripId: string, expenseId: string): Promise<void> {
    if (!env.useMock) {
      await api.delete(
        `/budget/trips/${encodeURIComponent(tripId)}/expenses/${encodeURIComponent(expenseId)}`,
      )
      return
    }

    writeExpenses(
      tripId,
      readExpenses(tripId).filter((expense) => expense.id !== expenseId),
    )
  },

  async getReport(
    tripId: string,
    plan: Plan,
    search: Search,
  ): Promise<BudgetReport> {
    const estimated = this.calculate(plan, search)
    const actualExpenses = await this.getExpenses(tripId)
    const actualTotal = actualExpenses.reduce(
      (sum, expense) => sum + expense.amount,
      0,
    )

    return {
      estimated,
      actualExpenses,
      actualTotal,
      difference: actualTotal - estimated.total,
    }
  },
}