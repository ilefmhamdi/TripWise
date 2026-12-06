// @ts-nocheck
import { Router } from 'express'
import crypto from 'node:crypto'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'
import { authenticate, requireVerified } from '../../middleware/authenticate.js'
import { validate } from '../../middleware/validate.js'
import { AppError } from '../../middleware/errors.js'

export const loyaltyRouter = Router()
loyaltyRouter.use(authenticate)

loyaltyRouter.get('/loyalty/me', async (req, res, next) => {
  try {
    const transactions = await prisma.milesTransaction.findMany({ where: { userId: req.auth!.id, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] } })
    const points = transactions.reduce((sum, transaction) => sum + transaction.points, 0)
    const level = points >= 4000 ? 'Elite' : points >= 1500 ? 'Platinum' : points >= 500 ? 'Gold' : 'Silver'
    const nextLevel = level === 'Silver' ? 500 : level === 'Gold' ? 1500 : level === 'Platinum' ? 4000 : null
    res.json({ points, level, pointsToNextLevel: nextLevel === null ? 0 : Math.max(0, nextLevel - points), expiringSoon: transactions.filter((transaction) => transaction.expiresAt && transaction.expiresAt.getTime() - Date.now() < 30 * 24 * 60 * 60 * 1000).reduce((sum, transaction) => sum + transaction.points, 0) })
  } catch (error) { next(error) }
})

loyaltyRouter.get('/loyalty/transactions', async (req, res, next) => {
  try {
    res.json(await prisma.milesTransaction.findMany({ where: { userId: req.auth!.id }, orderBy: { createdAt: 'desc' } }))
  } catch (error) { next(error) }
})

loyaltyRouter.post('/loyalty/redeem', validate(z.object({ points: z.number().int().positive(), reward: z.enum(['EXPORT', 'SIMULATION', 'BADGE']) })), async (req, res, next) => {
  try {
    const earned = await prisma.milesTransaction.findMany({ where: { userId: req.auth!.id } })
    const available = earned.reduce((sum, transaction) => sum + transaction.points, 0)
    if (available < req.body.points) throw new AppError(400, 'Points insuffisants.')
    await prisma.milesTransaction.create({ data: { userId: req.auth!.id, points: -req.body.points, type: 'SPEND', reason: `Échange ${req.body.reward}`, sourceType: 'LOYALTY_REDEEM', sourceId: crypto.randomUUID() } })
    res.status(201).json({ redeemed: req.body.points, reward: req.body.reward })
  } catch (error) { next(error) }
})

export const reviewRouter = Router()

reviewRouter.post('/reviews', authenticate, requireVerified, validate(z.object({ destinationId: z.string().uuid(), rating: z.number().int().min(1).max(5), comment: z.string().trim().max(1000).optional() })), async (req, res, next) => {
  try {
    const existing = await prisma.review.findUnique({ where: { userId_destinationId: { userId: req.auth!.id, destinationId: req.body.destinationId } } })
    if (existing) throw new AppError(409, 'Vous avez déjà publié un avis pour cette destination.')
    const review = await prisma.review.create({ data: { userId: req.auth!.id, destinationId: req.body.destinationId, rating: req.body.rating, comment: req.body.comment, status: 'PENDING' } })
    res.status(201).json(review)
  } catch (error) { next(error) }
})

reviewRouter.get('/destinations/:id/reviews', authenticate, async (req, res, next) => {
  try {
    res.json(await prisma.review.findMany({ where: { destinationId: req.params.id, status: 'APPROVED' }, orderBy: { createdAt: 'desc' } }))
  } catch (error) { next(error) }
})
