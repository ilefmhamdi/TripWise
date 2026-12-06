import nodemailer from 'nodemailer'
import { env } from '../config/env.js'

export const mailer = env.SMTP_HOST
  ? nodemailer.createTransport({ host: env.SMTP_HOST, auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } })
  : nodemailer.createTransport({ jsonTransport: true })

export async function sendEmail(to: string, subject: string, text: string) {
  await mailer.sendMail({ from: 'TripWise <no-reply@tripwise.local>', to, subject, text })
}
