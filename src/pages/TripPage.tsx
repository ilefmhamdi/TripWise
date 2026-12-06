import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Save, CheckCircle2 } from 'lucide-react'
import Button from '../components/ui/Button'
import { travelService } from '../services/travelService'
import { STRATEGIES, tnd, totalCost } from '../features/trip/engine'
import EmptyState from '../components/ui/EmptyState'
import Tabs from '../components/ui/Tabs'
import BudgetTab from '../features/trip/components/BudgetTab'
import ItineraryTab from '../features/trip/components/ItineraryTab'
import RescueTab from '../features/trip/components/RescueTab'
import TwinTab from '../features/trip/components/TwinTab'
import { useSelectedPlan, useTrip } from '../features/trip/useTrip'

const TABS = ['Itinéraire', 'Budget', 'TripTwin', 'Travel Rescue'] as const

export default function TripPage() {
  const plan = useSelectedPlan()
  const search = useTrip((s) => s.search)
  const [tab, setTab] = useState<(typeof TABS)[number]>('Itinéraire')
  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)

  const saveTrip = async () => {
    if (!plan || !search || saving) return
    setSaving(true)
    setSaveMessage(null)
    try {
      const strategyMap = { saver: 'SMART_SAVER', balanced: 'BALANCED_TRIP', premium: 'PREMIUM_ESCAPE' } as const
      await travelService.saveTrip({
        searchRequestId: travelService.searchRequestId ?? '',
        strategy: strategyMap[plan.key],
        title: `Voyage à ${plan.dest}`,
        search,
        plan,
      })
      setSaveMessage('Voyage sauvegardé dans votre carnet.')
    } catch {
      setSaveMessage('Impossible de sauvegarder le voyage. Réessayez.')
    } finally {
      setSaving(false)
    }
  }

  if (!plan || !search) {
    return (
      <section className="mx-auto max-w-3xl px-6 py-12">
        <EmptyState title="Aucun plan sélectionné" hint="Générez trois plans, puis choisissez-en un."
          action={<Link to="/plan" className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white">Planifier un voyage</Link>} />
      </section>
    )
  }
  return (
<section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
  <div className="mb-6 rounded-3xl border border-slate-200 bg-white p-5 sm:p-7">
    <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
      <div><p className="text-xs font-bold uppercase tracking-[.18em] text-coral-600">Votre itinéraire personnalisé</p><h1 className="mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">{plan.dest}</h1><p className="mt-2 text-slate-600">{STRATEGIES[plan.key].label} · {search.days} jours · {search.pax} voyageur{search.pax > 1 ? 's' : ''}</p></div>
      <div className="flex flex-wrap gap-2 print:hidden"><Button variant="secondary" onClick={() => window.print()}><Download size={16} /> Exporter / PDF</Button><Button onClick={() => void saveTrip()} loading={saving}><Save size={16} /> Sauvegarder</Button></div>
    </div>
    <div className="mt-5 grid gap-3 sm:grid-cols-3"><div className="rounded-2xl bg-slate-50 p-4"><p className="text-sm text-slate-500">Budget estimé</p><p className="mt-1 text-xl font-bold">{tnd(totalCost(plan, search))}</p></div><div className="rounded-2xl bg-slate-50 p-4"><p className="text-sm text-slate-500">Par personne</p><p className="mt-1 text-xl font-bold">{tnd(totalCost(plan, search) / search.pax)}</p></div><div className="rounded-2xl bg-blue-50 p-4"><p className="text-sm text-blue-700">Compatibilité</p><p className="mt-1 text-xl font-bold text-blue-800">{plan.score.overall}%</p></div></div>
    {saveMessage && <p role="status" className="print:hidden mt-3 flex items-center gap-2 text-sm font-medium text-slate-700">{saveMessage.startsWith('Voyage sauvegardé') && <CheckCircle2 size={16} className="text-emerald-600" />}{saveMessage}</p>}
    <p className="mt-3 text-xs text-slate-500">Les coûts sont des estimations de démonstration et ne confirment aucune disponibilité.</p>
  </div>

  <Tabs<(typeof TABS)[number]>
    tabs={TABS}
    value={tab}
    onChange={setTab}
  />

  {tab === 'Itinéraire' && (
    <ItineraryTab plan={plan} search={search} />
  )}

  {tab === 'Budget' && (
    <BudgetTab plan={plan} search={search} />
  )}

  {tab === 'TripTwin' && (
    <TwinTab plan={plan} search={search} />
  )}

  {tab === 'Travel Rescue' && (
    <RescueTab plan={plan} />
  )}
</section>
  )
}