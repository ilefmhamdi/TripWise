export const INTERESTS = ['culture', 'gastronomie', 'plage', 'nature', 'shopping', 'vie nocturne'] as const
export type Interest = (typeof INTERESTS)[number]
export const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

export interface Activity { id: string; name: string; cost: number; tag: Interest; indoor: boolean }
export interface Slot extends Activity { time: string; travelMin: number }
export interface Search { budget: number; dep: number; month: number; days: number; pax: number; interests: Interest[] }
export type StrategyKey = 'saver' | 'balanced' | 'premium'
export interface Score { budget: number; interests: number; season: number; overall: number }
export interface Plan { key: StrategyKey; dest: string; days: Slot[][]; score: Score }

export const STRATEGIES: Record<StrategyKey, { label: string; night: number; meal: number; local: number; flight: number; pick: 'cheap' | 'mix' | 'top' }> = {
  saver: { label: 'Smart Saver', night: 35, meal: 18, local: 4, flight: 0.85, pick: 'cheap' },
  balanced: { label: 'Balanced Trip', night: 75, meal: 32, local: 8, flight: 1, pick: 'mix' },
  premium: { label: 'Premium Escape', night: 160, meal: 60, local: 20, flight: 1.3, pick: 'top' },
}

// Synthetic prototype data. Prices are estimates, never verified rates (BNF-14).
const RAW: Record<string, { cf: number; flight: number; best: number[]; acts: string }> = {
  Istanbul: { cf: 1, flight: 900, best: [3, 4, 5, 8, 9], acts: 'Basilique Sainte-Sophie|60|culture|1;Croisière sur le Bosphore|75|nature|0;Grand Bazar|0|shopping|1;Dégustation de mezzés|55|gastronomie|1;Palais de Topkapı|70|culture|1;Quartier de Karaköy|0|vie nocturne|0;Îles des Princes|40|nature|0;Hammam traditionnel|90|culture|1' },
  Lisbonne: { cf: 1.25, flight: 1100, best: [4, 5, 8, 9], acts: 'Tram 28 et Alfama|10|culture|0;Pastéis de Belém|12|gastronomie|1;Excursion à Sintra|80|nature|0;Plage de Cascais|15|plage|0;Bairro Alto le soir|30|vie nocturne|0;Musée du Carrelage|20|culture|1;Marché Time Out|45|gastronomie|1;LX Factory|0|shopping|1' },
  Marrakech: { cf: 0.8, flight: 1000, best: [2, 3, 9, 10], acts: "Médina et souks|0|shopping|0;Jardin Majorelle|35|nature|0;Palais Bahia|25|culture|1;Cours de cuisine|70|gastronomie|1;Hammam et massage|110|culture|1;Place Jemaa el-Fna|20|gastronomie|0;Excursion dans l'Atlas|90|nature|0;Rooftop du soir|40|vie nocturne|0" },
  Barcelone: { cf: 1.35, flight: 1000, best: [4, 5, 6, 8], acts: 'Sagrada Família|95|culture|1;Parc Güell|35|nature|0;Plage de la Barceloneta|0|plage|0;Tapas à El Born|60|gastronomie|0;Marché de la Boqueria|25|gastronomie|1;Passeig de Gràcia|0|shopping|0;Bars du quartier gothique|35|vie nocturne|0;Casa Batlló|90|culture|1' },
  Budapest: { cf: 0.9, flight: 950, best: [3, 4, 8, 9], acts: 'Bains Széchenyi|70|culture|1;Croisière sur le Danube|60|nature|0;Marché central|15|gastronomie|1;Bastion des Pêcheurs|10|culture|0;Bars en ruine|30|vie nocturne|1;Île Marguerite|0|nature|0;Rue Váci|0|shopping|0;Parlement|65|culture|1' },
}

const CATALOG = Object.fromEntries(
  Object.entries(RAW).map(([dest, d]) => [
    dest,
    {
      ...d,
      acts: d.acts.split(';').map((s, i): Activity => {
        const [name, cost, tag, indoor] = s.split('|')
        return { id: `${dest}-${i}`, name, cost: Number(cost), tag: tag as Interest, indoor: indoor === '1' }
      }),
    },
  ]),
)

