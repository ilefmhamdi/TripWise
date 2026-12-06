import crypto from 'node:crypto'
import { Router } from 'express'
import argon2 from 'argon2'
import rateLimit from 'express-rate-limit'
import { z } from 'zod'
import { generateSecret, generateURI, verifySync } from 'otplib'
import { env } from '../../config/env.js'
import { prisma } from '../../lib/prisma.js'
import { mailer } from '../../lib/mailer.js'
import { hashToken, randomToken, signAccessToken } from '../../lib/tokens.js'
import { AppError } from '../../middleware/errors.js'
import { authenticate, requireRole } from '../../middleware/authenticate.js'
import { validate } from '../../middleware/validate.js'

export const authRouter = Router()

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false })
const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(10).regex(/[a-z]/).regex(/[A-Z]/).regex(/\d/),
})
const loginSchema = z.object({ email: z.email().transform((value) => value.toLowerCase()), password: z.string().min(1), mfaToken: z.string().optional(), mfaCode: z.string().optional() })

function publicUser(user: { id: string; fullName: string; displayName: string | null; username: string | null; pendingEmail: string | null; email: string; role: 'TRAVELER' | 'PARTNER' | 'SUPPORT' | 'ADMIN'; plan: 'EXPLORER' | 'PLUS' | 'VIP'; emailVerified: boolean; mfaEnabled: boolean; avatarUrl: string | null }) {
  return { id: user.id, fullName: user.fullName, displayName: user.displayName, username: user.username, pendingEmail: user.pendingEmail, email: user.email, role: user.role, subscription: user.plan, emailVerified: user.emailVerified, mfaEnabled: user.mfaEnabled, avatarUrl: user.avatarUrl }
}

function setRefreshCookie(res: Parameters<typeof authRouter.get>[1] extends never ? never : any, token: string) {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    domain: env.COOKIE_DOMAIN || undefined,
    maxAge: env.REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
  })
}

async function createRefreshToken(userId: string, req: { headers: Record<string, unknown>; ip?: string }, res: any) {
  const token = randomToken()
  const familyId = crypto.randomUUID()
  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      familyId,
      expiresAt: new Date(Date.now() + env.REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000),
      userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
      ip: req.ip,
    },
  })
  setRefreshCookie(res, token)
  return familyId
}

async function issueSession(user: any, req: any, res: any) {
  await createRefreshToken(user.id, req, res)
  return { accessToken: signAccessToken({ id: user.id, role: user.role, plan: user.plan }), user: publicUser(user) }
}

authRouter.post('/register', validate(registerSchema), async (req, res, next) => {
  try {
    const existing = await prisma.user.findUnique({ where: { email: req.body.email } })
    if (existing) throw new AppError(409, 'Cette adresse e-mail est déjà utilisée.')

    const passwordHash = await argon2.hash(req.body.password)
    const user = await prisma.user.create({
      data: {
        fullName: req.body.fullName,
        email: req.body.email,
        passwordHash,
        travelProfile: { create: { travelTypes: [], preferredDestinations: [], interests: [], specialConstraints: [] } },
      },
    })

    const verificationToken = randomToken()
    await prisma.verificationToken.create({
      data: { userId: user.id, type: 'EMAIL', tokenHash: hashToken(verificationToken), expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
    })
    await mailer.sendMail({ from: 'TripWise <no-reply@tripwise.local>', to: user.email, subject: 'Vérifiez votre adresse e-mail', text: `Code de vérification: ${verificationToken}` })

    res.status(201).json({ verificationRequired: true, email: user.email })
  } catch (error) { next(error) }
})

authRouter.post('/login', loginLimiter, validate(loginSchema), async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { email: req.body.email } })
    if (!user || !(await argon2.verify(user.passwordHash, req.body.password))) {
      throw new AppError(401, 'Identifiants invalides.')
    }

    if (user.deletedAt) throw new AppError(401, 'Identifiants invalides.')

    if (user.mfaEnabled) {
      if (!req.body.mfaToken || !req.body.mfaCode) {
        const mfaToken = randomToken()
        return res.json({ mfaRequired: true, mfaToken })
      }
      if (!user.mfaSecretEnc || !verifySync({ token: req.body.mfaCode, secret: user.mfaSecretEnc }).valid) {
        throw new AppError(401, 'Code MFA invalide.')
      }
    }

    res.json(await issueSession(user, req, res))
  } catch (error) { next(error) }
})

authRouter.post('/refresh', async (req, res, next) => {
  try {
    if (req.headers['x-requested-with'] !== 'XMLHttpRequest') throw new AppError(403, 'Requête CSRF invalide.')
    const presented = req.cookies?.refreshToken as string | undefined
    if (!presented) throw new AppError(401, 'Session expirée.')

    const record = await prisma.refreshToken.findFirst({ where: { tokenHash: hashToken(presented), revokedAt: null, expiresAt: { gt: new Date() } }, include: { user: true } })
    if (!record) {
      const old = await prisma.refreshToken.findFirst({ where: { tokenHash: hashToken(presented) } })
      if (old) await prisma.refreshToken.updateMany({ where: { familyId: old.familyId }, data: { revokedAt: new Date() } })
      throw new AppError(401, 'Jeton réutilisé ou expiré.')
    }

    await prisma.refreshToken.update({ where: { id: record.id }, data: { revokedAt: new Date() } })
    const replacement = await createRefreshToken(record.userId, req, res)
    void replacement
    res.json({ accessToken: signAccessToken({ id: record.user.id, role: record.user.role, plan: record.user.plan }), user: publicUser(record.user) })
  } catch (error) { next(error) }
})

