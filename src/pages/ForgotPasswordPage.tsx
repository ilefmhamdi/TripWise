import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import Button from '../components/ui/Button'
import ErrorMessage from '../components/ui/ErrorMessage'
import TextField from '../components/forms/TextField'
import { authService } from '../services/authService'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await authService.requestPasswordReset(email.trim())
      setSubmitted(true)
    } catch {
      setError('Impossible de traiter la demande pour le moment. Réessayez plus tard.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mx-4 my-12 max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-[6px_6px_0_0_var(--card-shadow)] sm:mx-auto">
      <h1 className="text-3xl font-bold text-slate-900">Mot de passe oublié</h1>
      {submitted ? (
        <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Si un compte correspond à cette adresse, un lien de réinitialisation vient d’être envoyé. Vérifiez aussi vos courriers indésirables.
        </p>
      ) : (
        <>
          <p className="mt-3 text-slate-600">Indiquez l’adresse e-mail de votre compte pour recevoir un lien sécurisé.</p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            {error && <ErrorMessage message={error} />}
            <TextField label="Adresse e-mail" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
            <Button type="submit" loading={busy} className="w-full">Envoyer le lien</Button>
          </form>
        </>
      )}
      <p className="mt-6 text-slate-600"><Link to="/login" className="font-semibold text-blue-700 underline">Retour à la connexion</Link></p>
    </section>
  )
}
