import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import type { AuthIdentity } from '../middleware/authenticate.js'

export function signAccessToken(identity: AuthIdentity): string {
  return jwt.sign(identity, env.JWT_ACCESS_SECRET, { expiresIn: env.ACCESS_TTL as jwt.SignOptions['expiresIn'] })
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex')
}

export function hashToken(token: string): string {
  return crypto.createHmac('sha256', env.REFRESH_TOKEN_PEPPER).update(token).digest('hex')
}
