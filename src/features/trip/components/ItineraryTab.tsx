import Button from '../../../components/ui/Button'
import Card from '../../../components/ui/Card'
import { tnd, type Plan, type Search } from '../engine'
import { useTrip } from '../useTrip'

export default function ItineraryTab({ plan, search }: { plan: Plan; search: Search }) {
  const remove = useTrip((s) => s.removeActivity)
  return (
    <div className="space-y-4">
      {plan.days.map((d, i) => (
        <Card key={i}>
          <h2 className="text-lg font-semibold">Jour {i + 1}</h2>
          {d.length === 0 && <p className="mt-2 text-slate-500">Journée libre.</p>}
          {d.map((x, j) => (
            <div key={x.id} className="mt-3 grid grid-cols-[4rem_1fr_auto] items-center gap-3 border-t border-slate-200 pt-3">
              <time className="font-semibold text-blue-700">{x.time}</time>
              <div>
                {x.name}
                <span className="block text-sm text-slate-500">{x.tag} · {x.indoor ? 'intérieur' : 'extérieur'} · trajet {x.travelMin} min</span>
              </div>
              <div className="flex items-center gap-2">
                <span>{x.cost ? tnd(x.cost * search.pax) : 'Gratuit'}</span>
                <Button variant="secondary" className="!px-3 !py-1 text-sm" aria-label={`Retirer ${x.name}`} onClick={() => remove(i, j)}>Retirer</Button>
              </div>
            </div>
          ))}
        </Card>
      ))}
      <Button variant="secondary" onClick={() => window.print()}>Exporter en PDF</Button>
    </div>
  )
}