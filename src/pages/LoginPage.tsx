import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import TextField from '../components/forms/TextField'
import Button from '../components/ui/Button'
import ErrorMessage from '../components/ui/ErrorMessage'
import { loginSchema, type LoginForm } from '../features/auth/schemas'
import { useAuth } from '../hooks/useAuth'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const locationState = location.state as { from?: string; message?: string } | null
  const from = locationState?.from ?? '/dashboard'
  const [error, setError] = useState<string | null>(null)
  const [mfaToken, setMfaToken] = useState<string | null>(null)
  const [mfaCode, setMfaCode] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (values: LoginForm) => {
    setError(null)
    try {
      const result = await login({
        ...values,
        ...(mfaToken ? { mfaToken, mfaCode } : {}),
      })
      if ('mfaRequired' in result) {
        setMfaToken(result.mfaToken)
        setMfaCode('')
        return
      }
      navigate(from, { replace: true, state: null })
    } catch {
      setError(mfaToken
        ? 'Code invalide ou expiré. Vérifiez le code de votre application et réessayez.'
        : 'Identifiants invalides ou service indisponible.')
    }
  }

  return (
    <section className="mx-4 my-12 max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-[6px_6px_0_0_var(--card-shadow)] sm:mx-auto">
      <h1 className="text-3xl font-bold text-slate-900">Connexion</h1>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-5">
        {locationState?.message && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{locationState.message}</p>}
        {error && <ErrorMessage message={error} />}
        <TextField label="Adresse e-mail" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <TextField label="Mot de passe" type="password" autoComplete="current-password" error={errors.password?.message} showPasswordToggle {...register('password')} />
        {!mfaToken && <p className="-mt-2 text-right"><Link to="/forgot-password" className="text-sm font-semibold text-blue-700 underline">Mot de passe oublié ?</Link></p>}
        {mfaToken && (
          <>
            <p className="text-sm text-slate-600">Saisissez le code à 6 chiffres de votre application d’authentification.</p>
            <TextField
              label="Code d’authentification"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={mfaCode}
              onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              required
            />
            <button type="button" onClick={() => { setMfaToken(null); setMfaCode(''); setError(null) }} className="text-sm font-semibold text-blue-700 underline">Changer de compte</button>
          </>
        )}
        <Button type="submit" loading={isSubmitting} disabled={Boolean(mfaToken) && mfaCode.length !== 6} className="w-full">
          {mfaToken ? 'Vérifier le code' : 'Se connecter'}
        </Button>
      </form>
      <p className="mt-6 text-slate-600">
        Pas de compte ? <Link to="/register" className="font-semibold text-blue-700 underline">Créer un compte</Link>
      </p>
    </section>
  )
}