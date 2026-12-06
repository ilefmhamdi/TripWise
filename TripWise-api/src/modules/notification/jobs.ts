// @ts-nocheck
import cron from 'node-cron'
import { prisma } from '../../lib/prisma.js'

export function startScheduledJobs() {
  cron.schedule('0 8 * * *', async () => {
    const soon = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    const trips = await prisma.trip.findMany({ where: { status: 'SAVED', departureMonth: { gte: 1 } }, include: { user: true } })
    for (const trip of trips) {
      await prisma.notification.create({ data: { userId: trip.userId, tripId: trip.id, type: 'REMINDER', title: 'Préparez votre prochain voyage', message: `Votre voyage « ${trip.title} » approche.`, scheduledFor: soon } })
    }
  })

  cron.schedule('0 9 * * *', async () => {
    const expiring = await prisma.milesTransaction.findMany({ where: { expiresAt: { gt: new Date(), lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }, points: { gt: 0 } } })
    for (const transaction of expiring) {
      await prisma.notification.create({ data: { userId: transaction.userId, type: 'SYSTEM', title: 'TripMiles bientôt expirés', message: `${transaction.points} points expirent prochainement.`, scheduledFor: transaction.expiresAt } })
    }
  })
}
