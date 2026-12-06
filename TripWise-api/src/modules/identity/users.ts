import { Router } from 'express'
import argon2 from 'argon2'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'
import { authenticate } from '../../middleware/authenticate.js'
import { AppError } from '../../middleware/errors.js'
import { validate } from '../../middleware/validate.js'

export const usersRouter = Router()
usersRouter.use(authenticate)

usersRouter.get('/me', async (req, res, next) => {
  try {
    const user = await prisma.user.findFirst({ where: { id: req.auth!.id, deletedAt: null } })
    if (!user) throw new AppError(404, 'Utilisateur introuvable.')
    res.json({ id: user.id, fullName: user.fullName, email: user.email, role: user.role, subscription: user.plan, avatarUrl: user.avatarUrl, phone: user.phone, dateOfBirth: user.dateOfBirth, country: user.country, city: user.city, preferredLanguage: user.preferredLanguage, timeZone: user.timeZone, emailVerified: user.emailVerified, mfaEnabled: user.mfaEnabled })
  } catch (error) { next(error) }
})

const profileSchema = z.object({
  travelBudget: z.number().nonnegative().optional(),
  travelTypes: z.array(z.string()).optional(),
  preferredDestinations: z.array(z.string()).optional(),
  interests: z.array(z.string()).optional(),
  accommodationStyle: z.string().optional(),
  transportPreference: z.string().optional(),
  travelersCount: z.number().int().positive().optional(),
  specialConstraints: z.array(z.string()).optional(),
  priority: z.enum(['SAVINGS', 'BALANCE', 'COMFORT']).optional(),
})

usersRouter.get('/profile/travel', async (req, res, next) => {
  try {
    const profile = await prisma.travelProfile.findUnique({ where: { userId: req.auth!.id } })
    if (!profile) throw new AppError(404, 'Profil introuvable.')
    res.json(profile)
  } catch (error) { next(error) }
})

usersRouter.put('/profile/travel', validate(profileSchema), async (req, res, next) => {
  try {
    const profile = await prisma.travelProfile.upsert({
      where: { userId: req.auth!.id },
      update: req.body,
      create: { userId: req.auth!.id, travelTypes: [], preferredDestinations: [], interests: [], specialConstraints: [], ...req.body },
    })
    res.json(profile)
  } catch (error) { next(error) }
})

usersRouter.post('/users/me/password', validate(z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(10).regex(/[a-z]/).regex(/[A-Z]/).regex(/\d/) })), async (req, res, next) => {
  try {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.auth!.id } })
    if (!(await argon2.verify(user.passwordHash, req.body.currentPassword))) throw new AppError(401, 'Mot de passe actuel invalide.')
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash: await argon2.hash(req.body.newPassword) } }),
      prisma.refreshToken.updateMany({ where: { userId: user.id }, data: { revokedAt: new Date() } }),
    ])
    res.status(204).end()
  } catch (error) { next(error) }
})

usersRouter.patch('/users/me', validate(z.object({ fullName: z.string().trim().min(2).optional(), phone: z.string().nullable().optional(), dateOfBirth: z.string().datetime().nullable().optional(), country: z.string().nullable().optional(), city: z.string().nullable().optional(), preferredLanguage: z.string().nullable().optional(), timeZone: z.string().nullable().optional() })), async (req, res, next) => {
  try {
    const data = { ...req.body, dateOfBirth: req.body.dateOfBirth ? new Date(req.body.dateOfBirth) : req.body.dateOfBirth }
    const user = await prisma.user.update({ where: { id: req.auth!.id }, data })
    res.json({ id: user.id, fullName: user.fullName, email: user.email, role: user.role, subscription: user.plan, phone: user.phone, dateOfBirth: user.dateOfBirth, country: user.country, city: user.city, preferredLanguage: user.preferredLanguage, timeZone: user.timeZone })
  } catch (error) { next(error) }
})

usersRouter.delete('/users/me', validate(z.object({ password: z.string().min(1) })), async (req, res, next) => {
  try {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.auth!.id } })
    if (!(await argon2.verify(user.passwordHash, req.body.password))) throw new AppError(401, 'Mot de passe invalide.')
    await prisma.$transaction([
      prisma.refreshToken.updateMany({ where: { userId: user.id }, data: { revokedAt: new Date() } }),
      prisma.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } }),
    ])
    res.status(204).end()
  } catch (error) { next(error) }
})
