import { useState } from 'react'
import Button from '../../../components/ui/Button'
import Card from '../../../components/ui/Card'
import { rescueProposals, type Plan, type RescueMode } from '../engine'
import { useTrip } from '../useTrip'

const MODES: { key: RescueMode; label: string }[] = [
  { key: 'rain', label: 'Il pleut' },
  { key: 'budget', label: 'Budget réduit' },
  { key: 'time', label: "J'ai perdu deux heures" },
]

export default function RescueTab({ plan }: { plan: Plan }) {
  const [mode, setMode] = useState<RescueMode | null>(null)
  const history = useTrip((s) => s.history)
  const apply = useTrip((s) => s.applyRescue)
  const changes = mode ? rescueProposals(plan, mode) : []
  const label = MODES.find((m) => m.key === mode)?.label ?? ''
  return (
    <div className="space-y-4">
      <p className="text-slate-600">Choisissez l'imprévu. Rien ne change sans votre validation.</p>
      <div className="flex flex-wrap gap-2">
        {MODES.map((m) => (
          <Button key={m.key} variant={mode === m.key ? 'primary' : 'secondary'} aria-pressed={mode === m.key} onClick={() => setMode(m.key)}>{m.label}</Button>
        ))}
      </div>
      {mode && (
        <Card>
          {changes.length === 0 ? <p>Aucune modification nécessaire.</p> : (
            <>
              <ul className="space-y-2">
                {changes.map((c) => (
                  <li key={c.from.id}>Jour {c.day + 1} : <s>{c.from.name}</s> → <b>{c.to ? c.to.name : 'retiré du programme'}</b></li>
                ))}
              </ul>
              <div className="mt-4 flex gap-3">
                <Button onClick={() => { apply(`Rescue « ${label} »`, changes); setMode(null) }}>Valider la réorganisation</Button>
                <Button variant="secondary" onClick={() => setMode(null)}>Annuler</Button>
              </div>
            </>
          )}
        </Card>
      )}
      <Card>
        <h2 className="font-semibold">Historique des changements</h2>
        {history.length ? <ul className="mt-2 list-disc pl-5">{history.map((h, i) => <li key={i}>{h}</li>)}</ul> : <p className="mt-2 text-slate-500">Aucun changement pour l'instant.</p>}
      </Card>
    </div>
  )
}