export type PlanCode = 'EXPLORER' | 'PLUS' | 'VIP'

const rank: Record<PlanCode, number> = { EXPLORER: 0, PLUS: 1, VIP: 2 }

export const entitlements = {
  savedTrips: { EXPLORER: 3, PLUS: 30, VIP: 100 } as Record<PlanCode, number>,
  groupTrips: { EXPLORER: false, PLUS: true, VIP: true } as Record<PlanCode, boolean>,
  pdfExport: { EXPLORER: false, PLUS: true, VIP: true } as Record<PlanCode, boolean>,
  twinUnlimited: { EXPLORER: false, PLUS: true, VIP: true } as Record<PlanCode, boolean>,
}

export function hasPlan(actual: PlanCode, required: PlanCode): boolean {
  return rank[actual] >= rank[required]
}
