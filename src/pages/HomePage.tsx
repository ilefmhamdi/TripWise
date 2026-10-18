import { Link, Navigate } from 'react-router-dom'
import { MapPin, Sparkles, Wallet } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

const stops = [
  { n: '01', title: 'Trois plans comparables', text: 'Smart Saver, Balanced Trip et Premium Escape, avec un score de compatibilité expliqué.', icon: Sparkles },
  { n: '02', title: 'Itinéraire jour par jour', text: 'Horaires, trajets et coûts, recalculés à chaque modification.', icon: MapPin },
  { n: '03', title: 'Simulateur TripTwin', text: "Testez l'effet d'un choix sur votre budget avant de réserver.", icon: Wallet },
]

function PosterArt() {
  return (
    <svg viewBox="0 0 400 520" className="h-full w-full" role="img" aria-label="Soleil couchant sur des montagnes et la mer, avec une route de vol en pointillés">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2a541" />
          <stop offset=".55" stopColor="#e4572e" />
          <stop offset="1" stopColor="#b8381a" />
        </linearGradient>
      </defs>
      <rect width="400" height="520" fill="url(#sky)" />
      <circle cx="270" cy="215" r="70" fill="#fde6b0" />
      <path d="M0 360 L90 250 L150 320 L230 220 L330 340 L400 290 V520 H0Z" fill="#0b5560" />
      <path d="M0 410 L70 340 L140 395 L220 320 L310 410 L400 360 V520 H0Z" fill="#083f49" />
      <g fill="none" stroke="#f6f0e4" strokeOpacity=".5" strokeWidth="2">
        {[450, 472, 494].map((y) => (
          <path key={y} d={`M0 ${y} q25 -10 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0`} />
        ))}
      </g>
      <path className="route" d="M30 150 C 110 40, 200 120, 250 60 S 340 30, 372 90" fill="none" stroke="#fffdf8" strokeWidth="3" strokeLinecap="round" />
      <g transform="translate(372 90) rotate(35)"><path d="M0 -10 L22 0 L0 10 L5 0Z" fill="#fffdf8" /></g>
    </svg>
  )
}

export default function HomePage() {
  const { user, ready } = useAuth()

  if (ready && user) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <>
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 lg:grid-cols-[1.2fr_1fr] lg:py-24">
        <div>
          <p className="mb-5 inline-block rounded-full border-2 border-slate-900 px-4 py-1 text-xs font-bold uppercase tracking-[0.2em]">Carnet de route intelligent</p>
          <h1 className="text-5xl font-extrabold leading-[1.05] text-slate-900 sm:text-7xl">
            Le voyage qui <span className="text-coral-600">tient</span> dans votre budget.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
            Indiquez budget, durée et centres d'intérêt. TripWise propose trois plans, explique ses choix et s'adapte aux imprévus : pluie, retard, dépassement.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link to="/register" className="rounded-full bg-blue-600 px-7 py-3 font-semibold tracking-wide text-white shadow-[0_4px_0_0_var(--color-blue-800)] hover:bg-blue-700">Commencer le voyage</Link>
            <Link to="/dashboard" className="rounded-full border-2 border-slate-900 bg-white px-7 py-3 font-semibold tracking-wide hover:bg-slate-100">Mon espace</Link>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-sm">
          <div className="aspect-[4/5] overflow-hidden rounded-t-[999px] rounded-b-3xl border-4 border-slate-900 shadow-[10px_10px_0_0_var(--color-coral-500)]">
            <PosterArt />
          </div>
          <div className="absolute -left-6 bottom-12 grid h-28 w-28 -rotate-12 place-items-center rounded-full border-2 border-dashed border-slate-900 bg-saffron-400 text-center font-display text-sm font-bold leading-tight">
            3 plans<br />réalisables
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-8" aria-labelledby="stops">
        <h2 id="stops" className="mb-8 text-3xl font-bold">Votre itinéraire en trois escales</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {stops.map(({ n, title, text, icon: Icon }) => (
            <article key={n} className="rounded-3xl border-2 border-slate-900 bg-white">
              <div className="flex items-center justify-between border-b-2 border-dashed border-slate-300 px-6 py-3">
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Escale {n}</span>
                <Icon size={20} className="text-coral-600" aria-hidden />
              </div>
              <div className="p-6">
                <h3 className="text-xl font-bold">{title}</h3>
                <p className="mt-2 leading-7 text-slate-600">{text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  )
}