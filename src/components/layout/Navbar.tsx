import { useState } from 'react'
import { NavLink, Link, useNavigate } from 'react-router-dom'
import { Compass, Menu, X } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { buildInitials } from '../../services/profileService'
import Button from '../ui/Button'

const LINKS = [['/dashboard', 'Dashboard'], ['/plan', 'Planifier'], ['/trip', 'Voyage'], ['/group', 'Groupe'], ['/vault', 'Carnet']]

function Logo() {
  return (
    <span className="grid size-10 place-items-center rounded-2xl bg-blue-700 text-white shadow-sm" aria-hidden="true">
      <Compass size={24} strokeWidth={2.2} />
    </span>
  )
}

export default function Navbar() {
  const { user, ready, logout } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const link = ({ isActive }: { isActive: boolean }) =>
    `rounded-full px-4 py-2 text-sm font-semibold transition ${isActive ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-slate-100'}`
  const closeMenu = () => setMenuOpen(false)

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <nav aria-label="Navigation principale" className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" onClick={closeMenu} className="flex items-center gap-3 font-display text-2xl font-bold tracking-tight text-blue-800">
          <Logo /> <span>TripWise<span className="text-coral-600">.</span><span className="ml-2 hidden rounded-full bg-blue-50 px-2 py-1 align-middle font-sans text-[10px] font-bold uppercase tracking-widest text-blue-700 sm:inline-block">AI travel</span></span>
        </Link>
        <button type="button" aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={menuOpen} aria-controls="main-navigation" onClick={() => setMenuOpen((v) => !v)} className="grid size-11 place-items-center rounded-xl border border-slate-200 text-slate-800 md:hidden">
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
        <div id="main-navigation" className={`${menuOpen ? 'flex' : 'hidden'} w-full flex-col gap-2 pb-2 md:flex md:w-auto md:flex-row md:items-center md:pb-0`}>
          {ready && user ? (
            <>
              {LINKS.map(([to, label]) => <NavLink key={to} to={to} onClick={closeMenu} className={link}>{label}</NavLink>)}
              {user.role === 'ADMIN' && <NavLink to="/admin" onClick={closeMenu} className={link}>Admin</NavLink>}
              <Link to="/account" onClick={closeMenu} className="hidden items-center gap-3 rounded-full border border-slate-200 bg-slate-50 px-2 py-2 text-left transition hover:bg-slate-100 md:flex">
                <div className="grid size-9 place-items-center overflow-hidden rounded-full bg-blue-700 text-xs font-bold text-white">
                  {user.avatarUrl ? <img src={user.avatarUrl} alt="Photo de profil" className="size-full object-cover" /> : buildInitials(user.fullName || 'Voyageur')}
                </div>
                <div className="pr-2">
                  <p className="text-sm font-semibold text-slate-800">{user.displayName ?? user.fullName.split(' ')[0] ?? 'Voyageur'}</p>
                  <p className="text-[11px] text-slate-500">{user.subscription}</p>
                </div>
              </Link>
              <Button variant="secondary" className="!px-4 !py-2" onClick={() => { closeMenu(); void logout().then(() => navigate('/')) }}>Se déconnecter</Button>
            </>
          ) : (
            <>
              <NavLink to="/login" onClick={closeMenu} className={link}>Connexion</NavLink>
              <Link to="/register" onClick={closeMenu} className="rounded-full bg-coral-500 px-5 py-2.5 text-center text-sm font-bold text-white shadow-sm transition hover:bg-coral-600">Créer un compte <span aria-hidden="true">↗</span></Link>
            </>
          )}
        </div>
      </nav>
    </header>
  )
}
