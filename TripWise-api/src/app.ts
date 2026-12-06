import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import rateLimit from 'express-rate-limit'
import swaggerUi from 'swagger-ui-express'
import { env } from './config/env.js'
import { authRouter } from './modules/identity/auth.js'
import { usersRouter } from './modules/identity/users.js'
import { errorHandler, notFound } from './middleware/errors.js'
import { catalogRouter } from './modules/catalog/catalog.js'
import { travelRouter } from './modules/travel/travel.js'
import { budgetRouter } from './modules/budget/budget.js'
import { groupRouter } from './modules/group/group.js'
import { vaultRouter } from './modules/vault/vault.js'
import { subscriptionRouter, paymentWebhookRouter } from './modules/subscription/subscription.js'
import { loyaltyRouter, reviewRouter } from './modules/loyalty/loyalty.js'
import { notificationRouter } from './modules/notification/notification.js'
import { adminRouter, supportRouter } from './modules/admin/admin.js'
import { prisma } from './lib/prisma.js'
import path from 'node:path'

const openApi = {
  openapi: '3.1.0',
  info: { title: 'TripWise API', version: '1.0.0' },
  servers: [{ url: '/api' }],
  paths: {
    '/auth/register': { post: { summary: 'Créer un compte', responses: { 201: { description: 'Compte créé' } } } },
    '/auth/login': { post: { summary: 'Connexion', responses: { 200: { description: 'Session ou défi MFA' } } } },
    '/auth/refresh': { post: { summary: 'Renouveler la session' } },
    '/auth/logout': { post: { summary: 'Fermer la session' } },
    '/users/me': { get: { summary: 'Profil utilisateur' } },
    '/profile/travel': { get: { summary: 'Préférences de voyage' }, put: { summary: 'Mettre à jour les préférences' } },
  },
}

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({ origin: env.CORS_ORIGIN.split(',').map((value) => value.trim()), credentials: true }))
  app.use('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }))
  app.use(express.json({ limit: '1mb' }))
  app.use(cookieParser())
  app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }))

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'tripwise-api' }))
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApi))
  app.use('/api/auth', authRouter)
  app.use('/api', usersRouter)
  app.get('/api/travel/shared/:token', async (req, res, next) => {
    try {
      const trip = await prisma.trip.findFirst({ where: { shareToken: req.params.token }, include: { destination: true } })
      if (!trip) return res.status(404).json({ message: 'Partage introuvable.' })
      return res.json({ title: trip.title, destination: trip.destination.name, strategy: trip.strategy, durationDays: trip.durationDays, travelers: trip.travelers })
    } catch (error) { next(error) }
  })
  app.use('/api', catalogRouter)
  app.use('/api', travelRouter)
  app.use('/api', budgetRouter)
  app.use('/api', groupRouter)
  app.use('/api', vaultRouter)
  app.use('/api', subscriptionRouter)
  app.use('/api', paymentWebhookRouter)
  app.use('/api', loyaltyRouter)
  app.use('/api', reviewRouter)
  app.use('/api', notificationRouter)
  app.use('/api', adminRouter)
  app.use('/api', supportRouter)
  app.use('/uploads', express.static(path.resolve('uploads'), { dotfiles: 'deny', fallthrough: false }))
  app.use(notFound)
  app.use(errorHandler)
  return app
}
