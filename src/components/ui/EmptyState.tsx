import type { ReactNode } from 'react'

export default function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {hint && <p className="mt-2 text-slate-600">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}