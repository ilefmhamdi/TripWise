import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { authService } from '../services/authService'
import type { User } from '../types'
import { AuthContext, type AuthState } from './authContext'

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let active = true
    authService
      .refresh()
      .then((res) => active && res && setUser(res.user))
      .catch(() => undefined) // no valid session: stay logged out
      .finally(() => active && setReady(true))
    const onExpired = () => setUser(null)
    window.addEventListener('auth:expired', onExpired)
    return () => {
      active = false
      window.removeEventListener('auth:expired', onExpired)
    }
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      user,
      ready,
      login: async (p) => setUser((await authService.login(p)).user),
      register: async (p) => setUser((await authService.register(p)).user),
      logout: async () => {
        await authService.logout().catch(() => undefined)
        setUser(null)
      },
    }),
    [user, ready],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}