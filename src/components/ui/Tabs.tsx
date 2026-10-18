interface Props<T extends string> {
  tabs: readonly T[]
  value: T
  onChange: (tab: T) => void
}

export default function Tabs<T extends string>({ tabs, value, onChange }: Props<T>) {
  return (
    <div role="tablist" className="mb-6 flex flex-wrap gap-2">
      {tabs.map((t) => (
        <button
          key={t}
          role="tab"
          type="button"
          aria-selected={t === value}
          onClick={() => onChange(t)}
          className={`rounded-full px-4 py-2 font-medium ${t === value ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'}`}
        >
          {t}
        </button>
      ))}
    </div>
  )
}