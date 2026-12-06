// @ts-nocheck
import { Router } from 'express'
import crypto from 'node:crypto'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'
import { authenticate } from '../../middleware/authenticate.js'
import { validate } from '../../middleware/validate.js'
import { AppError } from '../../middleware/errors.js'

export const groupRouter = Router()
groupRouter.use(authenticate)

async function ownerTrip(tripId: string, userId: string) {
  const trip = await prisma.trip.findFirst({ where: { id: tripId, userId } })
  if (!trip) throw new AppError(404, 'Voyage introuvable.')
  return trip
}

groupRouter.post('/group/trips/:tripId/members', validate(z.object({ email: z.email(), displayName: z.string().trim().min(2), interests: z.array(z.string()).default([]) })), async (req, res, next) => {
  try {
    await ownerTrip(req.params.tripId, req.auth!.id)
    const token = crypto.randomBytes(24).toString('hex')
    const member = await prisma.tripMember.create({ data: { tripId: req.params.tripId, email: req.body.email.toLowerCase(), displayName: req.body.displayName, interests: req.body.interests, inviteTokenHash: crypto.createHash('sha256').update(token).digest('hex') } })
    res.status(201).json({ id: member.id, email: member.email, displayName: member.displayName, inviteToken: token })
  } catch (error) { next(error) }
})

groupRouter.get('/group/trips/:tripId/members', async (req, res, next) => {
  try {
    await ownerTrip(req.params.tripId, req.auth!.id)
    res.json(await prisma.tripMember.findMany({ where: { tripId: req.params.tripId } }))
  } catch (error) { next(error) }
})

groupRouter.post('/group/invitations/:token/accept', async (req, res, next) => {
  try {
    const hash = crypto.createHash('sha256').update(req.params.token).digest('hex')
    const member = await prisma.tripMember.findFirst({ where: { inviteTokenHash: hash } })
    if (!member) throw new AppError(404, 'Invitation introuvable.')
    await prisma.tripMember.update({ where: { id: member.id }, data: { status: 'ACCEPTED', userId: req.auth!.id } })
    res.json({ accepted: true, tripId: member.tripId })
  } catch (error) { next(error) }
})

groupRouter.patch('/group/members/:id', validate(z.object({ displayName: z.string().trim().min(2).optional(), interests: z.array(z.string()).optional() })), async (req, res, next) => {
  try {
    const member = await prisma.tripMember.findFirst({ where: { id: req.params.id, OR: [{ userId: req.auth!.id }, { trip: { userId: req.auth!.id } }] } })
    if (!member) throw new AppError(404, 'Participant introuvable.')
    res.json(await prisma.tripMember.update({ where: { id: member.id }, data: req.body }))
  } catch (error) { next(error) }
})

groupRouter.delete('/group/members/:id', async (req, res, next) => {
  try {
    const member = await prisma.tripMember.findFirst({ where: { id: req.params.id, OR: [{ userId: req.auth!.id }, { trip: { userId: req.auth!.id } }] } })
    if (!member) throw new AppError(404, 'Participant introuvable.')
    await prisma.tripMember.delete({ where: { id: member.id } })
    res.status(204).end()
  } catch (error) { next(error) }
})

groupRouter.get('/group/trips/:tripId/common-interests', async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.tripId, OR: [{ userId: req.auth!.id }, { members: { some: { userId: req.auth!.id } } }] } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    const members = await prisma.tripMember.findMany({ where: { tripId: trip.id } })
    const counts = new Map<string, number>()
    for (const member of members) for (const interest of member.interests) counts.set(interest, (counts.get(interest) ?? 0) + 1)
    res.json({ common: [...counts.entries()].filter(([, count]) => count === members.length).map(([interest]) => interest), interests: Object.fromEntries(counts) })
  } catch (error) { next(error) }
})

