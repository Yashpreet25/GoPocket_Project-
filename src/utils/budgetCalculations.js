import { CURRENCY_RATES, HOTEL_RATES_PER_NIGHT, TRANSPORT_BASE_COSTS } from '../data/travelData';

/**
 * Format a USD baseline amount into the selected display currency.
 */
export function formatCurrency(usdAmount, currencyCode = 'INR', liveRates = null) {
  const ratesMap = liveRates || CURRENCY_RATES;
  const cfg = ratesMap[currencyCode] || CURRENCY_RATES[currencyCode] || CURRENCY_RATES.INR;
  const converted = (Number(usdAmount) || 0) * cfg.rate;
  return new Intl.NumberFormat(cfg.locale || (currencyCode === 'INR' ? 'en-IN' : 'en-US'), {
    style: 'currency',
    currency: currencyCode,
    maximumFractionDigits: 0
  }).format(converted);
}

/**
 * Convert a USD baseline amount to the display currency number (rounded).
 */
export function toDisplayAmount(usdAmount, currencyCode = 'INR', liveRates = null) {
  const ratesMap = liveRates || CURRENCY_RATES;
  const rate = (ratesMap[currencyCode] || CURRENCY_RATES[currencyCode] || CURRENCY_RATES.INR).rate;
  return Math.round((Number(usdAmount) || 0) * rate);
}

/**
 * Convert an amount typed in the display currency back to USD baseline.
 */
export function toUsdBaseline(displayAmount, currencyCode = 'INR', liveRates = null) {
  const ratesMap = liveRates || CURRENCY_RATES;
  const rate = (ratesMap[currencyCode] || CURRENCY_RATES[currencyCode] || CURRENCY_RATES.INR).rate || 1;
  return (Number(displayAmount) || 0) / rate;
}

/**
 * Calculate transportation cost in USD baseline.
 */
export function calculateTransportCost(type, totalPeople, days) {
  const people = Math.max(1, Number(totalPeople) || 1);
  const tripDays = Math.max(1, Number(days) || 1);
  switch (type) {
    case 'car':
      return TRANSPORT_BASE_COSTS.car.base + TRANSPORT_BASE_COSTS.car.perDayRate * tripDays;
    case 'bus':
      return TRANSPORT_BASE_COSTS.bus.perPersonRate * people;
    case 'train':
      return TRANSPORT_BASE_COSTS.train.perPersonRate * people;
    case 'flight':
      return TRANSPORT_BASE_COSTS.flight.perPersonRate * people;
    default:
      return 0;
  }
}

/**
 * Compute full budget metrics from budget slice + custom expenses.
 */
export function computeBudgetMetrics(budget, customExpenses = []) {
  const adultsCount = Math.max(1, Number(budget.adults) || 1);
  const kidsCount = Math.max(0, Number(budget.children) || 0);
  const totalPeople = adultsCount + kidsCount;
  const days = Math.max(1, Number(budget.days) || 1);
  const availableBudget = Math.max(0, Number(budget.availableBudget) || 0);

  const transportTotal = calculateTransportCost(budget.transportType, totalPeople, days);
  const accommodationTotal = (HOTEL_RATES_PER_NIGHT[budget.hotelCategory] || 120) * days;
  const foodTotal = (Number(budget.foodDailyPerPerson) || 0) * totalPeople * days;
  const sightseeingTotal = Number(budget.sightseeing) || 0;
  const shoppingTotal = Number(budget.shopping) || 0;
  const emergencyTotal = Number(budget.emergency) || 0;
  const customExpensesTotal = customExpenses.reduce((sum, item) => sum + (Number(item.costUSD) || 0), 0);

  const totalCost =
    transportTotal +
    accommodationTotal +
    foodTotal +
    sightseeingTotal +
    shoppingTotal +
    emergencyTotal +
    customExpensesTotal;

  const costPerPerson = totalPeople > 0 ? totalCost / totalPeople : totalCost;
  const balance = availableBudget - totalCost;
  const percentUsed = availableBudget > 0 ? Math.min(Math.round((totalCost / availableBudget) * 100), 200) : 100;

  const transportComparisons = {
    car: calculateTransportCost('car', totalPeople, days),
    bus: calculateTransportCost('bus', totalPeople, days),
    train: calculateTransportCost('train', totalPeople, days),
    flight: calculateTransportCost('flight', totalPeople, days)
  };

  const totalWeightedPersons = adultsCount + kidsCount * 0.6;
  const adultShare = totalWeightedPersons > 0 ? totalCost / totalWeightedPersons : totalCost;
  const childShare = adultShare * 0.6;
  const roomsRequired = Math.ceil(totalPeople / 2);
  const costPerRoom = roomsRequired > 0 ? totalCost / roomsRequired : totalCost;
  const costPerDay = days > 0 ? totalCost / days : totalCost;

  return {
    totalPeople,
    adultsCount,
    kidsCount,
    days,
    availableBudget,
    transportTotal,
    accommodationTotal,
    foodTotal,
    sightseeingTotal,
    shoppingTotal,
    emergencyTotal,
    customExpensesTotal,
    totalCost,
    costPerPerson,
    balance,
    percentUsed,
    transportComparisons,
    adultShare,
    childShare,
    roomsRequired,
    costPerRoom,
    costPerDay
  };
}

