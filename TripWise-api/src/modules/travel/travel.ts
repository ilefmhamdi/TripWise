// @ts-nocheck
import { Router } from 'express'
import PDFDocument from 'pdfkit'
import crypto from 'node:crypto'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'
import { authenticate, requireRole } from '../../middleware/authenticate.js'
import { requirePlan } from '../../middleware/requirePlan.js'
import { validate } from '../../middleware/validate.js'
import { AppError } from '../../middleware/errors.js'
import { env } from '../../config/env.js'
import { getWeatherForDestination } from '../../lib/weatherClient.js'

export const travelRouter = Router()
travelRouter.use(authenticate)

const recommendationSchema = z.object({
  budget: z.number().positive(),
  departureFactor: z.number().positive().default(1),
  month: z.number().int().min(1).max(12),
  days: z.number().int().min(1).max(30),
  travelers: z.number().int().min(1).max(20),
  interests: z.array(z.string()).default([]),
  destination: z.string().optional(),
  surpriseMe: z.boolean().default(false),
})

async function ensureDestinationCatalog() {
  const count = await prisma.destination.count()
  if (count > 0) return
  const destinations = [
    { name: 'Istanbul', country: 'Turquie', costFactor: 1, baseFlightCost: 900, bestMonths: [3, 4, 5, 8, 9], description: 'Culture, gastronomie et Bosphore.' },
    { name: 'Lisbonne', country: 'Portugal', costFactor: 1.25, baseFlightCost: 1100, bestMonths: [4, 5, 8, 9], description: 'Ville côtière, tramways et gastronomie.' },
    { name: 'Marrakech', country: 'Maroc', costFactor: 0.8, baseFlightCost: 1000, bestMonths: [2, 3, 9, 10], description: 'Médina, Atlas et patrimoine.' },
    { name: 'Barcelone', country: 'Espagne', costFactor: 1.35, baseFlightCost: 1000, bestMonths: [4, 5, 6, 8], description: 'Architecture, plage et gastronomie.' },
    { name: 'Budapest', country: 'Hongrie', costFactor: 0.9, baseFlightCost: 950, bestMonths: [3, 4, 8, 9], description: 'Thermes, Danube et vie nocturne.' },
  ]
  await prisma.destination.createMany({ data: destinations, skipDuplicates: true })
}

travelRouter.post('/travel/recommendations', validate(recommendationSchema), async (req, res, next) => {
  try {
    await ensureDestinationCatalog()
    const started = Date.now()
    const destinations = await prisma.destination.findMany({ where: { active: true }, take: req.body.surpriseMe ? 5 : 12 })
    const strategies = ['SMART_SAVER', 'BALANCED_TRIP', 'PREMIUM_ESCAPE'] as const
    const recommendations = destinations.slice(0, 3).map((destination, index) => {
      const strategy = strategies[index]
      const factor = strategy === 'SMART_SAVER' ? 0.82 : strategy === 'BALANCED_TRIP' ? 1 : 1.35
      const estimatedCost = Number(destination.baseFlightCost) * req.body.departureFactor * req.body.travelers
        + Number(destination.costFactor) * (strategy === 'SMART_SAVER' ? 180 : strategy === 'BALANCED_TRIP' ? 320 : 520) * req.body.days
      const withinBudget = estimatedCost <= req.body.budget
      const seasonScore = destination.bestMonths.includes(req.body.month) ? 100 : 55
      const interestsScore = req.body.interests.length ? 85 : 70
      const budgetScore = withinBudget ? 100 : Math.max(0, 100 - ((estimatedCost - req.body.budget) / req.body.budget) * 100)
      return {
        id: `${destination.id}-${strategy}`,
        destination: destination.name,
        strategy,
        title: ['Smart Saver', 'Balanced Trip', 'Premium Escape'][index],
        estimatedCost: Math.round(estimatedCost),
        costPerPerson: Math.round(estimatedCost / req.body.travelers),
        compatibilityScore: Math.round(0.4 * budgetScore + 0.35 * interestsScore + 0.25 * seasonScore),
        budgetScore: Math.round(budgetScore), interestsScore, seasonScore,
        explanation: [
          `Stratégie ${['Smart Saver', 'Balanced Trip', 'Premium Escape'][index]}`,
          withinBudget ? 'Le coût estimé respecte le budget.' : 'Le coût estimé dépasse le budget.',
          'Les tarifs sont synthétiques tant qu’ils ne sont pas vérifiés.',
        ],
        withinBudget,
      }
    })

    const search = await prisma.searchRequest.create({
      data: {
        userId: req.auth!.id,
        params: req.body,
        results: recommendations,
        aiVersion: 'local-engine-v1',
        durationMs: Date.now() - started,
        selectedStrategy: null,
      },
    })
    res.json({ searchRequestId: search.id, recommendations })
  } catch (error) { next(error) }
})

