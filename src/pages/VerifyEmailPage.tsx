import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Button from '../components/ui/Button'
import ErrorMessage from '../components/ui/ErrorMessage'
import TextField from '../components/forms/TextField'
import { useAuth } from '../hooks/useAuth'

export default function VerifyEmailPage() {
  const { verifyEmail, resendVerification } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState((location.state as { email?: string } | null)?.email ?? '')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      await verifyEmail(email.trim(), code.trim())
      navigate('/dashboard', { replace: true })
    } catch {
      setError('Code invalide ou expiré. Vérifiez le code reçu ou demandez-en un nouveau.')
    } finally {
      setBusy(false)
    }
  }

  const resend = async () => {
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      await resendVerification(email.trim())
      setMessage('Si ce compte doit être vérifié, un nouveau code vient d’être envoyé.')
    } catch {
      setError('Impossible d’envoyer le code. Vérifiez l’adresse ou réessayez plus tard.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mx-4 my-12 max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-[6px_6px_0_0_var(--card-shadow)] sm:mx-auto">
      <h1 className="text-3xl font-bold text-slate-900">Vérifiez votre adresse e-mail</h1>
      <p className="mt-3 text-slate-600">Saisissez le code à 6 chiffres envoyé à votre adresse. Le code expire après 10 minutes.</p>
      <form onSubmit={submit} className="mt-8 space-y-5">
        {error && <ErrorMessage message={error} />}
        {message && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p>}
        <TextField
          label="Adresse e-mail"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <TextField
          label="Code de vérification"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
          required
        />
        <Button type="submit" loading={busy} disabled={email.length === 0 || code.length !== 6} className="w-full">
          Confirmer l’adresse e-mail
        </Button>
      </form>
      <button type="button" onClick={() => void resend()} disabled={busy || !email.trim()} className="mt-5 font-semibold text-blue-700 underline disabled:opacity-50">
        Renvoyer le code
      </button>
      <p className="mt-6 text-slate-600"><Link to="/login" className="font-semibold text-blue-700 underline">Retour à la connexion</Link></p>
    </section>
  )
}
