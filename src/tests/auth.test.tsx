import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthContext, type AuthState } from '../app/authContext'
import RequireAuth from '../components/guards/RequireAuth'
import { registerSchema } from '../features/auth/schemas'
import type { User } from '../types'

const traveler: User = { id: '1', fullName: 'Sami', email: 's@x.tn', role: 'TRAVELER', subscription: 'EXPLORER' }
const noop = async () => undefined
const state = (user: User | null, ready = true): AuthState => ({
  user,
  ready,
  updateUser: () => undefined,
  login: async () => ({ accessToken: 'test-token', user: traveler }),
  register: async () => ({ verificationRequired: false, user: traveler }),
  verifyEmail: noop,
  resendVerification: noop,
  logout: noop,
})

const renderGuard = (auth: AuthState, roles?: User['role'][]) =>
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={['/secret']}>
        <Routes>
          <Route element={<RequireAuth roles={roles} />}>
            <Route path="/secret" element={<p>secret</p>} />
          </Route>
          <Route path="/login" element={<p>login page</p>} />
          <Route path="/forbidden" element={<p>forbidden page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )

describe('RequireAuth', () => {
  it('redirects anonymous users to /login', () => {
    renderGuard(state(null))
    expect(screen.getByText('login page')).toBeInTheDocument()
  })
  it('blocks a traveler from an admin route', () => {
    renderGuard(state(traveler), ['ADMIN'])
    expect(screen.getByText('forbidden page')).toBeInTheDocument()
  })
  it('lets an allowed role through', () => {
    renderGuard(state(traveler), ['TRAVELER'])
    expect(screen.getByText('secret')).toBeInTheDocument()
  })
})

describe('registerSchema', () => {
  const ok = { fullName: 'Sami Ben', email: 's@x.tn', password: 'Voyage2026ok', confirm: 'Voyage2026ok' }
  it('accepts a strong password', () => expect(registerSchema.safeParse(ok).success).toBe(true))
  it('rejects a weak password', () => expect(registerSchema.safeParse({ ...ok, password: 'abc', confirm: 'abc' }).success).toBe(false))
  it('rejects mismatched confirmation', () => expect(registerSchema.safeParse({ ...ok, confirm: 'other' }).success).toBe(false))
})