travelRouter.get('/travel/trips', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1))
    const size = Math.min(100, Math.max(1, Number(req.query.size ?? 20)))
    const [items, total] = await Promise.all([
      prisma.trip.findMany({ where: { userId: req.auth!.id }, include: { destination: true }, skip: (page - 1) * size, take: size, orderBy: { createdAt: 'desc' } }),
      prisma.trip.count({ where: { userId: req.auth!.id } }),
    ])
    res.json({ items, page, size, total })
  } catch (error) { next(error) }
})

travelRouter.post('/travel/trips', validate(z.object({ searchRequestId: z.string().uuid(), strategy: z.enum(['SMART_SAVER', 'BALANCED_TRIP', 'PREMIUM_ESCAPE', 'SURPRISE_ME']), title: z.string().trim().min(2).max(120) })), async (req, res, next) => {
  try {
    const search = await prisma.searchRequest.findFirst({ where: { id: req.body.searchRequestId, userId: req.auth!.id } })
    if (!search) throw new AppError(404, 'Recherche introuvable.')
    const params = search.params as { budget: number; month: number; days: number; travelers: number }
    const destinations = await prisma.destination.findMany({ where: { active: true }, take: 1, orderBy: { name: 'asc' } })
    if (!destinations[0]) throw new AppError(404, 'Destination introuvable.')

    const trip = await prisma.trip.create({
      data: {
        userId: req.auth!.id,
        destinationId: destinations[0].id,
        title: req.body.title,
        strategy: req.body.strategy,
        budget: params.budget,
        departureMonth: params.month,
        durationDays: params.days,
        travelers: params.travelers,
        searchSnapshot: search.results,
      },
    })
    await prisma.tripChange.create({ data: { tripId: trip.id, userId: req.auth!.id, type: 'MANUAL', label: 'Voyage créé', before: {}, after: { strategy: trip.strategy } } })
    res.status(201).json(trip)
  } catch (error) { next(error) }
})

travelRouter.get('/travel/trips/:id', async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.id, userId: req.auth!.id }, include: { destination: true, itineraryItems: { include: { activity: true, votes: true }, orderBy: [{ dayIndex: 'asc' }, { position: 'asc' }] } } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    res.json(trip)
  } catch (error) { next(error) }
})

travelRouter.patch('/travel/trips/:id', validate(z.object({ title: z.string().trim().min(2).max(120).optional(), status: z.enum(['SAVED', 'ARCHIVED']).optional() })), async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.id, userId: req.auth!.id } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    const updated = await prisma.trip.update({ where: { id: trip.id }, data: req.body })
    res.json(updated)
  } catch (error) { next(error) }
})

travelRouter.delete('/travel/trips/:id', async (req, res, next) => {
  try {
    const deleted = await prisma.trip.deleteMany({ where: { id: req.params.id, userId: req.auth!.id } })
    if (!deleted.count) throw new AppError(404, 'Voyage introuvable.')
    res.status(204).end()
  } catch (error) { next(error) }
})

