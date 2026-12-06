import { useEffect, useMemo, useState, type FormEvent } from 'react'
import axios from 'axios'
import { AlertTriangle, CheckCircle2, Lock, Mail, ShieldCheck, Sparkles } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import AccountPhotoEditor from '../components/account/AccountPhotoEditor'
import Card from '../components/ui/Card'
import Tabs from '../components/ui/Tabs'
import { loyaltyLevel, LEVELS } from '../features/loyalty/levels'
import { INTERESTS, type Interest } from '../features/trip/engine'
import { useAuth } from '../hooks/useAuth'
import { authService } from '../services/authService'
import { buildInitials, fetchUserProfile, loadUserProfile, saveUserProfile, saveUserProfileToApi } from '../services/profileService'
import { env } from '../lib/env'
import type { TravelProfile } from '../services/profileService'
import { premiumService } from '../services/premiumService'

const TABS = ['Profil', 'Abonnement', 'TripMiles', 'Sécurité'] as const
const PLANS = [
  { key: 'EXPLORER', name: 'Explorer', price: 'Gratuit', perks: ['Recommandations de base', 'Sauvegarde limitée', 'Votes de groupe'] },
  { key: 'PLUS', name: 'Plus', price: 'Prix à définir', perks: ['Itinéraires détaillés', 'Simulations multiples', 'Export PDF et hors ligne'] },
  { key: 'VIP', name: 'VIP', price: 'Prix à définir', perks: ['Optimisation multi-scénarios', 'Alertes de prix', 'Collaboration avancée'] },
]
const ACTIONS = [['Compléter son profil', 50], ['Donner un avis vérifié', 30], ['Partager un voyage', 20]] as const

const inputClass = 'mt-2 w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 shadow-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100'

