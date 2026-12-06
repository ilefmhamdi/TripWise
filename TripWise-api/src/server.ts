import { createApp } from './app.js'
import { env } from './config/env.js'
import { prisma } from './lib/prisma.js'
import { startScheduledJobs } from './modules/notification/jobs.js'

const app = createApp()
const server = app.listen(env.PORT, () => {
  console.log(`TripWise API listening on http://localhost:${env.PORT}`)
})

startScheduledJobs()

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
