// @ts-nocheck
import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'
import { authenticate, requireRole } from '../../middleware/authenticate.js'
import { validate } from '../../middleware/validate.js'
import { AppError } from '../../middleware/errors.js'

export const catalogRouter = Router()

catalogRouter.get('/destinations', authenticate, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1))
    const size = Math.min(100, Math.max(1, Number(req.query.size ?? 20)))
    const [items, total] = await Promise.all([
      prisma.destination.findMany({ where: { active: true }, include: { activities: true }, skip: (page - 1) * size, take: size }),
      prisma.destination.count({ where: { active: true } }),
    ])
    res.json({ items, page, size, total })
  } catch (error) { next(error) }
})

catalogRouter.get('/destinations/:id', authenticate, async (req, res, next) => {
  try {
    const destination = await prisma.destination.findFirst({ where: { id: req.params.id, active: true }, include: { activities: true } })
    if (!destination) throw new AppError(404, 'Destination introuvable.')
    res.json(destination)
  } catch (error) { next(error) }
})

const destinationSchema = z.object({
  name: z.string().trim().min(2),
  country: z.string().trim().min(2),
  costFactor: z.number().positive(),
  baseFlightCost: z.number().nonnegative(),
  bestMonths: z.array(z.number().int().min(1).max(12)),
  description: z.string().optional(),
  isSynthetic: z.boolean().default(true),
})

catalogRouter.post('/admin/destinations', authenticate, requireRole('ADMIN'), validate(destinationSchema), async (req, res, next) => {
  try {
    const destination = await prisma.destination.create({ data: { ...req.body, costFactor: req.body.costFactor, baseFlightCost: req.body.baseFlightCost } })
    res.status(201).json(destination)
  } catch (error) { next(error) }
})

catalogRouter.patch('/admin/destinations/:id', authenticate, requireRole('ADMIN'), validate(destinationSchema.partial()), async (req, res, next) => {
  try {
    const destination = await prisma.destination.update({ where: { id: req.params.id }, data: req.body })
    res.json(destination)
  } catch (error) { next(error) }
})

catalogRouter.delete('/admin/destinations/:id', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    await prisma.destination.update({ where: { id: req.params.id }, data: { active: false } })
    res.status(204).end()
  } catch (error) { next(error) }
})
