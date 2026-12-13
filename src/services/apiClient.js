import axios from 'axios';
import { CURRENCY_RATES } from '../data/travelData';
import { mapWmoWeather } from '../utils/budgetCalculations';
import { getEnv } from '../utils/env';

const GEOCODING_BASE = getEnv('VITE_GEOCODING_API_BASE', 'https://geocoding-api.open-meteo.com/v1');
const WEATHER_BASE = getEnv('VITE_WEATHER_API_BASE', 'https://api.open-meteo.com/v1');
const CURRENCY_BASE = getEnv('VITE_CURRENCY_API_BASE', 'https://open.er-api.com/v6/latest');

export const apiClient = axios.create({
  timeout: 8000
});

/**
 * Executes an async request function with automatic retry & exponential backoff.
 */
export async function requestWithRetry(fn, maxRetries = 2, baseDelayMs = 450) {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, baseDelayMs * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

/**
 * Fetch live weather + 5-day forecast from Open-Meteo APIs with retry.
 */
export async function getCityWeatherForecast(cityName) {
  const cleanName = (cityName || '').split(',')[0].trim();
  if (!cleanName) {
    throw new Error('Please enter a valid destination city name.');
  }

  const geoRes = await requestWithRetry(() =>
    apiClient.get(`${GEOCODING_BASE}/search`, {
      params: { name: cleanName, count: 1, language: 'en', format: 'json' }
    })
  );

  const results = geoRes.data?.results;
  if (!results || results.length === 0) {
    throw new Error(`Location coordinates for "${cleanName}" were not found.`);
  }

  const { latitude, longitude, name, country } = results[0];

  const weatherRes = await requestWithRetry(() =>
    apiClient.get(`${WEATHER_BASE}/forecast`, {
      params: {
        latitude,
        longitude,
        current: 'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m',
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
        forecast_days: 5,
        timezone: 'auto'
      }
    })
  );

  const data = weatherRes.data;
  const daily = data.daily || {};
  const dailyForecast = (daily.time || []).map((dateStr, idx) => {
    const code = daily.weather_code?.[idx] ?? 0;
    const mapped = mapWmoWeather(code);
    return {
      day: idx + 1,
      date: dateStr,
      tempMax: Math.round(daily.temperature_2m_max?.[idx] ?? 26),
      tempMin: Math.round(daily.temperature_2m_min?.[idx] ?? 18),
      precipChance: daily.precipitation_probability_max?.[idx] ?? 0,
      icon: mapped.icon,
      cond: mapped.cond
    };
  });

  const currentMapped = mapWmoWeather(data.current?.weather_code ?? 0);

  return {
    city: name,
    country: country || '',
    currentTemp: Math.round(data.current?.temperature_2m ?? 25),
    humidity: data.current?.relative_humidity_2m ?? 50,
    windSpeed: data.current?.wind_speed_10m ?? 10,
    weatherCode: data.current?.weather_code ?? 0,
    conditionLabel: currentMapped.cond,
    conditionIcon: currentMapped.icon,
    dailyForecast,
    fetchedAt: new Date().toLocaleTimeString()
  };
}

/**
 * Fetch live USD exchange rates from Open Exchange Rate API with retry and baseline fallback.
 */
export async function getLiveExchangeRates() {
  const res = await requestWithRetry(() => apiClient.get(`${CURRENCY_BASE}/USD`));
  const apiRates = res.data?.rates;
  if (!apiRates) {
    throw new Error('Exchange rate API returned an empty payload.');
  }

  const updated = {};
  Object.keys(CURRENCY_RATES).forEach((code) => {
    updated[code] = {
      ...CURRENCY_RATES[code],
      rate: typeof apiRates[code] === 'number' ? Number(apiRates[code].toFixed(2)) : CURRENCY_RATES[code].rate
    };
  });

  return {
    rates: updated,
    syncedAt: new Date().toLocaleTimeString()
  };
}
