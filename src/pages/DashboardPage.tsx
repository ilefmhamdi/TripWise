import { Link } from 'react-router-dom'
import { ArrowRight, Compass, Crown, MapPinned, Sparkles, Users, Wallet } from 'lucide-react'
import Card from '../components/ui/Card'
import { useAuth } from '../hooks/useAuth'
import { useTrip } from '../features/trip/useTrip'
import { STRATEGIES, tnd, totalCost } from '../features/trip/engine'
import { buildInitials, loadUserProfile } from '../services/profileService'
import { useEffect, useState } from 'react'
import { env } from '../lib/env'
import { travelService } from '../services/travelService'
import { api } from '../services/api'
import type { SavedTrip } from '../types/travel'

const LINKS = [
  { to: '/plan', title: 'Créer un itinéraire', text: 'Comparez trois propositions selon vos envies et votre budget.', icon: Compass, tone: 'bg-blue-50 text-blue-700', action: 'Lancer le planificateur' },
  { to: '/group', title: 'Voyager à plusieurs', text: 'Centralisez les préférences, les votes et les dépenses.', icon: Users, tone: 'bg-amber-50 text-amber-700', action: 'Organiser le groupe' },
  { to: '/vault', title: 'Mon carnet de voyage', text: 'Préparez vos essentiels avec une checklist personnalisée.', icon: MapPinned, tone: 'bg-emerald-50 text-emerald-700', action: 'Ouvrir le carnet' },
] as const

const DEMO_TRIPS = [
  { destination: 'Marrakech', dates: '12-18 mai', pax: 2, budget: '€1 280', strategy: 'Smart Saver', status: 'Confirmé' },
  { destination: 'Lisbonne', dates: '27 mai-02 juin', pax: 2, budget: '€1 940', strategy: 'Balanced Trip', status: 'En attente' },
  { destination: 'Barcelone', dates: '18-23 juillet', pax: 3, budget: '€2 450', strategy: 'Premium Escape', status: 'Préparation' },
]

interface DashboardTrip {
  destination: string
  title?: string
  dates: string
  budget: string
  strategy: string
  status: string
}

