import { Router } from 'express'
import crypto from 'node:crypto'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'
import { authenticate, requireVerified } from '../../middleware/authenticate.js'
import { validate } from '../../middleware/validate.js'
import { AppError } from '../../middleware/errors.js'

export const subscriptionRouter = Router()

subscriptionRouter.get('/plans', async (_req, res, next) => {
  try {
    res.json(await prisma.subscriptionPlan.findMany({ where: { active: true }, orderBy: { priceMonthly: 'asc' } }))
  } catch (error) { next(error) }
})

subscriptionRouter.get('/subscriptions/me', authenticate, async (req, res, next) => {
  try {
    const subscription = await prisma.subscription.findFirst({ where: { userId: req.auth!.id, status: 'ACTIVE' }, include: { plan: true }, orderBy: { startedAt: 'desc' } })
    res.json(subscription ?? { status: 'EXPIRED', plan: { code: 'EXPLORER' } })
  } catch (error) { next(error) }
})

subscriptionRouter.post('/subscriptions/checkout', authenticate, requireVerified, validate(z.object({ planCode: z.enum(['EXPLORER', 'PLUS', 'VIP']) })), async (req, res, next) => {
  try {
    let plan = await prisma.subscriptionPlan.findUnique({ where: { code: req.body.planCode } })
    if (!plan) plan = await prisma.subscriptionPlan.create({ data: { code: req.body.planCode, name: req.body.planCode, priceMonthly: req.body.planCode === 'EXPLORER' ? 0 : req.body.planCode === 'PLUS' ? 29 : 79 } })
    const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    const subscription = await prisma.subscription.create({ data: { userId: req.auth!.id, planId: plan.id, status: 'PENDING', currentPeriodEnd: periodEnd } })
    const payment = await prisma.payment.create({ data: { subscriptionId: subscription.id, userId: req.auth!.id, amount: plan.priceMonthly, provider: 'TEST', providerPaymentId: `test-${crypto.randomUUID()}`, idempotencyKey: crypto.randomUUID(), status: 'PENDING' } })
    res.status(201).json({ subscriptionId: subscription.id, paymentId: payment.id, provider: 'TEST', checkoutUrl: null, status: 'PENDING' })
  } catch (error) { next(error) }
})

subscriptionRouter.post('/subscriptions/cancel', authenticate, async (req, res, next) => {
  try {
    const subscription = await prisma.subscription.findFirst({ where: { userId: req.auth!.id, status: 'ACTIVE' } })
    if (!subscription) throw new AppError(404, 'Abonnement actif introuvable.')
    await prisma.subscription.update({ where: { id: subscription.id }, data: { status: 'CANCELED', canceledAt: new Date() } })
    res.status(204).end()
  } catch (error) { next(error) }
})

export const paymentWebhookRouter = Router()

paymentWebhookRouter.post('/payments/webhook', async (req, res, next) => {
  try {
    const event = Buffer.isBuffer(req.body)
      ? JSON.parse(req.body.toString('utf8')) as { providerEventId?: string; providerPaymentId?: string; type?: string }
      : req.body as { providerEventId?: string; providerPaymentId?: string; type?: string }
    if (!event.providerEventId || !event.providerPaymentId) throw new AppError(400, 'Événement invalide.')
    const existing = await prisma.paymentEvent.findUnique({ where: { providerEventId: event.providerEventId } })
    if (existing) return res.status(200).json({ received: true, duplicated: true })
    await prisma.paymentEvent.create({ data: { providerEventId: event.providerEventId, type: event.type ?? 'payment.updated' } })
    const payment = await prisma.payment.findUnique({ where: { providerPaymentId: event.providerPaymentId } })
    if (!payment) throw new AppError(404, 'Paiement introuvable.')
    if (event.type === 'payment.succeeded') {
      await prisma.$transaction([
        prisma.payment.update({ where: { id: payment.id }, data: { status: 'SUCCEEDED' } }),
        prisma.subscription.update({ where: { id: payment.subscriptionId }, data: { status: 'ACTIVE', startedAt: new Date() } }),
        prisma.user.update({ where: { id: payment.userId }, data: { plan: (await prisma.subscription.findUnique({ where: { id: payment.subscriptionId }, include: { plan: true } }))?.plan.code ?? 'EXPLORER' } }),
      ])
    } else if (event.type === 'payment.failed') {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: 'FAILED' } })
    }
    res.status(200).json({ received: true })
  } catch (error) { next(error) }
})
