import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import type { UserRole } from '../../types'
import LoadingSpinner from '../ui/LoadingSpinner'

// UI guard only: the Spring backend remains the source of truth for permissions.
export default function RequireAuth({ roles }: { roles?: UserRole[] }) {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <LoadingSpinner />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) return <Navigate to="/forbidden" replace />
  return <Outlet />
}