authRouter.post('/logout', async (req, res, next) => {
  try {
    if (req.headers['x-requested-with'] !== 'XMLHttpRequest') throw new AppError(403, 'Requête CSRF invalide.')
    const presented = req.cookies?.refreshToken as string | undefined
    if (presented) await prisma.refreshToken.updateMany({ where: { tokenHash: hashToken(presented) }, data: { revokedAt: new Date() } })
    res.clearCookie('refreshToken', { httpOnly: true, sameSite: 'strict', domain: env.COOKIE_DOMAIN || undefined })
    res.status(204).end()
  } catch (error) { next(error) }
})

authRouter.post('/verify-email', async (req, res, next) => {
  try {
    const schema = z.object({ email: z.email(), code: z.string().min(20) })
    const body = schema.parse(req.body)
    const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } })
    if (!user) throw new AppError(404, 'Utilisateur introuvable.')
    const token = await prisma.verificationToken.findFirst({ where: { userId: user.id, type: 'EMAIL', tokenHash: hashToken(body.code), usedAt: null, expiresAt: { gt: new Date() } } })
    if (!token) throw new AppError(400, 'Code de vérification invalide ou expiré.')
    await prisma.$transaction([
      prisma.verificationToken.update({ where: { id: token.id }, data: { usedAt: new Date() } }),
      prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } }),
    ])
    res.json(await issueSession(user, req, res))
  } catch (error) { next(error) }
})

authRouter.post('/resend-verification', async (req, res, next) => {
  try {
    const { email } = z.object({ email: z.email() }).parse(req.body)
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } })
    if (user && !user.emailVerified) {
      const code = randomToken()
      await prisma.verificationToken.create({ data: { userId: user.id, type: 'EMAIL', tokenHash: hashToken(code), expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) } })
      await mailer.sendMail({ from: 'TripWise <no-reply@tripwise.local>', to: user.email, subject: 'Nouveau code de vérification', text: `Code: ${code}` })
    }
    res.status(204).end()
  } catch (error) { next(error) }
})

authRouter.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = z.object({ email: z.email() }).parse(req.body)
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } })
    if (user) {
      const token = randomToken()
      await prisma.verificationToken.create({ data: { userId: user.id, type: 'RESET', tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) } })
      await mailer.sendMail({ from: 'TripWise <no-reply@tripwise.local>', to: user.email, subject: 'Réinitialisation du mot de passe', text: `Lien/code de réinitialisation: ${token}` })
    }
    res.status(200).json({ message: 'Si ce compte existe, un e-mail a été envoyé.' })
  } catch (error) { next(error) }
})

authRouter.post('/reset-password', async (req, res, next) => {
  try {
    const body = z.object({ token: z.string().min(20), password: z.string().min(10).regex(/[a-z]/).regex(/[A-Z]/).regex(/\d/) }).parse(req.body)
    const record = await prisma.verificationToken.findFirst({ where: { type: 'RESET', tokenHash: hashToken(body.token), usedAt: null, expiresAt: { gt: new Date() } } })
    if (!record) throw new AppError(400, 'Lien de réinitialisation invalide ou expiré.')
    await prisma.$transaction([
      prisma.verificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      prisma.user.update({ where: { id: record.userId }, data: { passwordHash: await argon2.hash(body.password) } }),
      prisma.refreshToken.updateMany({ where: { userId: record.userId }, data: { revokedAt: new Date() } }),
    ])
    res.status(204).end()
  } catch (error) { next(error) }
})

authRouter.post('/mfa/setup', authenticate, async (req, res, next) => {
  try {
    const secret = generateSecret()
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.auth!.id } })
    await prisma.user.update({ where: { id: user.id }, data: { mfaSecretEnc: secret } })
    res.json({ secret, otpauthUrl: generateURI({ issuer: 'TripWise', label: user.email, secret }) })
  } catch (error) { next(error) }
})

authRouter.post('/mfa/verify', authenticate, async (req, res, next) => {
  try {
    const { secret, code } = z.object({ secret: z.string(), code: z.string().length(6) }).parse(req.body)
    if (!verifySync({ token: code, secret }).valid) throw new AppError(400, 'Code MFA invalide.')
    await prisma.user.update({ where: { id: req.auth!.id }, data: { mfaEnabled: true, mfaSecretEnc: secret } })
    res.status(204).end()
  } catch (error) { next(error) }
})

authRouter.post('/mfa/disable', authenticate, async (req, res, next) => {
  try {
    const { password } = z.object({ password: z.string().min(1) }).parse(req.body)
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.auth!.id } })
    if (!(await argon2.verify(user.passwordHash, password))) throw new AppError(401, 'Mot de passe invalide.')
    await prisma.user.update({ where: { id: user.id }, data: { mfaEnabled: false, mfaSecretEnc: null } })
    res.status(204).end()
  } catch (error) { next(error) }
})