export const tnd = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} TND`
const rooms = (pax: number) => Math.ceil(pax / 2)
const SLOT_TIMES = ['09:30', '14:00', '19:30']
export const retime = (days: Slot[][]): Slot[][] => days.map((d) => d.map((x, i) => ({ ...x, time: SLOT_TIMES[i] ?? '20:30' })))

export function fixedCosts(p: Plan, s: Search, nightly?: number) {
  const c = CATALOG[p.dest], st = STRATEGIES[p.key]
  return {
    flight: c.flight * st.flight * s.dep * s.pax,
    lodging: (nightly ?? st.night) * c.cf * rooms(s.pax) * s.days,
    meals: st.meal * c.cf * s.pax * s.days,
    transport: st.local * s.pax * s.days,
  }
}
export const activitiesCost = (p: Plan, s: Search) => p.days.flat().reduce((a, x) => a + x.cost, 0) * s.pax
export function totalCost(p: Plan, s: Search, nightly?: number) {
  const f = fixedCosts(p, s, nightly)
  return f.flight + f.lodging + f.meals + f.transport + activitiesCost(p, s)
}

function buildDays(dest: string, key: StrategyKey, s: Search): Slot[][] {
  const pick = STRATEGIES[key].pick
  const rank = (a: Activity) => (s.interests.includes(a.tag) ? -1000 : 0) + (pick === 'cheap' ? a.cost : pick === 'top' ? -a.cost : Math.abs(a.cost - 45))
  const pool = [...CATALOG[dest].acts].sort((a, b) => rank(a) - rank(b))
  const days: Slot[][] = []
  for (let d = 0; d < s.days; d++) {
    days.push(pool.slice(d * 3, d * 3 + 3).map((a, i) => ({ ...a, time: '', travelMin: 10 + ((d * 7 + i * 5) % 25) })))
  }
  return retime(days)
}

export function scorePlan(p: Plan, s: Search): Score {
  const t = totalCost(p, s), c = CATALOG[p.dest]
  const budget = t <= s.budget ? 100 - ((s.budget - t) / s.budget) * 45 : Math.max(0, 100 - ((t - s.budget) / s.budget) * 250)
  const interests = s.interests.length ? Math.min(100, Math.round((100 * c.acts.filter((a) => s.interests.includes(a.tag)).length) / 6)) : 70
  const season = c.best.includes(s.month) ? 100 : 55
  return { budget: Math.round(budget), interests, season, overall: Math.round(0.4 * budget + 0.35 * interests + 0.25 * season) }
}

export function generatePlans(s: Search): Plan[] {
  const used = new Set<string>()
  return (['saver', 'balanced', 'premium'] as StrategyKey[]).map((key) => {
    const best = Object.keys(CATALOG)
      .filter((d) => !used.has(d))
      .map((dest) => {
        const p: Plan = { key, dest, days: buildDays(dest, key, s), score: { budget: 0, interests: 0, season: 0, overall: 0 } }
        return { ...p, score: scorePlan(p, s) }
      })
      .sort((a, b) => b.score.overall - a.score.overall)[0]
    used.add(best.dest)
    return best
  })
}

export const seasonOk = (dest: string, month: number) => CATALOG[dest].best.includes(month)

// ---- Travel Rescue
export type RescueMode = 'rain' | 'budget' | 'time'
export interface Change { day: number; index: number; from: Slot; to: Activity | null }

export function rescueProposals(p: Plan, mode: RescueMode): Change[] {
  const used = new Set(p.days.flat().map((x) => x.id))
  const free = CATALOG[p.dest].acts.filter((a) => !used.has(a.id))
  const taken = new Set<string>()
  const out: Change[] = []
  p.days.forEach((d, day) =>
    d.forEach((from, index) => {
      if (mode === 'rain' && !from.indoor) {
        const to = free.find((a) => a.indoor && !taken.has(a.id)) ?? null
        if (to) taken.add(to.id)
        out.push({ day, index, from, to })
      }
      if (mode === 'budget' && from.cost > 30) {
        const to = free.filter((a) => a.cost < from.cost / 2 && !taken.has(a.id)).sort((a, b) => a.cost - b.cost)[0]
        if (to) { taken.add(to.id); out.push({ day, index, from, to }) }
      }
    }),
  )
  const first = p.days[0]
  if (mode === 'time' && first && first.length) out.push({ day: 0, index: first.length - 1, from: first[first.length - 1], to: null })
  return out
}

export function applyChanges(p: Plan, changes: Change[]): Plan {
  const days = p.days.map((d) => [...d])
  ;[...changes].sort((a, b) => b.index - a.index).forEach((c) => {
    if (c.to) days[c.day]?.splice(c.index, 1, { ...c.to, time: '', travelMin: c.from.travelMin })
    else days[c.day]?.splice(c.index, 1)
  })
  return { ...p, days: retime(days) }
}