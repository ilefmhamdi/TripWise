export const LEVELS = [
  { name: 'Silver', min: 0 },
  { name: 'Gold', min: 500 },
  { name: 'Platinum', min: 1500 },
  { name: 'Elite', min: 4000 },
] as const

// Display only: the backend validates levels and points (an AI model never grants them).
export function loyaltyLevel(points: number) {
  const idx = LEVELS.reduce((acc, l, i) => (points >= l.min ? i : acc), 0)
  const next = LEVELS[idx + 1]
  return { level: LEVELS[idx].name, next: next ? { name: next.name, missing: next.min - points } : null }
}