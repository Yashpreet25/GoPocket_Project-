import { renderHook, act } from '@testing-library/react';
import { useDebounce, useLocalStorage } from '../hooks/useTravelHooks';
import {
  apiClient,
  getCityWeatherForecast,
  getLiveExchangeRates,
  requestWithRetry
} from '../services/apiClient';
import { createAppStore } from '../store';
import { fetchLiveRates, fetchLiveWeather } from '../store/slices';

describe('Custom Hooks Tests', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    window.localStorage.clear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('useDebounce delays updating value until after timeout', () => {
    const { result, rerender } = renderHook(({ val, delay }) => useDebounce(val, delay), {
      initialProps: { val: 'Goa', delay: 300 }
    });

    expect(result.current).toBe('Goa');

    rerender({ val: 'Kashmir', delay: 300 });
    expect(result.current).toBe('Goa');

    act(() => {
      jest.advanceTimersByTime(299);
    });
    expect(result.current).toBe('Goa');

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(result.current).toBe('Kashmir');
  });

  test('useLocalStorage reads, updates, and survives malformed JSON', () => {
    window.localStorage.setItem('broken_key', '{not-valid-json');
    const { result: safeRes } = renderHook(() => useLocalStorage('broken_key', ['fallback']));
    expect(safeRes.current[0]).toEqual(['fallback']);

    const { result } = renderHook(() => useLocalStorage('test_trips', ['Goa']));
    expect(result.current[0]).toEqual(['Goa']);

    act(() => {
      result.current[1]((prev) => [...prev, 'Manali']);
    });

    expect(result.current[0]).toEqual(['Goa', 'Manali']);
    expect(JSON.parse(window.localStorage.getItem('test_trips'))).toEqual(['Goa', 'Manali']);
  });
});

describe('REST API & Axios Retry Service Tests', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('requestWithRetry retries transient failures and succeeds on final attempt', async () => {
    const fn = jest
      .fn()
      .mockRejectedValueOnce(new Error('Network glitch 1'))
      .mockRejectedValueOnce(new Error('Network glitch 2'))
      .mockResolvedValueOnce('OK');

    const res = await requestWithRetry(fn, 2, 10);
    expect(res).toBe('OK');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  test('requestWithRetry throws after exhausting maxRetries', async () => {
    const fn = jest.fn().mockRejectedValue(new Error('Permanent outage'));
    await expect(requestWithRetry(fn, 1, 10)).rejects.toThrow('Permanent outage');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  test('getCityWeatherForecast geocodes and maps 5-day Open-Meteo response', async () => {
    const getSpy = jest.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url.includes('search')) {
        return Promise.resolve({
          data: {
            results: [{ latitude: 34.08, longitude: 74.79, name: 'Srinagar', country: 'India' }]
          }
        });
      }
      return Promise.resolve({
        data: {
          current: {
            temperature_2m: 14.4,
            relative_humidity_2m: 62,
            weather_code: 2,
            wind_speed_10m: 9.5
          },
          daily: {
            time: ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16'],
            weather_code: [0, 2, 61, 73, 0],
            temperature_2m_max: [16, 15, 11, 6, 17],
            temperature_2m_min: [4, 3, 2, -1, 5],
            precipitation_probability_max: [5, 15, 80, 90, 10]
          }
        }
      });
    });

    const forecast = await getCityWeatherForecast('Srinagar, Kashmir');
    expect(getSpy).toHaveBeenCalledTimes(2);
    expect(forecast.city).toBe('Srinagar');
    expect(forecast.country).toBe('India');
    expect(forecast.currentTemp).toBe(14);
    expect(forecast.conditionLabel).toBe('Partly Cloudy');
    expect(forecast.dailyForecast).toHaveLength(5);
    expect(forecast.dailyForecast[2].cond).toBe('Rain Showers');
    expect(forecast.dailyForecast[3].icon).toBe('fa-snowflake');
  });

  test('getCityWeatherForecast throws clear error when city is missing or not found', async () => {
    await expect(getCityWeatherForecast('   ')).rejects.toThrow('Please enter a valid destination city name.');

    jest.spyOn(apiClient, 'get').mockResolvedValueOnce({ data: { results: [] } });
    await expect(getCityWeatherForecast('Atlantis')).rejects.toThrow('Location coordinates for "Atlantis" were not found.');
  });

  test('getLiveExchangeRates fetches and normalizes currency rates', async () => {
    jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        rates: { INR: 87.25, USD: 1, EUR: 0.91, GBP: 0.79, AUD: 1.52, AED: 3.67 }
      }
    });

    const res = await getLiveExchangeRates();
    expect(res.rates.INR.rate).toBe(87.25);
    expect(res.rates.EUR.rate).toBe(0.91);
    expect(res.syncedAt).toBeTruthy();
  });

  test('Redux async thunks update weatherSlice and currencySlice status lifecycles', async () => {
    const store = createAppStore();
    jest.spyOn(apiClient, 'get').mockRejectedValue(new Error('Offline API'));

    await store.dispatch(fetchLiveWeather('Goa'));
    expect(store.getState().weather.status).toBe('failed');
    expect(store.getState().weather.error).toContain('Offline API');

    await store.dispatch(fetchLiveRates());
    expect(store.getState().currency.rateStatus).toBe('failed');
    expect(store.getState().currency.rateError).toBeTruthy();
  });
});
