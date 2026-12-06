import { Eye, EyeOff } from 'lucide-react'
import { useId, useState, type InputHTMLAttributes, type Ref } from 'react'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  ref?: Ref<HTMLInputElement>
  showPasswordToggle?: boolean
}

export default function TextField({ label, error, ref, showPasswordToggle = false, type, ...rest }: Props) {
  const id = useId()
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)

  const resolvedType = type === 'password' && showPasswordToggle
    ? (isPasswordVisible ? 'text' : 'password')
    : type

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-slate-800">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          ref={ref}
          type={resolvedType}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 pr-11 text-slate-900 aria-[invalid=true]:border-red-500"
          {...rest}
        />
        {showPasswordToggle && type === 'password' && (
          <button
            type="button"
            aria-label={isPasswordVisible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            onClick={() => setIsPasswordVisible((visible) => !visible)}
            className="absolute inset-y-0 right-3 flex items-center text-slate-500 transition hover:text-slate-700"
          >
            {isPasswordVisible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        )}
      </div>
      {error && (
        <p id={`${id}-err`} role="alert" className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}