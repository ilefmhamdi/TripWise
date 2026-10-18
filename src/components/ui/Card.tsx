import type { ReactNode } from 'react'

export default function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-3xl border border-slate-200 bg-white p-6 shadow-[5px_5px_0_0_var(--card-shadow)] ${className}`}>
      {children}
    </div>
  )
}