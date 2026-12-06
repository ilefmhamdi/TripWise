import { useEffect, useState, type FormEvent } from 'react'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import TextField from '../components/forms/TextField'
import { env } from '../lib/env'
import { premiumService } from '../services/premiumService'

interface Item { id: string | number; label: string; done: boolean }
const DEFAULTS = ['Passeport valide', 'Billets', 'Assurance voyage', 'Réservation hôtel', 'Monnaie locale']

export default function VaultPage() {
  const [items, setItems] = useState<Item[]>(DEFAULTS.map((label, id) => ({ id, label, done: false })))
  const [text, setText] = useState('')
  useEffect(() => {
    if (env.useMock) return
    void premiumService.getChecklist().then((items) => {
      if (items.length) setItems(items)
    }).catch(() => undefined)
  }, [])
  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    const label = text.trim()
    const localId = Date.now()
    setItems([...items, { id: localId, label, done: false }])
    if (!env.useMock) void premiumService.addChecklist(label).then((item) => {
      if (item) setItems((current) => current.map((entry) => entry.id === localId ? item : entry))
    }).catch(() => undefined)
    setText('')
  }
  const done = items.filter((i) => i.done).length
  return (
    <section className="mx-auto max-w-3xl space-y-6 px-6 py-10">
      <h1 className="text-3xl font-bold text-slate-900">Carnet de voyage</h1>
      <Card>
        <h2 className="text-lg font-semibold">Checklist ({done}/{items.length})</h2>
        <ul className="mt-3 space-y-2">
          {items.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-3">
              <label className="flex items-center gap-3"><input type="checkbox" checked={i.done} onChange={() => {
                const done = !i.done
                setItems(items.map((x) => (x.id === i.id ? { ...x, done } : x)))
                if (!env.useMock) void premiumService.updateChecklist(String(i.id), done).catch(() => undefined)
              }} />
                <span className={i.done ? 'line-through text-slate-400' : ''}>{i.label}</span></label>
              <button type="button" aria-label={`Supprimer ${i.label}`} className="text-sm text-red-700 underline" onClick={() => {
                setItems(items.filter((x) => x.id !== i.id))
                if (!env.useMock) void premiumService.deleteChecklist(String(i.id)).catch(() => undefined)
              }}>Supprimer</button>
            </li>
          ))}
        </ul>
        <form onSubmit={add} className="mt-4 flex items-end gap-3"><div className="flex-1"><TextField label="Nouvel élément" value={text} onChange={(e) => setText(e.target.value)} /></div><Button type="submit">Ajouter</Button></form>
      </Card>
      <Card>
        <h2 className="text-lg font-semibold">Documents chiffrés</h2>
        <p className="mt-2 text-slate-600">Le stockage chiffré des documents sensibles se fait côté serveur (BNF-04). Aucun document n'est conservé dans le navigateur.</p>
      </Card>
    </section>
  )
}