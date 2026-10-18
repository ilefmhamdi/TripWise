import { useState } from 'react'
import Card from '../../../components/ui/Card'
import { fixedCosts, STRATEGIES, tnd, totalCost, type Plan, type Search } from '../engine'

export default function TwinTab({ plan, search }: { plan: Plan; search: Search }) {
  const paidActs = plan.days.flat().filter((x) => x.cost > 0).sort((a, b) => a.cost - b.cost)
  const [nightly, setNightly] = useState(STRATEGIES[plan.key].night)
  const [paid, setPaid] = useState(paidActs.length)
  const f = fixedCosts(plan, search, nightly)
  const sim = f.flight + f.lodging + f.meals + f.transport + paidActs.slice(0, paid).reduce((a, x) => a + x.cost, 0) * search.pax
  const current = totalCost(plan, search)
  return (
    <Card className="space-y-5">
      <p className="text-slate-600">Testez un scénario sans modifier votre plan. Les activités les moins chères sont conservées en premier.</p>
      <div>
        <label htmlFor="nightly" className="font-semibold">Hébergement : {nightly} TND / chambre / nuit</label>
        <input id="nightly" type="range" min={25} max={220} step={5} value={nightly} onChange={(e) => setNightly(Number(e.target.value))} className="w-full" />
      </div>
      <div>
        <label htmlFor="paid" className="font-semibold">Activités payantes : {paid} sur {paidActs.length}</label>
        <input id="paid" type="range" min={0} max={paidActs.length} value={paid} onChange={(e) => setPaid(Number(e.target.value))} className="w-full" />
      </div>
      <p>Plan actuel : <b>{tnd(current)}</b> · Simulation : <b>{tnd(sim)}</b> · Écart : <b>{sim - current >= 0 ? '+' : ''}{tnd(sim - current)}</b></p>
      <p className={sim <= search.budget ? 'text-emerald-700' : 'text-red-700'}>
        {sim <= search.budget ? `Dans le budget, marge de ${tnd(search.budget - sim)}.` : `Dépasse le budget de ${tnd(sim - search.budget)}.`}
      </p>
    </Card>
  )
}