export default function AccountPage() {
  const { user, updateUser, logout } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<(typeof TABS)[number]>('Profil')
  const [profile, setProfile] = useState(() => loadUserProfile(user))
  const [savedProfile, setSavedProfile] = useState(() => loadUserProfile(user))
  const [saving, setSaving] = useState(false)
  const [loadingProfile, setLoadingProfile] = useState(!env.useMock)
  const [savedSuccess, setSavedSuccess] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [photoDraft, setPhotoDraft] = useState<string | null>(profile.photoUrl)
  const [interests, setInterests] = useState<Interest[]>(profile.interests as Interest[])
  const [emailDraft, setEmailDraft] = useState(profile.pendingEmail ?? profile.email)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const apply = (next: TravelProfile) => {
      setProfile(next)
      setSavedProfile(next)
      setPhotoDraft(next.photoUrl)
      setInterests(next.interests as Interest[])
      setEmailDraft(next.pendingEmail ?? next.email)
    }
    const fallback = loadUserProfile(user)
    apply(fallback)
    if (!env.useMock) {
      void fetchUserProfile(user)
        .then((result) => {
          if (active && result) {
            apply(result.profile)
          }
        })
        .catch(() => {
          if (active) setError('Impossible de charger les informations du compte.')
        })
        .finally(() => active && setLoadingProfile(false))
      void premiumService.getLoyalty().then((loyalty) => setProfile((current) => ({ ...current, tripMiles: loyalty.points }))).catch(() => undefined)
      void premiumService.getSubscription().then((subscription) => {
        if (subscription?.plan?.code) setProfile((current) => ({ ...current, subscription: subscription.plan.code }))
      }).catch(() => undefined)
    }
    return () => { active = false }
  }, [user, updateUser])

  const lv = useMemo(() => loyaltyLevel(profile.tripMiles ?? 620), [profile.tripMiles])

  const saveProfile = async () => {
    setSaving(true)
    setError(null)
    setSavedSuccess(null)
    const next = { ...profile, photoUrl: photoDraft, interests }
    try {
      if (env.useMock) {
        const demoProfile = { ...next, email: emailDraft.trim() || profile.email }
        saveUserProfile(demoProfile, user)
        setProfile(demoProfile)
        setSavedProfile(demoProfile)
        setEmailDraft(demoProfile.email)
        setSavedSuccess('Modifications enregistrées dans le mode démonstration frontend.')
      } else {
        const result = await saveUserProfileToApi(next, emailDraft, savedProfile.photoUrl)
        setProfile(result.profile)
        setSavedProfile(result.profile)
        setPhotoDraft(result.profile.photoUrl)
        setInterests(result.profile.interests as Interest[])
        setEmailDraft(result.profile.pendingEmail ?? result.profile.email)
        updateUser(result.user)
        setSavedSuccess(result.profile.pendingEmail
          ? 'Profil enregistré. Un code de confirmation a été envoyé à votre nouvelle adresse e-mail.'
          : 'Modifications enregistrées dans votre compte.')
      }
    } catch (cause) {
      if (axios.isAxiosError(cause) && cause.response?.status === 409) {
        setError('Cette adresse e-mail ou ce nom d’utilisateur est déjà utilisé.')
      } else if (axios.isAxiosError(cause) && cause.response?.status === 400) {
        setError('Certaines informations sont invalides. Vérifiez les champs et réessayez.')
      } else {
        setError('Impossible d’enregistrer les modifications. Vérifiez les données et réessayez.')
      }
    } finally {
      setSaving(false)
    }
  }

  const updateField = <K extends keyof typeof profile>(field: K, value: (typeof profile)[K]) => {
    setProfile((current) => ({ ...current, [field]: value }))
  }

  const handlePhotoRemove = () => {
    setPhotoDraft(null)
    setProfile((current) => ({ ...current, photoUrl: null }))
  }

  const isFormDirty = JSON.stringify({
    ...profile,
    tripMiles: savedProfile.tripMiles,
    subscription: savedProfile.subscription,
    photoUrl: photoDraft,
    interests,
  }) !== JSON.stringify(savedProfile)
    || emailDraft.trim().toLowerCase() !== (savedProfile.pendingEmail ?? savedProfile.email)

  const changePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPasswordError(null)
    if (newPassword !== confirmPassword) {
      setPasswordError('Les nouveaux mots de passe ne correspondent pas.')
      return
    }
    setPasswordSaving(true)
    try {
      await authService.changePassword(currentPassword, newPassword)
      await logout()
      navigate('/login', { replace: true, state: { message: 'Mot de passe modifié. Connectez-vous avec votre nouveau mot de passe.' } })
    } catch (cause) {
      const message = axios.isAxiosError(cause) && cause.response?.status === 401
        ? 'Le mot de passe actuel est incorrect.'
        : axios.isAxiosError(cause) && cause.response?.status === 400
          ? 'Le nouveau mot de passe doit être valide et différent de l’ancien.'
          : 'Impossible de modifier le mot de passe. Réessayez.'
      setPasswordError(message)
    } finally {
      setPasswordSaving(false)
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-6 py-10" aria-busy={loadingProfile}>
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.22em] text-coral-600">Mon compte</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Profil et préférences</h1>
        </div>
        <div className="flex items-center gap-3 rounded-full border border-slate-200 bg-white px-3 py-2 shadow-sm">
          <div className="grid size-10 place-items-center overflow-hidden rounded-full bg-blue-700 text-sm font-bold text-white">
            {photoDraft ? <img src={photoDraft} alt="Avatar" className="size-full object-cover" /> : buildInitials(`${profile.firstName} ${profile.lastName}`)}
          </div>
          <div>
            <p className="font-semibold text-slate-800">{profile.displayName || profile.firstName}</p>
            <p className="text-xs text-slate-500">{profile.subscription} · {profile.email}</p>
          </div>
        </div>
      </div>

      {loadingProfile && <p role="status" className="my-4 text-sm text-slate-600">Chargement des informations de votre compte…</p>}
      <Tabs tabs={TABS} value={tab} onChange={setTab} />

      {tab === 'Profil' && (
        <div className="space-y-6">
          <Card className="space-y-6">
            <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Photo de profil et identité</h2>
                <p className="mt-1 text-sm text-slate-600">Votre photo et vos informations sont enregistrées dans votre compte.</p>
              </div>
              <div className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${profile.emailVerified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}><CheckCircle2 size={14} /> {profile.emailVerified ? 'E-mail vérifié' : 'Vérification en attente'}</div>
            </div>
            <AccountPhotoEditor value={photoDraft} onChange={(next) => { setPhotoDraft(next); setProfile((current) => ({ ...current, photoUrl: next })) }} onRemove={handlePhotoRemove} />
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">Prénom<input value={profile.firstName} onChange={(e) => updateField('firstName', e.target.value)} className={inputClass} /></label>
              <label className="text-sm font-medium text-slate-700">Nom<input value={profile.lastName} onChange={(e) => updateField('lastName', e.target.value)} className={inputClass} /></label>
              <label className="text-sm font-medium text-slate-700">Nom d’affichage<input value={profile.displayName} onChange={(e) => updateField('displayName', e.target.value)} className={inputClass} /></label>
              <label className="text-sm font-medium text-slate-700">Nom d’utilisateur<input value={profile.username} onChange={(e) => updateField('username', e.target.value)} className={inputClass} /></label>
              <label className="text-sm font-medium text-slate-700">Adresse e-mail actuelle<input value={profile.email} readOnly className={`${inputClass} bg-slate-50`} /></label>
              <label className="text-sm font-medium text-slate-700">Nouvelle adresse e-mail<input type="email" autoComplete="email" value={emailDraft} onChange={(e) => setEmailDraft(e.target.value)} className={inputClass} /></label>
              {profile.pendingEmail && (
                <div className="md:col-span-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  Un code a été envoyé à <strong>{profile.pendingEmail}</strong>. Votre adresse actuelle restera active jusqu’à la confirmation.
                  <button type="button" onClick={() => navigate('/verify-email', { state: { email: profile.pendingEmail } })} className="ml-2 font-semibold underline">Saisir le code</button>
                </div>
              )}
              <label className="text-sm font-medium text-slate-700">Téléphone<input value={profile.phone} onChange={(e) => updateField('phone', e.target.value)} className={inputClass} /></label>
              <label className="text-sm font-medium text-slate-700">Date de naissance<input type="date" value={profile.dateOfBirth} onChange={(e) => updateField('dateOfBirth', e.target.value)} className={inputClass} /></label>
              <label className="text-sm font-medium text-slate-700">Pays<input value={profile.country} onChange={(e) => updateField('country', e.target.value)} className={inputClass} /></label>
              <label className="text-sm font-medium text-slate-700">Ville<input value={profile.city} onChange={(e) => updateField('city', e.target.value)} className={inputClass} /></label>
              <label className="text-sm font-medium text-slate-700">Langue préférée<input value={profile.preferredLanguage} onChange={(e) => updateField('preferredLanguage', e.target.value)} className={inputClass} /></label>
              <label className="text-sm font-medium text-slate-700">Fuseau horaire<input value={profile.timeZone} onChange={(e) => updateField('timeZone', e.target.value)} className={inputClass} /></label>
            </div>
          </Card>

          <Card className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Profil de voyage</h2>
              <p className="mt-1 text-sm text-slate-600">Ces préférences peuvent alimenter la création d’un nouveau voyage sans redemander toutes les informations.</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">Budget habituel<input type="number" min="0" step="0.01" value={profile.travelBudget} onChange={(e) => updateField('travelBudget', e.target.value)} className={inputClass} /></label>
              <label className="text-sm font-medium text-slate-700">Type de voyage préféré<select value={profile.travelTypes[0] ?? 'détente'} onChange={(e) => updateField('travelTypes', [e.target.value, ...profile.travelTypes.filter((item) => item !== e.target.value)])} className={inputClass}><option value="aventure">Aventure</option><option value="détente">Détente</option><option value="culture">Culture</option><option value="gastronomie">Gastronomie</option><option value="nature">Nature</option><option value="shopping">Shopping</option><option value="luxe">Luxe</option></select></label>
              <label className="text-sm font-medium text-slate-700 md:col-span-2">Destinations préférées<textarea value={profile.preferredDestinations} onChange={(e) => updateField('preferredDestinations', e.target.value)} className={`${inputClass} min-h-24`} /></label>
              <div className="md:col-span-2">
                <p className="text-sm font-medium text-slate-700">Centres d’intérêt</p>
                <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Préférences de voyage">
                  {INTERESTS.map((i) => (
                    <button key={i} type="button" aria-pressed={interests.includes(i)} onClick={() => setInterests((current) => current.includes(i) ? current.filter((x) => x !== i) : [...current, i])} className={`rounded-full border px-4 py-2 text-sm ${interests.includes(i) ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white text-slate-700'}`}>{i}</button>
                  ))}
                </div>
              </div>
              <label className="text-sm font-medium text-slate-700">Style d’hébergement<input value={profile.accommodationStyle} onChange={(e) => updateField('accommodationStyle', e.target.value)} className={inputClass} /></label>
              <label className="text-sm font-medium text-slate-700">Préférence de transport<input value={profile.transportPreference} onChange={(e) => updateField('transportPreference', e.target.value)} className={inputClass} /></label>
              <label className="text-sm font-medium text-slate-700">Nombre habituel de voyageurs<input type="number" min="1" value={profile.travelersCount} onChange={(e) => updateField('travelersCount', Number(e.target.value))} className={inputClass} /></label>
              <label className="text-sm font-medium text-slate-700">Contraintes particulières<input value={profile.specialConstraints} onChange={(e) => updateField('specialConstraints', e.target.value)} className={inputClass} /></label>
              <label className="text-sm font-medium text-slate-700">Priorité budget<select value={profile.priority} onChange={(e) => updateField('priority', e.target.value as 'Économies' | 'Équilibre' | 'Confort')} className={inputClass}><option value="Économies">Économies</option><option value="Équilibre">Équilibre</option><option value="Confort">Confort</option></select></label>
            </div>
          </Card>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button type="button" onClick={() => { setProfile(savedProfile); setPhotoDraft(savedProfile.photoUrl); setInterests(savedProfile.interests as Interest[]); setEmailDraft(savedProfile.pendingEmail ?? savedProfile.email); setSavedSuccess(null); setError(null); }} className="rounded-full border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-700">Annuler</button>
            <button type="button" disabled={!isFormDirty || saving || loadingProfile} onClick={saveProfile} className="rounded-full bg-blue-600 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
          </div>
          {savedSuccess && <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{savedSuccess}</p>}
          {error && <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
        </div>
      )}

      {tab === 'Abonnement' && (
        <div className="space-y-6">
          <Card className="space-y-4">
            <div className="flex items-center gap-3"><Sparkles className="text-blue-600" size={20} /><h2 className="text-xl font-bold text-slate-900">Abonnement actuel</h2></div>
            <div className="grid gap-4 md:grid-cols-3">
              {PLANS.map((p) => (
                <div key={p.key} className={`rounded-3xl border p-5 ${profile.subscription === p.key ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white'}`}>
                  <h3 className="text-xl font-bold text-slate-900">{p.name}</h3>
                  <p className="mt-2 text-sm text-slate-600">{p.price}</p>
                  <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-slate-700">{p.perks.map((perk) => <li key={perk}>{perk}</li>)}</ul>
                  {profile.subscription === p.key && <p className="mt-4 font-semibold text-blue-700">Abonnement actuel</p>}
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900">TripMiles et niveau de fidélité</h2>
            <p className="text-3xl font-bold text-slate-900">{profile.tripMiles ?? 620} points <span className="text-base font-medium text-slate-500">· niveau {lv.level}</span></p>
            <p className="text-sm text-slate-600">{lv.next ? `Encore ${lv.next.missing} points pour atteindre ${lv.next.name}.` : 'Niveau maximum atteint.'}</p>
            <div className="grid gap-3 sm:grid-cols-4">{LEVELS.map((level) => <div key={level.name} className={`rounded-2xl border p-4 ${level.name === lv.level ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white'}`}><p className="font-semibold text-slate-800">{level.name}</p><p className="mt-1 text-xs text-slate-500">dès {level.min} pts</p></div>)}</div>
            <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">{ACTIONS.map(([label, pts]) => <li key={label}>{label} : +{pts} points</li>)}</ul>
          </Card>
        </div>
      )}

      {tab === 'TripMiles' && (
        <Card className="space-y-4">
          <p className="text-2xl font-bold">{profile.tripMiles ?? 620} points · niveau {lv.level}</p>
          <p>{lv.next ? `Encore ${lv.next.missing} points pour atteindre ${lv.next.name}.` : 'Niveau maximum atteint.'}</p>
          <ul className="grid gap-2 sm:grid-cols-4">{LEVELS.map((l) => <li key={l.name} className={`rounded-xl border p-3 ${l.name === lv.level ? 'border-blue-600 bg-blue-50' : 'border-slate-200'}`}>{l.name}<br /><span className="text-sm text-slate-500">dès {l.min} pts</span></li>)}</ul>
          <ul className="list-disc pl-5">{ACTIONS.map(([a, pts]) => <li key={a}>{a} : +{pts} points</li>)}</ul>
        </Card>
      )}

      {tab === 'Sécurité' && (
        <div className="space-y-6">
          <Card className="space-y-4">
            <div className="flex items-center gap-3"><Mail className="text-blue-600" size={20} /><h2 className="text-xl font-bold text-slate-900">Sécurité du compte</h2></div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Adresse e-mail du compte</p>
              <p className="mt-2 font-semibold text-slate-900">{profile.email}</p>
              <div className="mt-3 flex items-center gap-2 text-sm text-emerald-700"><ShieldCheck size={16} /> {profile.emailVerified ? 'Email vérifié' : 'Vérification en attente'}</div>
              {profile.pendingEmail && <p className="mt-2 text-sm text-amber-800">Nouvelle adresse en attente de confirmation : {profile.pendingEmail}</p>}
            </div>
            <form onSubmit={changePassword} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="font-semibold text-slate-900">Modifier le mot de passe</h3>
              <label className="block text-sm font-medium text-slate-700">Mot de passe actuel<input type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className={inputClass} /></label>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block text-sm font-medium text-slate-700">Nouveau mot de passe<input type="password" autoComplete="new-password" minLength={10} maxLength={128} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={inputClass} /></label>
                <label className="block text-sm font-medium text-slate-700">Confirmer le nouveau mot de passe<input type="password" autoComplete="new-password" minLength={10} maxLength={128} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className={inputClass} /></label>
              </div>
              {passwordError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{passwordError}</p>}
              <p className="text-sm text-slate-500">Après modification, vous devrez vous reconnecter avec votre nouveau mot de passe.</p>
              <button type="submit" disabled={passwordSaving} className="rounded-full bg-blue-600 px-5 py-3 font-semibold text-white disabled:opacity-60">{passwordSaving ? 'Modification…' : 'Modifier le mot de passe'}</button>
            </form>
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-3"><Lock size={18} className="text-slate-700" /><span className="font-medium text-slate-800">Authentification multifacteur</span></div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${profile.mfaEnabled ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{profile.mfaEnabled ? 'Activée' : 'Désactivée'}</span>
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center gap-3"><AlertTriangle className="text-rose-600" size={20} /><h2 className="text-xl font-bold text-slate-900">Actions sensibles</h2></div>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => { void logout().then(() => navigate('/')) }} className="rounded-full border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-800">Se déconnecter</button>
              <button type="button" className="rounded-full border border-rose-200 bg-rose-50 px-5 py-3 font-semibold text-rose-700" onClick={() => window.confirm('Voulez-vous vraiment demander la suppression de votre compte ?') && alert('Demande de suppression enregistrée. Le backend doit confirmer l’exécution.')}>Demander la suppression du compte</button>
            </div>
          </Card>
        </div>
      )}
    </section>
  )
}