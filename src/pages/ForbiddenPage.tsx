import { Link } from 'react-router-dom'

export default function ForbiddenPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <h1 className="text-4xl font-bold text-slate-900">Accès refusé</h1>
      <p className="mt-3 text-slate-600">Votre rôle ne permet pas d'ouvrir cette page.</p>
      <Link to="/" className="mt-6 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">Retour à l'accueil</Link>
    </div>
  )
}