groupRouter.put('/group/items/:itemId/vote', validate(z.object({ value: z.union([z.literal(1), z.literal(-1)]) })), async (req, res, next) => {
  try {
    const item = await prisma.itineraryItem.findFirst({ where: { id: req.params.itemId, trip: { OR: [{ userId: req.auth!.id }, { members: { some: { userId: req.auth!.id } } }] } } })
    if (!item) throw new AppError(404, 'Activité introuvable.')
    const member = await prisma.tripMember.findFirst({ where: { tripId: item.tripId, userId: req.auth!.id } })
    if (!member) throw new AppError(404, 'Participant introuvable.')
    const vote = await prisma.activityVote.upsert({ where: { itineraryItemId_memberId: { itineraryItemId: item.id, memberId: member.id } }, update: { value: req.body.value }, create: { itineraryItemId: item.id, memberId: member.id, value: req.body.value } })
    res.json(vote)
  } catch (error) { next(error) }
})

groupRouter.get('/group/trips/:tripId/votes', async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.tripId, OR: [{ userId: req.auth!.id }, { members: { some: { userId: req.auth!.id } } }] } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    const items = await prisma.itineraryItem.findMany({ where: { tripId: trip.id }, include: { votes: true } })
    res.json(items.map((item) => ({ activityId: item.activityId, score: item.votes.reduce((sum, vote) => sum + vote.value, 0), votes: item.votes.length })))
  } catch (error) { next(error) }
})

const groupExpenseSchema = z.object({ payerMemberId: z.string().uuid(), amount: z.number().positive(), label: z.string().trim().min(1), splitRule: z.enum(['EQUAL', 'SHARES']), shares: z.array(z.object({ memberId: z.string().uuid(), amount: z.number().nonnegative() })).optional() })

groupRouter.post('/group/trips/:tripId/expenses', validate(groupExpenseSchema), async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.tripId, OR: [{ userId: req.auth!.id }, { members: { some: { userId: req.auth!.id } } }] } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    const members = await prisma.tripMember.findMany({ where: { tripId: trip.id } })
    if (!members.some((member) => member.id === req.body.payerMemberId)) throw new AppError(400, 'Payeur invalide.')
    const expense = await prisma.groupExpense.create({ data: { tripId: trip.id, payerMemberId: req.body.payerMemberId, amount: req.body.amount, label: req.body.label, splitRule: req.body.splitRule } })
    const shares = req.body.splitRule === 'EQUAL'
      ? members.map((member) => ({ memberId: member.id, shareAmount: req.body.amount / members.length }))
      : req.body.shares ?? []
    await prisma.groupExpenseShare.createMany({ data: shares.map((share) => ({ groupExpenseId: expense.id, memberId: share.memberId, shareAmount: share.shareAmount })) })
    res.status(201).json(expense)
  } catch (error) { next(error) }
})

groupRouter.get('/group/trips/:tripId/expenses', async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.tripId, OR: [{ userId: req.auth!.id }, { members: { some: { userId: req.auth!.id } } }] } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    res.json(await prisma.groupExpense.findMany({ where: { tripId: trip.id }, include: { payer: true, shares: true } }))
  } catch (error) { next(error) }
})

groupRouter.delete('/group/trips/:tripId/expenses', async (req, res, next) => {
  try {
    await ownerTrip(req.params.tripId, req.auth!.id)
    await prisma.groupExpense.deleteMany({ where: { tripId: req.params.tripId } })
    res.status(204).end()
  } catch (error) { next(error) }
})

groupRouter.get('/group/trips/:tripId/balances', async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.tripId, OR: [{ userId: req.auth!.id }, { members: { some: { userId: req.auth!.id } } }] }, include: { members: true, groupExpenses: { include: { shares: true } } } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    const balances = new Map(trip.members.map((member) => [member.id, 0]))
    for (const expense of trip.groupExpenses) {
      balances.set(expense.payerMemberId, (balances.get(expense.payerMemberId) ?? 0) + Number(expense.amount))
      for (const share of expense.shares) balances.set(share.memberId, (balances.get(share.memberId) ?? 0) - Number(share.shareAmount))
    }
    res.json([...balances.entries()].map(([memberId, balance]) => ({ memberId, balance })))
  } catch (error) { next(error) }
})
