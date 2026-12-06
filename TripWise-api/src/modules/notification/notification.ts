import { Router } from 'express'
import { prisma } from '../../lib/prisma.js'
import { authenticate } from '../../middleware/authenticate.js'
import { AppError } from '../../middleware/errors.js'

export const notificationRouter = Router()
notificationRouter.use(authenticate)

notificationRouter.get('/notifications', async (req, res, next) => {
  try {
    res.json(await prisma.notification.findMany({ where: { userId: req.auth!.id }, orderBy: { createdAt: 'desc' } }))
  } catch (error) { next(error) }
})

notificationRouter.patch('/notifications/:id/read', async (req, res, next) => {
  try {
    const notification = await prisma.notification.findFirst({ where: { id: req.params.id, userId: req.auth!.id } })
    if (!notification) throw new AppError(404, 'Notification introuvable.')
    res.json(await prisma.notification.update({ where: { id: notification.id }, data: { readAt: new Date() } }))
  } catch (error) { next(error) }
})
