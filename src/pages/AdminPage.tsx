import { useEffect, useMemo, useState } from 'react'
import Card from '../components/ui/Card'
import { generatePlans, totalCost, type Search } from '../features/trip/engine'
import { env } from '../lib/env'
import { premiumService } from '../services/premiumService'

const USERS = [
  { name: 'Sami Ben Ali', role: 'TRAVELER', plan: 'PLUS' },
  { name: 'Leila Trabelsi', role: 'SUPPORT', plan: 'EXPLORER' },
  { name: 'Admin', role: 'ADMIN', plan: 'VIP' },
]

export default function AdminPage() {
  const [liveUsers, setLiveUsers] = useState<typeof USERS>([])
  const [liveStats, setLiveStats] = useState<{ users: number; trips: number } | null>(null)
  useEffect(() => {
    if (env.useMock) return
    void premiumService.getAdminUsers().then((users) => {
      if (!Array.isArray(users)) return
      setLiveUsers(users.map((u: unknown) => {
        const user = u as { fullName: string; role: string; plan: string }
        return { name: user.fullName, role: user.role, plan: user.plan } as (typeof USERS)[number]
      }))
    }).catch(() => undefined)
    void premiumService.getAdminStats().then((stats) => {
      if (stats && typeof stats === 'object' && 'users' in stats && 'trips' in stats) {
        setLiveStats({ users: Number(stats.users), trips: Number(stats.trips) })
      }
    }).catch(() => undefined)
  }, [])
  // Model monitoring on synthetic searches: share of plans that respect the budget.
  const budgetRate = useMemo(() => {
    let ok = 0, n = 0
    for (const budget of [3000, 4500, 6000, 8000, 10000]) {
      for (const pax of [1, 2, 4]) {
        const s: Search = { budget, dep: 1, month: 3, days: 5, pax, interests: ['culture'] }
        for (const p of generatePlans(s)) { n++; if (totalCost(p, s) <= budget) ok++ }
      }
    }
    return Math.round((100 * ok) / n)
  }, [])
  return (
    <section className="mx-auto max-w-5xl space-y-6 px-6 py-10">
      <h1 className="text-3xl font-bold text-slate-900">Administration</h1>
      <div className="grid gap-5 sm:grid-cols-3">
        <Card><p className="text-sm text-slate-500">Utilisateurs</p><p className="text-3xl font-bold">{env.useMock ? USERS.length : (liveStats?.users ?? liveUsers.length)}</p></Card>
        <Card><p className="text-sm text-slate-500">Plans dans le budget</p><p className="text-3xl font-bold">{budgetRate} %</p><p className="text-xs text-slate-500">Données synthétiques</p></Card>
        <Card><p className="text-sm text-slate-500">Destinations au catalogue</p><p className="text-3xl font-bold">5</p></Card>
      </div>
      <Card>
        <h2 className="mb-3 text-lg font-semibold">Utilisateurs</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left"><thead><tr className="border-b border-slate-200"><th className="py-2">Nom</th><th>Rôle</th><th>Abonnement</th></tr></thead>
            <tbody>{(env.useMock ? USERS : liveUsers).map((u) => <tr key={u.name} className="border-b border-slate-100"><td className="py-2">{u.name}</td><td>{u.role}</td><td>{u.plan}</td></tr>)}</tbody></table>
        </div>
      </Card>
    </section>
  )
}