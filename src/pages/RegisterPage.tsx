import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router-dom'
import TextField from '../components/forms/TextField'
import Button from '../components/ui/Button'
import ErrorMessage from '../components/ui/ErrorMessage'
import { registerSchema, type RegisterForm } from '../features/auth/schemas'
import { useAuth } from '../hooks/useAuth'
import axios from 'axios'

export default function RegisterPage() {
  const { register: signUp } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  })

  const onSubmit = async ({ fullName, email, password }: RegisterForm) => {
    setError(null)
    try {
      const result = await signUp({ fullName, email, password })
      if (result.verificationRequired) {
        navigate('/verify-email', { replace: true, state: { email: result.email } })
      } else {
        navigate('/dashboard', { replace: true })
      }
    } catch (cause) {
      if (axios.isAxiosError<{ message?: string }>(cause) && cause.response?.data.message) {
        setError(cause.response.data.message)
        return
      }
      const isNetworkError = cause instanceof Error &&
        ('message' in cause) &&
        /network error|failed to fetch|err_connection_refused/i.test(cause.message)
      setError(isNetworkError
        ? 'Le serveur est injoignable. Vérifiez que le backend est démarré.'
        : 'Impossible de créer le compte. Vérifiez les champs : mot de passe de 10 caractères minimum avec une minuscule, une majuscule et un chiffre. Si le problème persiste, vérifiez la configuration de l’API.')
    }
  }

  return (
    <section className="mx-4 my-12 max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-[6px_6px_0_0_var(--card-shadow)] sm:mx-auto">
      <h1 className="text-3xl font-bold text-slate-900">Créer un compte</h1>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-5">
        {error && <ErrorMessage message={error} />}
        <TextField label="Nom complet" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
        <TextField label="Adresse e-mail" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <TextField label="Mot de passe" type="password" autoComplete="new-password" error={errors.password?.message} showPasswordToggle {...register('password')} />
        <TextField label="Confirmer le mot de passe" type="password" autoComplete="new-password" error={errors.confirm?.message} showPasswordToggle {...register('confirm')} />
        <Button type="submit" loading={isSubmitting} className="w-full">Créer mon compte</Button>
      </form>
      <p className="mt-6 text-slate-600">
        Déjà inscrit ? <Link to="/login" className="font-semibold text-blue-700 underline">Se connecter</Link>
      </p>
    </section>
  )
}