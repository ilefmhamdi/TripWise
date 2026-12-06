// @ts-nocheck
import { Router } from 'express'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import multer from 'multer'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'
import { authenticate } from '../../middleware/authenticate.js'
import { validate } from '../../middleware/validate.js'
import { AppError } from '../../middleware/errors.js'

export const vaultRouter = Router()
vaultRouter.use(authenticate)

async function ownerTrip(tripId: string, userId: string) {
  const trip = await prisma.trip.findFirst({ where: { id: tripId, userId } })
  if (!trip) throw new AppError(404, 'Voyage introuvable.')
  return trip
}

vaultRouter.get('/vault/trips/:tripId/checklist', async (req, res, next) => {
  try {
    await ownerTrip(req.params.tripId, req.auth!.id)
    res.json(await prisma.checklistItem.findMany({ where: { tripId: req.params.tripId }, orderBy: { createdAt: 'asc' } }))
  } catch (error) { next(error) }
})

vaultRouter.post('/vault/trips/:tripId/checklist/generate', async (req, res, next) => {
  try {
    await ownerTrip(req.params.tripId, req.auth!.id)
    const labels = ['Passeport ou pièce d’identité', 'Assurance voyage', 'Adaptateur électrique', 'Billets et réservations', 'Médicaments', 'Carte bancaire']
    await prisma.checklistItem.createMany({ data: labels.map((label) => ({ tripId: req.params.tripId, label, isDefault: true })) })
    res.status(201).json(await prisma.checklistItem.findMany({ where: { tripId: req.params.tripId } }))
  } catch (error) { next(error) }
})

vaultRouter.post('/vault/trips/:tripId/checklist', validate(z.object({ label: z.string().trim().min(1).max(120), dueDate: z.string().datetime().optional() })), async (req, res, next) => {
  try {
    await ownerTrip(req.params.tripId, req.auth!.id)
    res.status(201).json(await prisma.checklistItem.create({ data: { tripId: req.params.tripId, label: req.body.label, dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null } }))
  } catch (error) { next(error) }
})

vaultRouter.patch('/vault/checklist/:id', validate(z.object({ done: z.boolean().optional(), label: z.string().trim().min(1).optional(), dueDate: z.string().datetime().nullable().optional() })), async (req, res, next) => {
  try {
    const item = await prisma.checklistItem.findFirst({ where: { id: req.params.id, trip: { userId: req.auth!.id } } })
    if (!item) throw new AppError(404, 'Élément introuvable.')
    res.json(await prisma.checklistItem.update({ where: { id: item.id }, data: { done: req.body.done, label: req.body.label, dueDate: req.body.dueDate ? new Date(req.body.dueDate) : req.body.dueDate === null ? null : undefined } }))
  } catch (error) { next(error) }
})

vaultRouter.delete('/vault/checklist/:id', async (req, res, next) => {
  try {
    const deleted = await prisma.checklistItem.deleteMany({ where: { id: req.params.id, trip: { userId: req.auth!.id } } })
    if (!deleted.count) throw new AppError(404, 'Élément introuvable.')
    res.status(204).end()
  } catch (error) { next(error) }
})

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } })

vaultRouter.post('/vault/trips/:tripId/documents', upload.single('file'), async (req, res, next) => {
  try {
    await ownerTrip(req.params.tripId, req.auth!.id)
    if (!req.file) throw new AppError(400, 'Fichier requis.')
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(req.file.mimetype)) throw new AppError(400, 'Type de fichier non autorisé.')
    const key = Buffer.from(process.env.VAULT_ENC_KEY ?? 'change-this-vault-key-32bytes!!').subarray(0, 32)
    const iv = crypto.randomBytes(12)
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
    const encrypted = Buffer.concat([cipher.update(req.file.buffer), cipher.final()])
    const authTag = cipher.getAuthTag()
    await fs.mkdir(path.resolve('uploads/vault'), { recursive: true })
    const storageKey = `${crypto.randomUUID()}.enc`
    await fs.writeFile(path.resolve('uploads/vault', storageKey), Buffer.concat([encrypted, authTag]))
    const document = await prisma.vaultDocument.create({ data: { userId: req.auth!.id, tripId: req.params.tripId, fileName: req.file.originalname, contentType: req.file.mimetype, sizeBytes: req.file.size, storageKey, iv: iv.toString('hex'), authTag: authTag.toString('hex') } })
    res.status(201).json({ id: document.id, fileName: document.fileName, contentType: document.contentType, sizeBytes: document.sizeBytes })
  } catch (error) { next(error) }
})

vaultRouter.get('/vault/trips/:tripId/documents', async (req, res, next) => {
  try {
    await ownerTrip(req.params.tripId, req.auth!.id)
    const documents = await prisma.vaultDocument.findMany({ where: { tripId: req.params.tripId, userId: req.auth!.id } })
    res.json(documents.map(({ id, fileName, contentType, sizeBytes, createdAt }) => ({ id, fileName, contentType, sizeBytes, createdAt })))
  } catch (error) { next(error) }
})

vaultRouter.get('/vault/documents/:id/download', async (req, res, next) => {
  try {
    const document = await prisma.vaultDocument.findFirst({ where: { id: req.params.id, userId: req.auth!.id } })
    if (!document) throw new AppError(404, 'Document introuvable.')
    const encryptedWithTag = await fs.readFile(path.resolve('uploads/vault', document.storageKey))
    const authTag = encryptedWithTag.subarray(encryptedWithTag.length - 16)
    const encrypted = encryptedWithTag.subarray(0, encryptedWithTag.length - 16)
    const key = Buffer.from(process.env.VAULT_ENC_KEY ?? 'change-this-vault-key-32bytes!!').subarray(0, 32)
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(document.iv, 'hex'))
    decipher.setAuthTag(authTag)
    const clear = Buffer.concat([decipher.update(encrypted), decipher.final()])
    res.setHeader('Content-Type', document.contentType)
    res.setHeader('Content-Disposition', `attachment; filename="${document.fileName}"`)
    res.send(clear)
  } catch (error) { next(error) }
})

vaultRouter.delete('/vault/documents/:id', async (req, res, next) => {
  try {
    const document = await prisma.vaultDocument.findFirst({ where: { id: req.params.id, userId: req.auth!.id } })
    if (!document) throw new AppError(404, 'Document introuvable.')
    await fs.unlink(path.resolve('uploads/vault', document.storageKey)).catch(() => undefined)
    await prisma.vaultDocument.delete({ where: { id: document.id } })
    res.status(204).end()
  } catch (error) { next(error) }
})
