import { describe, expect, it } from 'vitest'
import { balances } from '../features/group-travel/split'
import { loyaltyLevel } from '../features/loyalty/levels'
import { applyChanges, generatePlans, rescueProposals, totalCost, type Search } from '../features/trip/engine'

const s: Search = { budget: 6000, dep: 1, month: 3, days: 5, pax: 2, interests: ['culture', 'gastronomie'] }

describe('engine', () => {
  it('returns three plans on distinct destinations', () => {
    const plans = generatePlans(s)
    expect(plans).toHaveLength(3)
    expect(new Set(plans.map((p) => p.dest)).size).toBe(3)
  })
  it('rain mode replaces outdoor activities by indoor ones', () => {
    const p = generatePlans(s)[1]
    const after = applyChanges(p, rescueProposals(p, 'rain'))
    expect(after.days.flat().filter((x) => !x.indoor).length).toBeLessThanOrEqual(p.days.flat().filter((x) => !x.indoor).length)
  })
  it('budget mode never increases the total', () => {
    const p = generatePlans(s)[2]
    expect(totalCost(applyChanges(p, rescueProposals(p, 'budget')), s)).toBeLessThanOrEqual(totalCost(p, s))
  })
})

describe('group and loyalty', () => {
  it('splits expenses equally', () => {
    const b = balances(['A', 'B'], [{ payer: 'A', amount: 100, label: 'x' }])
    expect(b).toEqual({ A: 50, B: -50 })
  })
  it('computes loyalty levels', () => {
    expect(loyaltyLevel(0).level).toBe('Silver')
    expect(loyaltyLevel(620).level).toBe('Gold')
    expect(loyaltyLevel(4000).next).toBeNull()
  })
})