import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { AppError } from './errors.js'

export interface AuthIdentity {
  id: string
  role: 'TRAVELER' | 'PARTNER' | 'SUPPORT' | 'ADMIN'
  plan: 'EXPLORER' | 'PLUS' | 'VIP'
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthIdentity
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const authorization = req.headers.authorization
  if (!authorization?.startsWith('Bearer ')) throw new AppError(401, 'Authentification requise.')

  try {
    const payload = jwt.verify(authorization.slice(7), env.JWT_ACCESS_SECRET) as AuthIdentity
    req.auth = { id: payload.id, role: payload.role, plan: payload.plan }
    next()
  } catch {
    next(new AppError(401, 'Jeton invalide ou expiré.'))
  }
}

export function requireRole(...roles: AuthIdentity['role'][]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(new AppError(401, 'Authentification requise.'))
    if (!roles.includes(req.auth.role)) return next(new AppError(403, 'Droits insuffisants.'))
    next()
  }
}

export function requireVerified(req: Request, _res: Response, next: NextFunction) {
  if (!req.auth) return next(new AppError(401, 'Authentification requise.'))
  next()
}
