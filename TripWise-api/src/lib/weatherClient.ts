export interface WeatherSnapshot {
  temperatureC: number
  feelsLikeC: number
  humidity: number
  description: string
  condition: string
  rainProbability: number
  windSpeedKmh: number
  icon: string | null
  source: 'openweather' | 'fallback'
}

const FALLBACK_WEATHER: Record<string, Partial<WeatherSnapshot>> = {
  Istanbul: { temperatureC: 18, description: 'partiellement nuageux' },
  Lisbonne: { temperatureC: 21, description: 'ensoleillé' },
  Marrakech: { temperatureC: 26, description: 'ensoleillé' },
  Barcelone: { temperatureC: 23, description: 'ensoleillé' },
  Budapest: { temperatureC: 17, description: 'nuageux' },
}

export async function getWeatherForDestination(destination: string, apiKey: string): Promise<WeatherSnapshot> {
  if (!apiKey) {
    const fallback = FALLBACK_WEATHER[destination] ?? {}
    return {
      temperatureC: fallback.temperatureC ?? 20,
      feelsLikeC: fallback.temperatureC ?? 20,
      humidity: 55,
      description: fallback.description ?? 'données météo indisponibles',
      condition: 'unknown',
      rainProbability: 0,
      windSpeedKmh: 10,
      icon: null,
      source: 'fallback',
    }
  }

  try {
    const encoded = encodeURIComponent(destination)
    const response = await fetch(
      `https://api.openweathermap.org/data/2.5/forecast?q=${encoded}&appid=${encodeURIComponent(apiKey)}&units=metric&lang=fr`,
      { signal: AbortSignal.timeout(5000) },
    )

    if (!response.ok) throw new Error(`OpenWeather returned ${response.status}`)

    const data = await response.json() as {
      list?: Array<{
        main?: { temp?: number; feels_like?: number; humidity?: number }
        weather?: Array<{ main?: string; description?: string; icon?: string }>
        pop?: number
        wind?: { speed?: number }
      }>
    }

    const forecast = data.list?.[0]
    const weather = forecast?.weather?.[0]
    if (!forecast) throw new Error('OpenWeather returned no forecast')

    return {
      temperatureC: Math.round(forecast.main?.temp ?? 20),
      feelsLikeC: Math.round(forecast.main?.feels_like ?? forecast.main?.temp ?? 20),
      humidity: forecast.main?.humidity ?? 55,
      description: weather?.description ?? 'conditions indéterminées',
      condition: weather?.main?.toLowerCase() ?? 'unknown',
      rainProbability: Math.round((forecast.pop ?? 0) * 100),
      windSpeedKmh: Math.round((forecast.wind?.speed ?? 0) * 3.6),
      icon: weather?.icon ? `https://openweathermap.org/img/wn/${weather.icon}@2x.png` : null,
      source: 'openweather',
    }
  } catch {
    const fallback = FALLBACK_WEATHER[destination] ?? {}
    return {
      temperatureC: fallback.temperatureC ?? 20,
      feelsLikeC: fallback.temperatureC ?? 20,
      humidity: 55,
      description: fallback.description ?? 'données météo indisponibles',
      condition: 'unknown',
      rainProbability: 0,
      windSpeedKmh: 10,
      icon: null,
      source: 'fallback',
    }
  }
}