travelRouter.post('/travel/trips/:id/rescue/proposals', validate(z.object({ mode: z.enum(['RAIN', 'BUDGET', 'TIME']), lostMinutes: z.number().int().nonnegative().default(0) })), async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.id, userId: req.auth!.id }, include: { destination: true, itineraryItems: { include: { activity: true } } } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    const weather = await getWeatherForDestination(trip.destination.name, env.WEATHER_API_KEY)
    const rainExpected = weather.condition === 'rain' || weather.rainProbability >= 50
    const proposals = trip.itineraryItems.slice(0, req.body.mode === 'TIME' ? 3 : 5).map((item, index) => ({
      id: `${trip.id}-${item.id}-${index}`,
      itineraryItemId: item.id,
      title: req.body.mode === 'RAIN' ? 'Remplacer par une activité intérieure' : req.body.mode === 'BUDGET' ? 'Remplacer par une option économique' : 'Réorganiser les créneaux',
      reason: req.body.mode === 'RAIN'
        ? `Météo live : ${weather.description}, probabilité de pluie ${weather.rainProbability} %.`
        : 'Proposition du service Travel Rescue.',
      estimatedSavings: req.body.mode === 'BUDGET' ? Math.min(100, Number(item.cost) / 2) : 0,
    }))
    res.json({ mode: req.body.mode, rainExpected, weather, proposals })
  } catch (error) { next(error) }
})

travelRouter.post('/travel/trips/:id/rescue/apply', async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.id, userId: req.auth!.id } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    await prisma.tripChange.create({ data: { tripId: trip.id, userId: req.auth!.id, type: 'RESCUE', label: 'Travel Rescue appliqué', before: trip.searchSnapshot ?? {}, after: req.body } })
    res.json({ applied: true })
  } catch (error) { next(error) }
})

travelRouter.get('/travel/trips/:id/history', async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.id, userId: req.auth!.id } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    res.json(await prisma.tripChange.findMany({ where: { tripId: trip.id }, orderBy: { createdAt: 'desc' } }))
  } catch (error) { next(error) }
})

travelRouter.post('/travel/trips/:id/share', async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.id, userId: req.auth!.id } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    const updated = await prisma.trip.update({ where: { id: trip.id }, data: { shareToken: crypto.randomUUID() } })
    res.json({ shareToken: updated.shareToken })
  } catch (error) { next(error) }
})

travelRouter.delete('/travel/trips/:id/share', async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.id, userId: req.auth!.id } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    await prisma.trip.update({ where: { id: trip.id }, data: { shareToken: null } })
    res.status(204).end()
  } catch (error) { next(error) }
})

travelRouter.get('/travel/shared/:token', async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { shareToken: req.params.token }, include: { destination: true } })
    if (!trip) throw new AppError(404, 'Partage introuvable.')
    res.json({ id: trip.id, title: trip.title, destination: trip.destination, strategy: trip.strategy, durationDays: trip.durationDays, travelers: trip.travelers })
  } catch (error) { next(error) }
})

travelRouter.get('/travel/trips/:id/export.pdf', requirePlan('PLUS'), async (req, res, next) => {
  try {
    const trip = await prisma.trip.findFirst({ where: { id: req.params.id, userId: req.auth!.id }, include: { destination: true } })
    if (!trip) throw new AppError(404, 'Voyage introuvable.')
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="trip-${trip.id}.pdf"`)
    const pdf = new PDFDocument()
    pdf.pipe(res)
    pdf.fontSize(20).text('TripWise - Itinéraire')
    pdf.moveDown().fontSize(14).text(trip.title)
    pdf.text(`Destination : ${trip.destination.name}`)
    pdf.text(`Durée : ${trip.durationDays} jours`)
    pdf.text(`Voyageurs : ${trip.travelers}`)
    pdf.text(`Budget : ${Number(trip.budget).toLocaleString('fr-FR')} TND`)
    pdf.end()
  } catch (error) { next(error) }
})

travelRouter.get('/travel/weather/:destination', async (req, res, next) => {
  try {
    const destination = Array.isArray(req.params.destination) ? req.params.destination[0] : req.params.destination
    const weather = await getWeatherForDestination(destination, env.WEATHER_API_KEY)
    res.json({ destination, ...weather })
  } catch (error) { next(error) }
})
