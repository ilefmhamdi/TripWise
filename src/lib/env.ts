import { z } from 'zod'

const schema = z.object({
  VITE_API_BASE_URL: z.string().default('/api'),
  VITE_USE_MOCK: z.enum(['true', 'false']).default('false'),
})

const parsed = schema.parse(import.meta.env)

export const env = {
  apiBaseUrl: parsed.VITE_API_BASE_URL,
  useMock: parsed.VITE_USE_MOCK === 'true',
}