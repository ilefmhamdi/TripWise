import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <p className="text-sm font-semibold text-blue-600">Erreur 404</p>
      <h1 className="mt-4 text-4xl font-bold text-slate-900">Page introuvable</h1>
      <p className="mt-3 text-slate-600">Cette page n'existe pas.</p>
      <Link to="/" className="mt-6 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">
        Retour à l'accueil
      </Link>
    </div>
  )
}