// @ts-nocheck
import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requirePlan } from '../../middleware/requirePlan.js'
import { validate } from '../../middleware/validate.js'
import { AppError } from '../../middleware/errors.js'

export const budgetRouter = Router()
budgetRouter.use(authenticate)

budgetRouter.get('/budget/trips/:tripId/expenses', async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.tripId, userId: req.auth!.id } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    res.json(await prisma.expense.findMany({ where: { tripId: trip.id }, orderBy: { spentAt: 'desc' } }))
  } catch (error) { next(error) }
})

const expenseSchema = z.object({ category: z.enum(['TRANSPORT', 'LODGING', 'MEALS', 'ACTIVITIES', 'OTHER']), label: z.string().trim().min(1).max(120), amount: z.number().positive(), spentAt: z.string().datetime().default(() => new Date().toISOString()) })

budgetRouter.post('/budget/trips/:tripId/expenses', validate(expenseSchema), async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.tripId, userId: req.auth!.id } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    const expense = await prisma.expense.create({ data: { tripId: trip.id, userId: req.auth!.id, category: req.body.category, label: req.body.label, amount: req.body.amount, spentAt: new Date(req.body.spentAt) } })

    const [total, recent] = await Promise.all([
      prisma.expense.aggregate({ where: { tripId: trip.id }, _sum: { amount: true } }),
      prisma.notification.findFirst({ where: { userId: req.auth!.id, tripId: trip.id, type: 'BUDGET_ALERT' }, orderBy: { createdAt: 'desc' } }),
    ])
    const used = Number(total._sum.amount ?? 0)
    const percentage = Number(trip.budget) > 0 ? used / Number(trip.budget) : 0
    if (percentage >= 0.8 && (!recent || Number(recent.scheduledFor?.getTime() ?? 0) < Date.now() - 24 * 60 * 60 * 1000)) {
      await prisma.notification.create({ data: { userId: req.auth!.id, tripId: trip.id, type: 'BUDGET_ALERT', title: percentage >= 1 ? 'Budget dépassé' : 'Budget à 80%', message: `Vous avez utilisé ${Math.round(percentage * 100)} % de votre budget.`, scheduledFor: new Date() } })
    }
    res.status(201).json(expense)
  } catch (error) { next(error) }
})

budgetRouter.delete('/budget/trips/:tripId/expenses/:expenseId', async (req, res, next) => {
  try {
    const deleted = await prisma.expense.deleteMany({ where: { id: req.params.expenseId, tripId: req.params.tripId, userId: req.auth!.id } })
    if (!deleted.count) throw new AppError(404, 'Dépense introuvable.')
    res.status(204).end()
  } catch (error) { next(error) }
})

budgetRouter.get('/budget/trips/:tripId/report', async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.tripId, userId: req.auth!.id } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    const expenses = await prisma.expense.findMany({ where: { tripId: trip.id } })
    const breakdown = { TRANSPORT: 0, LODGING: 0, MEALS: 0, ACTIVITIES: 0, OTHER: 0 } as Record<string, number>
    for (const expense of expenses) breakdown[expense.category] = (breakdown[expense.category] ?? 0) + Number(expense.amount)
    const total = Object.values(breakdown).reduce((sum, value) => sum + value, 0)
    res.json({ total, perPerson: total / trip.travelers, remaining: Number(trip.budget) - total, percentageUsed: Number(trip.budget) ? total / Number(trip.budget) : 0, breakdown })
  } catch (error) { next(error) }
})

budgetRouter.post('/budget/trips/:tripId/twin', requirePlan('PLUS'), validate(z.object({ nightlyPrice: z.number().positive(), paidActivities: z.number().int().nonnegative() })), async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.tripId, userId: req.auth!.id } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    const lodging = req.body.nightlyPrice * trip.durationDays
    const activities = req.body.paidActivities * 50
    const estimated = lodging + activities + Number(trip.departureFactor) * trip.travelers * 100
    res.json({ estimated, difference: estimated - Number(trip.budget), withinBudget: estimated <= Number(trip.budget) })
  } catch (error) { next(error) }
})

budgetRouter.get('/budget/trips/:tripId/savings', async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.tripId, userId: req.auth!.id } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    res.json([
      { label: 'Déplacer les réservations hors saison', savings: 15 },
      { label: 'Choisir un hébergement avec petit-déjeuner', savings: 10 },
      { label: 'Conserver les activités prioritaires', savings: 5 },
    ])
  } catch (error) { next(error) }
})
