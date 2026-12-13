import {
  calculateTransportCost,
  computeBudgetMetrics,
  formatCurrency,
  mapWmoWeather,
  toDisplayAmount,
  toUsdBaseline
} from '../utils/budgetCalculations';
import { PRESETS } from '../data/travelData';

describe('Budget Calculation Unit Tests', () => {
  test('calculates transport costs accurately across all modes', () => {
    expect(calculateTransportCost('car', 4, 5)).toBe(60 + 40 * 5);
    expect(calculateTransportCost('bus', 4, 5)).toBe(35 * 4);
    expect(calculateTransportCost('train', 4, 5)).toBe(50 * 4);
    expect(calculateTransportCost('flight', 4, 5)).toBe(220 * 4);
  });

  test('computes full family budget metrics with weighted adult/child split', () => {
    const metrics = computeBudgetMetrics(PRESETS.beach, [{ id: 'ce-1', name: 'Permits', costUSD: 100 }]);
    // beach: 2 adults, 2 kids (4 total), 5 days, flight ($880), midrange ($600), food ($25*4*5=500), sight 350, shop 250, emerg 200 + custom 100 = 2880
    expect(metrics.totalPeople).toBe(4);
    expect(metrics.transportTotal).toBe(880);
    expect(metrics.accommodationTotal).toBe(600);
    expect(metrics.foodTotal).toBe(500);
    expect(metrics.totalCost).toBe(2880);
    expect(metrics.balance).toBe(2500 - 2880);
    expect(metrics.roomsRequired).toBe(2);
    expect(metrics.childShare).toBeCloseTo(metrics.adultShare * 0.6, 4);
  });

  test('converts currency amounts cleanly back and forth between USD and INR', () => {
    const inr = toDisplayAmount(100, 'INR');
    expect(inr).toBe(8650);
    const backToUsd = toUsdBaseline(inr, 'INR');
    expect(backToUsd).toBeCloseTo(100, 2);
    expect(formatCurrency(100, 'USD')).toBe('$100');
  });

  test('maps WMO weather codes to expected icons and labels', () => {
    expect(mapWmoWeather(0)).toEqual({ icon: 'fa-sun', cond: 'Clear Sky' });
    expect(mapWmoWeather(61)).toEqual({ icon: 'fa-cloud-rain', cond: 'Rain Showers' });
    expect(mapWmoWeather(73)).toEqual({ icon: 'fa-snowflake', cond: 'Snowfall' });
  });
});
