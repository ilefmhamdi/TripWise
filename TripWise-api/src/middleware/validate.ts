import type { NextFunction, Request, Response } from 'express'
import { ZodType } from 'zod'
import { AppError } from './errors.js'

export function validate(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body)
    if (!result.success) {
      const errors: Record<string, string> = {}
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || 'body'
        errors[key] = issue.message
      }
      return next(new AppError(400, 'Données invalides.', errors))
    }
    req.body = result.data
    next()
  }
}
