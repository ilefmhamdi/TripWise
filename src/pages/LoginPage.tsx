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
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/dashboard'
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (values: LoginForm) => {
    setError(null)
    try {
      await login(values)
      navigate(from, { replace: true })
    } catch {
      setError('Identifiants invalides ou service indisponible.') // generic: no account enumeration
    }
  }

  return (
    <section className="mx-4 my-12 max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-[6px_6px_0_0_var(--card-shadow)] sm:mx-auto">
      <h1 className="text-3xl font-bold text-slate-900">Connexion</h1>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-5">
        {error && <ErrorMessage message={error} />}
        <TextField label="Adresse e-mail" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <TextField label="Mot de passe" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        <Button type="submit" loading={isSubmitting} className="w-full">Se connecter</Button>
      </form>
      <p className="mt-6 text-slate-600">
        Pas de compte ? <Link to="/register" className="font-semibold text-blue-700 underline">Créer un compte</Link>
      </p>
    </section>
  )
}