/**
 * Map WMO weather interpretation codes to FontAwesome icon & readable label.
 */
export function mapWmoWeather(code) {
  if (code === 0) return { icon: 'fa-sun', cond: 'Clear Sky' };
  if (code >= 1 && code <= 3) return { icon: 'fa-cloud-sun', cond: 'Partly Cloudy' };
  if (code === 45 || code === 48) return { icon: 'fa-smog', cond: 'Misty / Foggy' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { icon: 'fa-cloud-rain', cond: 'Rain Showers' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { icon: 'fa-snowflake', cond: 'Snowfall' };
  if (code >= 95) return { icon: 'fa-cloud-bolt', cond: 'Thunderstorm' };
  return { icon: 'fa-cloud-sun', cond: 'Pleasant' };
}

/**
 * Export trip financial breakdown as CSV download.
 */
export function exportTripToCSV(budget, metrics, customExpenses, currency, liveRates = null) {
  const ratesMap = liveRates || CURRENCY_RATES;
  const cfg = ratesMap[currency] || CURRENCY_RATES.INR;
  const rate = cfg.rate;

  const rows = [
    ['GoPocket Family Travel Budget Planner - Summary Report'],
    ['Generated on', new Date().toLocaleDateString()],
    ['Trip Title', `"${budget.tripName}"`],
    ['Destination', `"${budget.destination}"`],
    ['Total Duration', `${budget.days} Days`],
    ['Family Travelers', `${budget.adults} Adults, ${budget.children} Kids (Total ${metrics.totalPeople})`],
    ['Currency', `${currency} (${cfg.symbol})`],
    [''],
    ['Expense Category', `Cost in ${currency}`],
    ['Transportation Mode', (metrics.transportTotal * rate).toFixed(2)],
    ['Accommodation & Hotel', (metrics.accommodationTotal * rate).toFixed(2)],
    ['Food & Daily Meals', (metrics.foodTotal * rate).toFixed(2)],
    ['Sightseeing & Activities', (metrics.sightseeingTotal * rate).toFixed(2)],
    ['Shopping & Souvenirs', (metrics.shoppingTotal * rate).toFixed(2)],
    ['Emergency & Contingency', (metrics.emergencyTotal * rate).toFixed(2)]
  ];

  customExpenses.forEach((item) => {
    rows.push([`"Custom: ${item.name}"`, (item.costUSD * rate).toFixed(2)]);
  });

  rows.push(['']);
  rows.push(['TOTAL ESTIMATED COST', (metrics.totalCost * rate).toFixed(2)]);
  rows.push(['TOTAL BUDGET AVAILABLE', (metrics.availableBudget * rate).toFixed(2)]);
  rows.push(['REMAINING CUSHION / DEFICIT', (metrics.balance * rate).toFixed(2)]);
  rows.push(['COST PER PERSON', (metrics.costPerPerson * rate).toFixed(2)]);
  rows.push(['COST PER DAY', (metrics.costPerDay * rate).toFixed(2)]);

  const csvContent = rows.map((e) => e.join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${(budget.tripName || 'GoPocket_Trip').replace(/\s+/g, '_')}_Budget_Report.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
