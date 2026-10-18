import { useState, type FormEvent } from 'react'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import TextField from '../components/forms/TextField'
import { balances, type Expense } from '../features/group-travel/split'
import { INTERESTS, tnd, type Interest } from '../features/trip/engine'
import { useSelectedPlan } from '../features/trip/useTrip'

interface Person { name: string; interests: Interest[] }

export default function GroupPage() {
  const plan = useSelectedPlan()
  const [people, setPeople] = useState<Person[]>([])
  const [name, setName] = useState('')
  const [picked, setPicked] = useState<Interest[]>([])
  const [votes, setVotes] = useState<Record<string, number>>({})
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [exp, setExp] = useState({ payer: '', amount: '', label: '' })

  const names = people.map((p) => p.name)
  const common = INTERESTS.filter((i) => people.length > 0 && people.every((p) => p.interests.includes(i)))
  const bal = balances(names, expenses)

  const addPerson = (e: FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n || names.includes(n)) return
    setPeople([...people, { name: n, interests: picked }])
    setName(''); setPicked([])
  }
  const addExpense = (e: FormEvent) => {
    e.preventDefault()
    const amount = Number(exp.amount)
    if (!exp.payer || !(amount > 0)) return
    setExpenses([...expenses, { payer: exp.payer, amount, label: exp.label.trim() || 'Dépense' }])
    setExp({ payer: exp.payer, amount: '', label: '' })
  }
  const vote = (id: string, d: number) => setVotes((v) => ({ ...v, [id]: (v[id] ?? 0) + d }))

  return (
    <section className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <h1 className="text-3xl font-bold text-slate-900">Voyage de groupe</h1>
      <Card>
        <h2 className="mb-3 text-lg font-semibold">Participants</h2>
        <form onSubmit={addPerson} className="space-y-3">
          <TextField label="Nom du participant" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="flex flex-wrap gap-2" role="group" aria-label="Centres d'intérêt">
            {INTERESTS.map((i) => (
              <button key={i} type="button" aria-pressed={picked.includes(i)} onClick={() => setPicked(picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i])}
                className={`rounded-full border px-3 py-1 ${picked.includes(i) ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300'}`}>{i}</button>
            ))}
          </div>
          <Button type="submit">Ajouter</Button>
        </form>
        {people.length > 0 && <p className="mt-4">Intérêts communs : <b>{common.length ? common.join(', ') : 'aucun, un arbitrage est nécessaire'}</b></p>}
        <ul className="mt-2 list-disc pl-5">{people.map((p) => <li key={p.name}>{p.name} : {p.interests.join(', ') || 'aucun intérêt indiqué'}</li>)}</ul>
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-semibold">Vote sur les activités</h2>
        {!plan ? <p className="text-slate-500">Sélectionnez d'abord un plan pour voter sur ses activités.</p> : (
          <ul className="space-y-2">
            {plan.days.flat().map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3">
                <span>{a.name}</span>
                <span className="flex items-center gap-2">
                  <Button variant="secondary" className="!px-3 !py-1" aria-label={`Pour ${a.name}`} onClick={() => vote(a.id, 1)}>Pour</Button>
                  <b className="w-6 text-center">{votes[a.id] ?? 0}</b>
                  <Button variant="secondary" className="!px-3 !py-1" aria-label={`Contre ${a.name}`} onClick={() => vote(a.id, -1)}>Contre</Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-semibold">Partage des dépenses (parts égales)</h2>
        {names.length < 2 ? <p className="text-slate-500">Ajoutez au moins deux participants.</p> : (
          <>
            <form onSubmit={addExpense} className="grid gap-3 sm:grid-cols-4">
              <select aria-label="Payeur" className="rounded-xl border border-slate-300 bg-white px-3 py-3" value={exp.payer} onChange={(e) => setExp({ ...exp, payer: e.target.value })}>
                <option value="">Payeur</option>{names.map((n) => <option key={n}>{n}</option>)}
              </select>
              <input aria-label="Montant (TND)" placeholder="Montant" type="number" min={0} className="rounded-xl border border-slate-300 px-3 py-3" value={exp.amount} onChange={(e) => setExp({ ...exp, amount: e.target.value })} />
              <input aria-label="Libellé" placeholder="Libellé" className="rounded-xl border border-slate-300 px-3 py-3" value={exp.label} onChange={(e) => setExp({ ...exp, label: e.target.value })} />
              <Button type="submit">Ajouter</Button>
            </form>
            <ul className="mt-4 space-y-1">
              {names.map((n) => <li key={n}>{n} : <b className={(bal[n] ?? 0) >= 0 ? 'text-emerald-700' : 'text-red-700'}>{(bal[n] ?? 0) >= 0 ? 'doit recevoir ' : 'doit '}{tnd(Math.abs(bal[n] ?? 0))}</b></li>)}
            </ul>
          </>
        )}
      </Card>
    </section>
  )
}