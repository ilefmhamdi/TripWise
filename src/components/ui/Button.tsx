import type { ButtonHTMLAttributes } from 'react'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary'
  loading?: boolean
}

export default function Button({ variant = 'primary', loading, disabled, className = '', children, ...rest }: Props) {
  const style =
    variant === 'primary'
      ? 'bg-blue-600 text-white shadow-[0_4px_0_0_var(--color-blue-800)] hover:bg-blue-700 active:translate-y-[2px] active:shadow-[0_2px_0_0_var(--color-blue-800)]'
      : 'border-2 border-slate-900 bg-white text-slate-900 hover:bg-slate-100'
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading}
      className={`rounded-full px-6 py-3 font-semibold tracking-wide transition disabled:cursor-not-allowed disabled:opacity-60 ${style} ${className}`}
    >
      {loading ? 'Veuillez patienter…' : children}
    </button>
  )
}