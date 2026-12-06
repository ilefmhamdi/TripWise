import type { NextFunction, Request, Response } from 'express'
import { hasPlan, type PlanCode } from '../config/entitlements.js'
import { AppError } from './errors.js'

export function requirePlan(required: PlanCode) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(new AppError(401, 'Authentification requise.'))
    if (!hasPlan(req.auth.plan, required)) return next(new AppError(403, 'Abonnement insuffisant.'))
    next()
  }
}
