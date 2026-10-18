import Card from '../../../components/ui/Card'
import ErrorMessage from '../../../components/ui/ErrorMessage'
import { activitiesCost, fixedCosts, tnd, totalCost, type Plan, type Search } from '../engine'

export default function BudgetTab({ plan, search }: { plan: Plan; search: Search }) {
  const f = fixedCosts(plan, search)
  const total = totalCost(plan, search)
  const parts = [
    { label: 'Transport', v: f.flight + f.transport, c: 'bg-teal-600' },
    { label: 'Hébergement', v: f.lodging, c: 'bg-amber-500' },
    { label: 'Repas', v: f.meals, c: 'bg-sky-600' },
    { label: 'Activités', v: activitiesCost(plan, search), c: 'bg-rose-600' },
  ]
  return (
    <Card>
      <p className="text-2xl font-bold">{tnd(total)}</p>
      <p className="text-slate-600">{tnd(total / search.pax)} par personne · budget {tnd(search.budget)} · estimation</p>
      <div role="img" aria-label="Répartition du budget" className="my-4 flex h-4 overflow-hidden rounded-full">
        {parts.map((p) => <span key={p.label} className={p.c} style={{ width: `${(p.v / total) * 100}%` }} />)}
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2"><span className={`h-3 w-3 rounded ${p.c}`} />{p.label} : {tnd(p.v)}</li>
        ))}
      </ul>
      <div className="mt-4">
        {total > search.budget ? (
          <ErrorMessage message={`Dépassement de ${tnd(total - search.budget)}. Essayez TripTwin ou Travel Rescue.`} />
        ) : total > search.budget * 0.9 ? (
          <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Attention : plus de 90 % du budget est utilisé.</p>
        ) : (
          <p className="text-emerald-700">Marge de sécurité : {tnd(search.budget - total)}.</p>
        )}
      </div>
    </Card>
  )
}