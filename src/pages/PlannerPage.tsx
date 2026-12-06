import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import ErrorMessage from '../components/ui/ErrorMessage'
import TextField from '../components/forms/TextField'
import { INTERESTS, MONTHS, seasonOk, tnd, totalCost, STRATEGIES, type Interest, type Search } from '../features/trip/engine'
import { useTrip } from '../features/trip/useTrip'

const STRIPE = { saver: 'bg-blue-500', balanced: 'bg-saffron-400', premium: 'bg-coral-500' } as const
const DEPARTURES = [['Tunis', 1], ['Sfax', 1.05], ['Monastir', 1.05], ['Djerba', 1.1]] as const

export default function PlannerPage() {
  const { plans, search, generate, select } = useTrip()
  const navigate = useNavigate()
  const [form, setForm] = useState<Search>(search ?? { budget: 6000, dep: 1, month: new Date().getMonth(), days: 5, pax: 2, interests: ['culture', 'gastronomie'] })
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof Search>(k: K, v: Search[K]) => setForm((f) => ({ ...f, [k]: v }))
  const toggle = (i: Interest) => set('interests', form.interests.includes(i) ? form.interests.filter((x) => x !== i) : [...form.interests, i])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!(form.budget >= 500)) return setError('Budget minimum : 500 TND.')
    setError(null)
    try {
      await generate(form)
    } catch {
      setError('Impossible de contacter le serveur de recommandations.')
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="text-3xl font-bold text-slate-900">Planifier un voyage</h1>
      <Card className="mt-6">
        <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2" noValidate>
          {error && <div className="sm:col-span-2"><ErrorMessage message={error} /></div>}
          <TextField label="Budget total (TND)" type="number" min={500} step={100} value={form.budget} onChange={(e) => set('budget', Number(e.target.value))} />
          <div>
            <label htmlFor="dep" className="mb-1 block text-sm font-semibold">Ville de départ</label>
            <select id="dep" className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3" value={form.dep} onChange={(e) => set('dep', Number(e.target.value))}>
              {DEPARTURES.map(([n, f]) => <option key={n} value={f}>{n}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="month" className="mb-1 block text-sm font-semibold">Mois de départ</label>
            <select id="month" className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3" value={form.month} onChange={(e) => set('month', Number(e.target.value))}>
              {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="days" className="mb-1 block text-sm font-semibold">Durée : {form.days} jours · Voyageurs : {form.pax}</label>
            <input id="days" type="range" min={3} max={10} value={form.days} onChange={(e) => set('days', Number(e.target.value))} className="w-full" />
            <input aria-label="Nombre de voyageurs" type="range" min={1} max={6} value={form.pax} onChange={(e) => set('pax', Number(e.target.value))} className="w-full" />
          </div>
          <fieldset className="sm:col-span-2">
            <legend className="mb-2 text-sm font-semibold">Centres d'intérêt</legend>
            <div className="flex flex-wrap gap-2">
              {INTERESTS.map((i) => (
                <button key={i} type="button" aria-pressed={form.interests.includes(i)} onClick={() => toggle(i)}
                  className={`rounded-full border px-4 py-2 ${form.interests.includes(i) ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white'}`}>{i}</button>
              ))}
            </div>
          </fieldset>
          <div className="sm:col-span-2"><Button type="submit">Générer trois plans</Button>
            <p className="mt-2 text-sm text-slate-500">Prix estimés à partir de données synthétiques. Aucune disponibilité n'est confirmée.</p></div>
        </form>
      </Card>

      {search && (
        <div className="mt-8 grid gap-5 md:grid-cols-3" aria-live="polite">
          {plans.map((p, i) => {
            const t = totalCost(p, search), ok = t <= search.budget
            return (
              <Card key={p.key} className="flex flex-col gap-3 overflow-hidden"><div className={`-mx-6 -mt-6 mb-1 h-3 ${STRIPE[p.key]}`} />
                <div className="flex items-start justify-between">
                  <div><p className="text-sm font-semibold text-slate-500">{STRATEGIES[p.key].label}</p><h2 className="text-xl font-bold">{p.dest}</h2></div>
                  <p className="font-display text-4xl font-bold text-coral-600" aria-label={`Compatibilité ${p.score.overall} pour cent`}>{p.score.overall}%</p>
                </div>
                <p className="text-2xl font-bold">{tnd(t)}</p>
                <p className={ok ? 'text-emerald-700' : 'text-red-700'}>{ok ? 'Dans le budget' : `Dépasse de ${tnd(t - search.budget)}`} · {tnd(t / search.pax)} / pers.</p>
                {([['Budget', p.score.budget], ['Intérêts', p.score.interests], ['Saison', p.score.season]] as const).map(([l, v]) => (
                  <div key={l}><div className="flex justify-between text-sm"><span>{l}</span><span>{v}/100</span></div>
                    <div className="h-2 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-blue-600" style={{ width: `${v}%` }} /></div></div>
                ))}
                <p className="text-sm text-slate-600">{seasonOk(p.dest, search.month) ? `${MONTHS[search.month]} fait partie des meilleurs mois.` : `${MONTHS[search.month]} n'est pas la meilleure saison.`}</p>
                <Button className="mt-auto" onClick={() => { select(i); navigate('/trip') }}>Voir l'itinéraire</Button>
              </Card>
            )
          })}
        </div>
      )}
    </section>
  )
}