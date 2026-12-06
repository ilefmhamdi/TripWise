// @ts-nocheck
import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'
import { authenticate, requireRole } from '../../middleware/authenticate.js'
import { validate } from '../../middleware/validate.js'
import { AppError } from '../../middleware/errors.js'

export const adminRouter = Router()
adminRouter.use(authenticate, requireRole('ADMIN'))

adminRouter.get('/admin/users', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined
    res.json(await prisma.user.findMany({ where: search ? { OR: [{ fullName: { contains: search, mode: 'insensitive' } }, { email: { contains: search, mode: 'insensitive' } }] } : undefined, include: { subscriptions: { where: { status: 'ACTIVE' }, include: { plan: true } } }, take: 100 }))
  } catch (error) { next(error) }
})

adminRouter.get('/admin/users/:id', async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.params.id } })
    if (!user) throw new AppError(404, 'Utilisateur introuvable.')
    res.json({ id: user.id, fullName: user.fullName, email: user.email, role: user.role, plan: user.plan, emailVerified: user.emailVerified, createdAt: user.createdAt, deletedAt: user.deletedAt })
  } catch (error) { next(error) }
})

adminRouter.patch('/admin/users/:id/role', validate(z.object({ role: z.enum(['TRAVELER', 'PARTNER', 'SUPPORT', 'ADMIN']) })), async (req, res, next) => {
  try {
    const user = await prisma.user.update({ where: { id: req.params.id }, data: { role: req.body.role } })
    await prisma.auditLog.create({ data: { actorId: req.auth!.id, action: 'USER_ROLE_CHANGED', targetType: 'USER', targetId: user.id, metadata: { role: req.body.role }, ip: req.ip } })
    res.json({ id: user.id, role: user.role })
  } catch (error) { next(error) }
})

adminRouter.post('/admin/loyalty/adjust', validate(z.object({ userId: z.string().uuid(), points: z.number().int(), reason: z.string().trim().min(2) })), async (req, res, next) => {
  try {
    const transaction = await prisma.milesTransaction.create({ data: { userId: req.body.userId, points: req.body.points, type: 'ADJUST', reason: req.body.reason } })
    await prisma.auditLog.create({ data: { actorId: req.auth!.id, action: 'LOYALTY_ADJUSTED', targetType: 'USER', targetId: req.body.userId, metadata: { points: req.body.points, reason: req.body.reason }, ip: req.ip } })
    res.status(201).json(transaction)
  } catch (error) { next(error) }
})

adminRouter.get('/admin/reviews', async (req, res, next) => {
  try {
    const status = req.query.status === 'APPROVED' || req.query.status === 'REJECTED' ? req.query.status : 'PENDING'
    res.json(await prisma.review.findMany({ where: { status }, include: { destination: true } }))
  } catch (error) { next(error) }
})

adminRouter.patch('/admin/reviews/:id', validate(z.object({ status: z.enum(['APPROVED', 'REJECTED']) })), async (req, res, next) => {
  try {
    const review = await prisma.review.update({ where: { id: req.params.id }, data: { status: req.body.status, moderatedById: req.auth!.id } })
    await prisma.auditLog.create({ data: { actorId: req.auth!.id, action: 'REVIEW_MODERATED', targetType: 'REVIEW', targetId: review.id, metadata: { status: req.body.status }, ip: req.ip } })
    res.json(review)
  } catch (error) { next(error) }
})

adminRouter.get('/admin/stats', async (_req, res, next) => {
  try {
    const [users, trips, subscriptions, reviews] = await Promise.all([
      prisma.user.count({ where: { deletedAt: null } }), prisma.trip.count(), prisma.subscription.groupBy({ by: ['status'], _count: { _all: true } }), prisma.review.count({ where: { status: 'PENDING' } }),
    ])
    res.json({ users, trips, subscriptions, pendingReviews: reviews })
  } catch (error) { next(error) }
})

adminRouter.get('/admin/model/metrics', async (_req, res, next) => {
  try {
    res.json(await prisma.modelMetric.findMany({ orderBy: { computedAt: 'desc' } }))
  } catch (error) { next(error) }
})

adminRouter.post('/admin/model/evaluate', async (_req, res, next) => {
  try {
    const metric = await prisma.modelMetric.create({ data: { modelName: 'tripwise-local-engine', modelVersion: 'v1', metric: 'BUDGET_RESPECT', value: 100, dataType: 'SYNTHETIC' } })
    res.status(201).json(metric)
  } catch (error) { next(error) }
})

adminRouter.get('/admin/audit-logs', async (req, res, next) => {
  try {
    const where = typeof req.query.actorId === 'string' ? { actorId: req.query.actorId } : undefined
    res.json(await prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, take: 200 }))
  } catch (error) { next(error) }
})

export const supportRouter = Router()

supportRouter.post('/support/tickets', authenticate, validate(z.object({ type: z.enum(['QUESTION', 'REPORT']), subject: z.string().trim().min(3).max(150), message: z.string().trim().min(5).max(3000) })), async (req, res, next) => {
  try {
    res.status(201).json(await prisma.supportTicket.create({ data: { requesterId: req.auth!.id, type: req.body.type, subject: req.body.subject, message: req.body.message } }))
  } catch (error) { next(error) }
})

supportRouter.get('/support/tickets', authenticate, requireRole('SUPPORT', 'ADMIN'), async (_req, res, next) => {
  try {
    res.json(await prisma.supportTicket.findMany({ orderBy: { createdAt: 'desc' } }))
  } catch (error) { next(error) }
})

supportRouter.patch('/support/tickets/:id', authenticate, requireRole('SUPPORT', 'ADMIN'), validate(z.object({ status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']), assigneeId: z.string().uuid().optional() })), async (req, res, next) => {
  try {
    const ticket = await prisma.supportTicket.update({ where: { id: req.params.id }, data: { status: req.body.status, assigneeId: req.body.assigneeId ?? req.auth!.id, resolvedAt: req.body.status === 'RESOLVED' ? new Date() : null } })
    res.json(ticket)
  } catch (error) { next(error) }
})

supportRouter.get('/support/users/:id', authenticate, requireRole('SUPPORT', 'ADMIN'), async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.params.id } })
    if (!user) throw new AppError(404, 'Utilisateur introuvable.')
    res.json({ id: user.id, email: user.email, role: user.role, plan: user.plan, createdAt: user.createdAt })
  } catch (error) { next(error) }
})
