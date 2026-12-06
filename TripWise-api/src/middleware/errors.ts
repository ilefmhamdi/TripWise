import type { NextFunction, Request, Response } from 'express'

export class AppError extends Error {
  constructor(public status: number, message: string, public errors?: Record<string, string>) {
    super(message)
  }
}

export function notFound(req: Request, res: Response) {
  res.status(404).json({ message: 'Ressource introuvable.' })
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof AppError) {
    return res.status(error.status).json({ message: error.message, errors: error.errors })
  }

  console.error(error)
  return res.status(500).json({ message: 'Erreur interne du serveur.' })
}
