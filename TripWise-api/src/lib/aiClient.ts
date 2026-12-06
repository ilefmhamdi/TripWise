const aiUrl = process.env.AI_SERVICE_URL ?? 'http://localhost:8000'
const aiKey = process.env.AI_SERVICE_KEY ?? 'local-ai-service-key'

export async function recommendWithAi(payload: unknown): Promise<unknown | null> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5000)
  try {
    const response = await fetch(`${aiUrl}/recommend`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Service-Key': aiKey }, body: JSON.stringify(payload), signal: controller.signal })
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
  }
}
