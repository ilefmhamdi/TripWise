import { describe, expect, it } from 'vitest'
import { getWeatherForDestination } from '../src/lib/weatherClient.js'

describe('weather client', () => {
  it('returns local fallback when no API key is configured', async () => {
    const weather = await getWeatherForDestination('Marrakech', '')
    expect(weather.source).toBe('fallback')
    expect(weather.temperatureC).toBe(26)
    expect(weather.description).toContain('ensoleillé')
  })
})