export default function DashboardPage() {
  const { user } = useAuth()
  const profile = loadUserProfile(user)
  const { search, plans, selected } = useTrip()
  const currentPlan = selected === null ? null : plans[selected]
  const currentCost = currentPlan && search ? totalCost(currentPlan, search) : 0
  const firstName = profile.firstName || user?.fullName?.trim().split(/\s+/)[0] || 'voyageur'
  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>([])
  const [loyalty, setLoyalty] = useState<{ points: number; level: string } | null>(null)

  useEffect(() => {
    if (env.useMock) return
    void travelService.listTrips().then(setSavedTrips).catch(() => undefined)
    void api.get('/loyalty/me').then(({ data }) => setLoyalty(data)).catch(() => undefined)
  }, [])

  const displayTrips: DashboardTrip[] = env.useMock
    ? DEMO_TRIPS
    : savedTrips.map((trip) => ({
        destination: trip.destination,
        title: trip.title,
        dates: `${trip.search.days} jours · ${trip.search.pax} voyageurs`,
        budget: `${trip.search.budget.toLocaleString('fr-FR')} TND`,
        strategy: STRATEGIES[trip.strategy].label,
        status: 'Sauvegardé',
      }))

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="relative overflow-hidden rounded-[2rem] bg-blue-800 px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute -right-12 -top-20 size-72 rounded-full border-[36px] border-white/5" />
        <div className="pointer-events-none absolute -bottom-24 right-28 size-48 rounded-full bg-coral-500/20 blur-2xl" />
        <div className="relative flex flex-col justify-between gap-7 md:flex-row md:items-end">
          <div className="flex items-center gap-4">
            <div className="grid size-16 place-items-center overflow-hidden rounded-full border-2 border-white/60 bg-white/10 text-lg font-bold text-white shadow-md">
              {profile.photoUrl ? <img src={profile.photoUrl} alt="Photo de profil" className="size-full object-cover" /> : buildInitials(`${profile.firstName} ${profile.lastName}`)}
            </div>
            <div className="max-w-2xl">
              <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-[.16em]"><Sparkles size={14} /> Votre espace de voyage</p>
              <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">Bonjour {firstName} <span aria-hidden="true">✦</span></h1>
              <p className="mt-2 text-sm text-blue-100">{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · {profile.subscription} · niveau {profile.tripMiles >= 1500 ? 'Platinum' : 'Gold'}</p>
            </div>
          </div>
          <Link to="/plan" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-coral-500 px-6 py-3 font-bold text-white transition hover:bg-coral-600">Planifier un voyage <ArrowRight size={18} /></Link>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="flex items-center gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-blue-50 text-blue-700"><Compass /></span><div><p className="text-sm text-slate-500">Voyages planifiés</p><p className="text-2xl font-bold">{env.useMock ? DEMO_TRIPS.length : savedTrips.length}</p><p className="text-xs text-slate-500">{env.useMock ? 'Données de démonstration' : 'Synchronisés avec le serveur'}</p></div></Card>
        <Card className="flex items-center gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><Wallet /></span><div><p className="text-sm text-slate-500">Budget total estimé</p><p className="text-xl font-bold">{currentPlan && search ? tnd(currentCost) : 'À définir'}</p><p className="text-xs text-slate-500">Synthèse locale</p></div></Card>
        <Card className="flex items-center gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-700"><Crown /></span><div><p className="text-sm text-slate-500">TripMiles</p><p className="text-xl font-bold">{loyalty?.points ?? profile.tripMiles}</p><p className="text-xs text-slate-500">{loyalty?.level ?? (profile.tripMiles >= 1500 ? 'Platinum' : 'Gold')}</p></div></Card>
        <Card className="flex items-center gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-rose-50 text-rose-700"><MapPinned /></span><div><p className="text-sm text-slate-500">Dernière activité</p><p className="text-xl font-bold">Budget</p><p className="text-xs text-slate-500">Mis à jour hier</p></div></Card>
      </div>

      {currentPlan && search && <Card className="mt-6 border-blue-200 bg-blue-50/70">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div><p className="text-xs font-bold uppercase tracking-widest text-blue-700">Reprendre mon voyage</p><h2 className="mt-1 text-2xl font-bold">{currentPlan.dest}</h2><p className="mt-1 text-sm text-slate-600">{STRATEGIES[currentPlan.key].label} · {search.days} jours · {search.pax} voyageur{search.pax > 1 ? 's' : ''}</p></div>
          <Link to="/trip" className="inline-flex items-center justify-center gap-2 rounded-full bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800">Continuer <ArrowRight size={17} /></Link>
        </div>
      </Card>}

      <div className="mt-10 grid gap-6 xl:grid-cols-[1.4fr_0.9fr]">
        <div>
          <div className="mb-4 flex items-end justify-between gap-4"> <div><p className="text-sm font-bold uppercase tracking-widest text-coral-600">Mes voyages</p><h2 className="mt-1 text-3xl font-bold">Votre carnet</h2></div> </div>
          <div className="grid gap-4">
            {displayTrips.map((trip) => (
              <Card key={trip.destination ?? trip.title} className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-3"><h3 className="text-xl font-bold">{trip.destination}</h3><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase tracking-[.18em] text-slate-700">{trip.status}</span></div>
                  <p className="mt-2 text-sm text-slate-600">{trip.dates} · Budget {trip.budget}</p>
                  <p className="mt-1 text-sm text-slate-500">{trip.strategy}</p>
                </div>
                <div className="flex gap-2">
                  <Link to="/trip" className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50">Consulter</Link>
                  <Link to="/plan" className="rounded-full bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Modifier</Link>
                </div>
              </Card>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-4"><p className="text-sm font-bold uppercase tracking-widest text-coral-600">Activité récente</p><h2 className="mt-1 text-3xl font-bold">Derniers événements</h2></div>
          <Card className="space-y-3">
            {[
              'Voyage Marrakech confirmé pour 2 voyageurs',
              'Budget TripTwin actualisé pour Lisbonne',
              'Itinéraire de Barcelone enrichi avec commentaires',
            ].map((item) => (
              <div key={item} className="flex gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <span className="mt-1 inline-block size-2.5 rounded-full bg-blue-600" aria-hidden="true" />
                <p className="text-sm text-slate-700">{item}</p>
              </div>
            ))}
          </Card>
        </div>
      </div>

      <div className="mb-4 mt-10 flex items-end justify-between gap-4"><div><p className="text-sm font-bold uppercase tracking-widest text-coral-600">À portée de main</p><h2 className="mt-1 text-3xl font-bold">Votre prochain pas</h2></div><Link to="/account" className="hidden text-sm font-semibold text-blue-700 hover:underline sm:inline">Gérer mon compte ↗</Link></div>
      <div className="grid gap-5 md:grid-cols-3">
        {LINKS.map(({ to, title, text, icon: Icon, tone, action }) => <Link key={to} to={to} className="group block"><Card className="h-full transition duration-200 group-hover:-translate-y-1 group-hover:border-blue-300 group-hover:shadow-lg"><span className={`grid size-12 place-items-center rounded-2xl ${tone}`}><Icon size={23} /></span><h3 className="mt-5 text-xl font-bold">{title}</h3><p className="mt-2 min-h-14 leading-6 text-slate-600">{text}</p><span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-blue-700">{action}<ArrowRight size={16} className="transition group-hover:translate-x-1" /></span></Card></Link>)}
      </div>
      <div className="mt-6 flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:px-7"><div><p className="font-bold">Personnalisez votre expérience</p><p className="mt-1 text-sm text-slate-600">Vos centres d’intérêt aident à mieux adapter les recommandations.</p></div><Link to="/account" className="inline-flex items-center gap-2 self-start rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 sm:self-auto">Mon profil <ArrowRight size={16} /></Link></div>
    </section>
  )
}
