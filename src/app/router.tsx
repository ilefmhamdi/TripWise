import { createBrowserRouter } from 'react-router-dom'
import RequireAuth from '../components/guards/RequireAuth'
import MainLayout from '../components/layout/MainLayout'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import HomePage from '../pages/HomePage'

const page = (load: () => Promise<{ default: React.ComponentType }>) => ({
  lazy: async () => ({ Component: (await load()).default }),
})

export const router = createBrowserRouter([
  {
    HydrateFallback: LoadingSpinner,
    element: <MainLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'login', ...page(() => import('../pages/LoginPage')) },
      { path: 'register', ...page(() => import('../pages/RegisterPage')) },
      { path: 'forgot-password', ...page(() => import('../pages/ForgotPasswordPage')) },
      { path: 'reset-password', ...page(() => import('../pages/ResetPasswordPage')) },
      { path: 'verify-email', ...page(() => import('../pages/VerifyEmailPage')) },
      { path: 'forbidden', ...page(() => import('../pages/ForbiddenPage')) },
      {
        element: <RequireAuth />,
        children: [
          { path: 'dashboard', ...page(() => import('../pages/DashboardPage')) },
          { path: 'plan', ...page(() => import('../pages/PlannerPage')) },
          { path: 'trip', ...page(() => import('../pages/TripPage')) },
          { path: 'group', ...page(() => import('../pages/GroupPage')) },
          { path: 'vault', ...page(() => import('../pages/VaultPage')) },
          { path: 'account', ...page(() => import('../pages/AccountPage')) },
        ],
      },
      {
        element: <RequireAuth roles={['ADMIN']} />,
        children: [{ path: 'admin', ...page(() => import('../pages/AdminPage')) }],
      },
      { path: '*', ...page(() => import('../pages/NotFoundPage')) },
    ],
  },
])