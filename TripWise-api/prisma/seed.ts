import 'dotenv/config'
import argon2 from 'argon2'
import { PrismaClient, Role } from '../src/generated/prisma/client.js'
import { PrismaPg } from '@prisma/adapter-pg'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter })

async function main() {
  const password = process.env.ADMIN_PASSWORD || 'ChangeMe123!'
  const passwordHash = await argon2.hash(password)

  for (const [email, role, fullName] of [
    ['traveler@tripwise.tn', Role.TRAVELER, 'Voyageur Démo'],
    ['support@tripwise.tn', Role.SUPPORT, 'Support TripWise'],
    ['admin@tripwise.tn', Role.ADMIN, 'Administrateur TripWise'],
  ] as const) {
    await prisma.user.upsert({
      where: { email },
      update: {},
      create: { email, fullName, role, passwordHash, emailVerified: true, mfaEnabled: role === Role.ADMIN || role === Role.SUPPORT, travelProfile: { create: { travelTypes: [], preferredDestinations: [], interests: [], specialConstraints: [] } } },
    })
  }

  for (const [code, name, priceMonthly] of [
    ['EXPLORER', 'Explorer', 0],
    ['PLUS', 'Plus', 29],
    ['VIP', 'VIP', 79],
  ] as const) {
    await prisma.subscriptionPlan.upsert({
      where: { code },
      update: { name, priceMonthly },
      create: { code, name, priceMonthly, currency: 'TND', active: true },
    })
  }

  const destinations = [
    ['Istanbul', 'Turquie', 1, 900, [3, 4, 5, 8, 9]],
    ['Lisbonne', 'Portugal', 1.25, 1100, [4, 5, 8, 9]],
    ['Marrakech', 'Maroc', 0.8, 1000, [2, 3, 9, 10]],
    ['Barcelone', 'Espagne', 1.35, 1000, [4, 5, 6, 8]],
    ['Budapest', 'Hongrie', 0.9, 950, [3, 4, 8, 9]],
  ] as const

  for (const [name, country, costFactor, baseFlightCost, bestMonths] of destinations) {
    const destination = await prisma.destination.upsert({
      where: { name },
      update: { country, costFactor, baseFlightCost, bestMonths: [...bestMonths] },
      create: { name, country, costFactor, baseFlightCost, bestMonths: [...bestMonths], isSynthetic: true },
    })
    await prisma.activity.createMany({
      data: [
        { destinationId: destination.id, name: `Visite culturelle de ${name}`, cost: 45, interestTag: 'CULTURE', indoor: true, durationMin: 120, priceVerified: false },
        { destinationId: destination.id, name: `Découverte gastronomique de ${name}`, cost: 55, interestTag: 'GASTRONOMY', indoor: false, durationMin: 90, priceVerified: false },
        { destinationId: destination.id, name: `Excursion nature autour de ${name}`, cost: 35, interestTag: 'NATURE', indoor: false, durationMin: 180, priceVerified: false },
      ],
    })
  }
}

main().finally(() => prisma.$disconnect())
