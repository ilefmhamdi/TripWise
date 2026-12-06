import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import axios from 'axios'
import Button from '../components/ui/Button'
import ErrorMessage from '../components/ui/ErrorMessage'
import TextField from '../components/forms/TextField'
import { authService } from '../services/authService'

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    if (password !== confirmation) {
      setError('Les mots de passe ne correspondent pas.')
      return
    }
    setBusy(true)
    try {
      await authService.resetPassword(token, password)
      navigate('/login', {
        replace: true,
        state: { message: 'Mot de passe réinitialisé. Connectez-vous avec votre nouveau mot de passe.' },
      })
    } catch (cause) {
      setError(axios.isAxiosError(cause) && cause.response?.status === 400
        ? 'Ce lien est invalide ou a expiré. Demandez un nouveau lien.'
        : 'Impossible de réinitialiser le mot de passe. Réessayez plus tard.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mx-4 my-12 max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-[6px_6px_0_0_var(--card-shadow)] sm:mx-auto">
      <h1 className="text-3xl font-bold text-slate-900">Créer un nouveau mot de passe</h1>
      {!token ? (
        <div className="mt-4 space-y-4">
          <ErrorMessage message="Le lien de réinitialisation est incomplet ou invalide." />
          <Link to="/forgot-password" className="font-semibold text-blue-700 underline">Demander un nouveau lien</Link>
        </div>
      ) : (
        <>
          <p className="mt-3 text-slate-600">Choisissez un mot de passe d’au moins 10 caractères. Le lien expire après une heure.</p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            {error && <ErrorMessage message={error} />}
            <TextField label="Nouveau mot de passe" type="password" autoComplete="new-password" minLength={10} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} />
            <TextField label="Confirmer le mot de passe" type="password" autoComplete="new-password" minLength={10} maxLength={128} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
            <Button type="submit" loading={busy} className="w-full">Réinitialiser le mot de passe</Button>
          </form>
        </>
      )}
      <p className="mt-6 text-slate-600"><Link to="/login" className="font-semibold text-blue-700 underline">Retour à la connexion</Link></p>
    </section>
  )
}
