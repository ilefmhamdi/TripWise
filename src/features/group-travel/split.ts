export interface Expense { payer: string; amount: number; label: string }

// Positive balance = the group owes this person; negative = this person owes the group.
export function balances(people: string[], expenses: Expense[]): Record<string, number> {
  const share = expenses.reduce((a, e) => a + e.amount, 0) / (people.length || 1)
  const result: Record<string, number> = Object.fromEntries(people.map((p) => [p, -share]))
  expenses.forEach((e) => { result[e.payer] = (result[e.payer] ?? 0) + e.amount })
  return result
}