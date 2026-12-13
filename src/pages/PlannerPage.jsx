import { useState, useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  budgetSlice,
  customExpenseSlice,
  savedTripsSlice,
  selectBudgetMetrics,
  toastSlice
} from '../store/slices';
import { useUIOverlay } from '../context/UIOverlayContext';
import { formatCurrency, toDisplayAmount, toUsdBaseline } from '../utils/budgetCalculations';
import { HeroBanner } from '../components/HeroBanner';
import { BudgetCharts } from '../components/BudgetCharts';
import { FormField } from '../components/ui/ReusableUI';

export default function PlannerPage() {
  const dispatch = useDispatch();
  const budget = useSelector((state) => state.budget);
  const currency = useSelector((state) => state.currency.selected);
  const liveRates = useSelector((state) => state.currency.rates);
  const customExpenses = useSelector((state) => state.customExpenses.items);
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);
  const metrics = useSelector(selectBudgetMetrics);
  const { compactMetrics, toggleCompactMetrics, openAuthModal, theme } = useUIOverlay();

  const [customName, setCustomName] = useState('');
  const [customCost, setCustomCost] = useState('');
  const [customError, setCustomError] = useState('');
  const [editingExpenseId, setEditingExpenseId] = useState(null);
  const [editExpenseName, setEditExpenseName] = useState('');
  const [editExpenseCost, setEditExpenseCost] = useState('');

  const currencySymbol = (liveRates[currency] || { symbol: '$' }).symbol;

  const updateInput = useCallback(
    (field, value) => {
      dispatch(budgetSlice.actions.updateField({ field, value }));
    },
    [dispatch]
  );

  // Currency-aware numeric input handler: converts user-typed display currency back to USD baseline
  const updateCurrencyField = useCallback(
    (field, displayVal) => {
      const parsed = Math.max(0, parseFloat(displayVal) || 0);
      const usdVal = toUsdBaseline(parsed, currency, liveRates);
      dispatch(budgetSlice.actions.updateField({ field, value: usdVal }));
    },
    [dispatch, currency, liveRates]
  );

  const handleAddCustomExpense = (e) => {
    e.preventDefault();
    const trimmed = customName.trim();
    const cost = parseFloat(customCost) || 0;
    if (!trimmed) {
      setCustomError('Enter an expense description.');
      return;
    }
    if (cost <= 0) {
      setCustomError('Amount must be greater than zero.');
      return;
    }
    setCustomError('');

    const normalizedCostUSD = toUsdBaseline(cost, currency, liveRates);
    dispatch(
      customExpenseSlice.actions.addCustomExpense({
        id: `ce-${Date.now()}`,
        name: trimmed,
        costUSD: Math.round(normalizedCostUSD * 100) / 100,
        icon: 'fa-tag'
      })
    );
    dispatch(toastSlice.actions.addToast({ type: 'success', text: `Added extra expense: ${trimmed}` }));
    setCustomName('');
    setCustomCost('');
  };

  const handleSaveExpenseEdit = (id) => {
    const trimmed = editExpenseName.trim();
    const cost = parseFloat(editExpenseCost) || 0;
    if (!trimmed || cost <= 0) return;
    dispatch(
      customExpenseSlice.actions.updateCustomExpense({
        id,
        name: trimmed,
        costUSD: toUsdBaseline(cost, currency, liveRates)
      })
    );
    dispatch(toastSlice.actions.addToast({ type: 'info', text: `Updated expense: ${trimmed}` }));
    setEditingExpenseId(null);
  };

  const handleSaveTripSnapshot = () => {
    if (!isAuthenticated) {
      dispatch(toastSlice.actions.addToast({ type: 'info', text: 'Sign in or continue as Guest to save trips.' }));
      openAuthModal('login', '/trips');
      return;
    }
    dispatch(
      savedTripsSlice.actions.saveTrip({
        budget,
        customExpenses,
        notes: `${budget.adults} Adults, ${budget.children} Kids • ${budget.days} Days`
      })
    );
    dispatch(toastSlice.actions.addToast({ type: 'success', text: `Saved "${budget.tripName}" to Saved Trips!` }));
  };

  const smartTips = useMemo(() => {
    const tips = [];
    if (budget.transportType === 'flight') {
      tips.push({
        title: 'Flight Savings Opportunity',
        icon: 'fa-solid fa-plane',
        text: 'Booking flights 3–5 weeks ahead or flying mid-week (Tue/Wed) can cut family airfare by 20–30%.',
        pink: false
      });
    } else if (budget.transportType === 'car') {
      tips.push({
        title: 'Roadtrip Fuel & Toll Tip',
        icon: 'fa-solid fa-gas-pump',
        text: 'Enable FASTag auto-topup and use highway fuel tracker apps to cut fuel stops by up to 10%.',
        pink: true
      });
    } else {
      tips.push({
        title: 'Group Transit Pass',
        icon: 'fa-solid fa-train',
        text: 'Check family rail/bus concession bundles and early-bird AC sleeper bookings for additional savings.',
        pink: false
      });
    }

    if (budget.hotelCategory === 'luxury' || budget.hotelCategory === 'resort') {
      tips.push({
        title: 'Accommodation Upgrade Deal',
        icon: 'fa-solid fa-hotel',
        text: 'For a family of 4+, booking a 2-bedroom serviced suite is often 40% cheaper than 2 separate luxury rooms.',
        pink: true
      });
    } else {
      tips.push({
        title: 'Complimentary Breakfast Perks',
        icon: 'fa-solid fa-utensils',
        text: `Filter stays with 'Breakfast Included' to save around ${formatCurrency(20, currency, liveRates)} per person each morning.`,
        pink: false
      });
    }

    if (metrics.balance < 0) {
      tips.push({
        title: 'Budget Optimization Alert',
        icon: 'fa-solid fa-triangle-exclamation',
        text: `You are ${formatCurrency(Math.abs(metrics.balance), currency, liveRates)} over budget. Switching transport to Express Train or trimming daily food allowance balances this trip.`,
        pink: true
      });
    } else {
      tips.push({
        title: 'Sightseeing Combo Heritage Passes',
        icon: 'fa-solid fa-ticket',
        text: 'Purchase regional city tourism passes or group family museum tickets to save up to 25% on entry fees.',
        pink: false
      });
    }
    return tips;
  }, [budget.transportType, budget.hotelCategory, metrics.balance, currency, liveRates]);

  return (
    <div className="page-fade-in">
      <HeroBanner />
      <div className="planner-grid">
        {/* Left Sidebar: Trip Controls */}
        <aside className="glass-card" aria-label="Trip Parameters">
          <div className="card-header">
            <h2 className="card-title">
              <i className="fa-solid fa-sliders" aria-hidden="true"></i> Trip Parameters
            </h2>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleSaveTripSnapshot}
              title="Save this trip plan"
            >
              <i className="fa-solid fa-bookmark"></i> Save Trip
            </button>
          </div>

          <form onSubmit={(e) => e.preventDefault()}>
            <FormField id="input-trip-name" label="Trip Title" icon="fa-solid fa-pen-nib">
              <input
                type="text"
                id="input-trip-name"
                className="input-control"
                value={budget.tripName}
                onChange={(e) => updateInput('tripName', e.target.value)}
                placeholder="e.g. Kashmir Family Holidays"
              />
            </FormField>

            <FormField id="input-destination" label="Destination City / Region" icon="fa-solid fa-location-dot">
              <input
                type="text"
                id="input-destination"
                className="input-control"
                value={budget.destination}
                onChange={(e) => updateInput('destination', e.target.value)}
                placeholder="e.g. Kashmir, Leh, Dubai, Switzerland"
              />
            </FormField>

            <hr className="glass-divider" />

            <FormField
              id="input-available-budget"
              label={`Total Available Budget (${currency})`}
              badge={formatCurrency(budget.availableBudget, currency, liveRates)}
              icon="fa-solid fa-wallet"
            >
              <input
                type="number"
                id="input-available-budget"
                className="input-control"
                value={toDisplayAmount(budget.availableBudget, currency, liveRates)}
                onChange={(e) => updateCurrencyField('availableBudget', e.target.value)}
                min="0"
                step="50"
              />
            </FormField>

            <FormField
              id="slider-adults"
              label="Adult Travelers (12+ yrs)"
              badge={`${budget.adults} Adult${budget.adults > 1 ? 's' : ''}`}
            >
              <input
                type="range"
                id="slider-adults"
                className="range-slider"
                min="1"
                max="10"
                value={budget.adults}
                onChange={(e) => updateInput('adults', parseInt(e.target.value, 10))}
              />
            </FormField>

            <FormField
              id="slider-children"
              label="Children / Toddlers (0-11 yrs)"
              badge={`${budget.children} Kid${budget.children !== 1 ? 's' : ''}`}
            >
              <input
                type="range"
                id="slider-children"
                className="range-slider"
                min="0"
                max="8"
                value={budget.children}
                onChange={(e) => updateInput('children', parseInt(e.target.value, 10))}
              />
            </FormField>

            <FormField
              id="slider-days"
              label="Trip Duration (Days)"
              badge={`${budget.days} Day${budget.days > 1 ? 's' : ''}`}
            >
              <input
                type="range"
                id="slider-days"
                className="range-slider"
                min="1"
                max="30"
                value={budget.days}
                onChange={(e) => updateInput('days', parseInt(e.target.value, 10))}
              />
            </FormField>

            <hr className="glass-divider" />

            <FormField id="select-transport" label="Transportation Mode">
              <select
                id="select-transport"
                className="select-control"
                value={budget.transportType}
                onChange={(e) => updateInput('transportType', e.target.value)}
              >
                <option value="car">
                  Rental / Private Car ({formatCurrency(60, currency, liveRates)} base +{' '}
                  {formatCurrency(40, currency, liveRates)}/day)
                </option>
                <option value="bus">
                  Intercity Bus ({formatCurrency(35, currency, liveRates)}/person)
                </option>
                <option value="train">
                  Express Train AC Class ({formatCurrency(50, currency, liveRates)}/person)
                </option>
                <option value="flight">
                  Roundtrip Flights ({formatCurrency(220, currency, liveRates)}/person)
                </option>
              </select>
            </FormField>

            <FormField id="select-hotel" label="Accommodation Level">
              <select
                id="select-hotel"
                className="select-control"
                value={budget.hotelCategory}
                onChange={(e) => updateInput('hotelCategory', e.target.value)}
              >
                <option value="budget">
                  Budget Hostels / Guesthouses ({formatCurrency(50, currency, liveRates)}/night)
                </option>
                <option value="midrange">
                  3-Star Family Hotel ({formatCurrency(120, currency, liveRates)}/night)
                </option>
                <option value="luxury">
                  4/5-Star Premium Hotel ({formatCurrency(250, currency, liveRates)}/night)
                </option>
                <option value="resort">
                  Luxury Beach Resort &amp; Villa ({formatCurrency(450, currency, liveRates)}/night)
                </option>
              </select>
            </FormField>

            <FormField
              id="slider-food"
              label="Daily Food Budget (Per Person)"
              badge={`${formatCurrency(budget.foodDailyPerPerson, currency, liveRates)} / day`}
            >
              <input
                type="range"
                id="slider-food"
                className="range-slider"
                min="5"
                max="150"
                step="5"
                value={budget.foodDailyPerPerson}
                onChange={(e) => updateInput('foodDailyPerPerson', parseFloat(e.target.value) || 0)}
              />
            </FormField>

            <div className="three-col-mini">
              <FormField id="input-sightseeing" label={`Sightseeing (${currencySymbol})`}>
                <input
                  type="number"
                  id="input-sightseeing"
                  className="input-control"
                  value={toDisplayAmount(budget.sightseeing, currency, liveRates)}
                  onChange={(e) => updateCurrencyField('sightseeing', e.target.value)}
                  min="0"
                />
              </FormField>
              <FormField id="input-shopping" label={`Shopping (${currencySymbol})`}>
                <input
                  type="number"
                  id="input-shopping"
                  className="input-control"
                  value={toDisplayAmount(budget.shopping, currency, liveRates)}
                  onChange={(e) => updateCurrencyField('shopping', e.target.value)}
                  min="0"
                />
              </FormField>
              <FormField id="input-emergency" label={`Emergency (${currencySymbol})`}>
                <input
                  type="number"
                  id="input-emergency"
                  className="input-control"
                  value={toDisplayAmount(budget.emergency, currency, liveRates)}
                  onChange={(e) => updateCurrencyField('emergency', e.target.value)}
                  min="0"
                />
              </FormField>
            </div>
          </form>

          {/* Custom Extra Expenses Builder (CRUD) */}
          <div className="custom-expenses-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
              <h4 style={{ fontSize: '0.9rem', color: 'var(--blue-cyan)' }}>
                <i className="fa-solid fa-layer-group"></i> Custom Extra Expenses
              </h4>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Total: {formatCurrency(metrics.customExpensesTotal, currency, liveRates)}
              </span>
            </div>

            {customExpenses.map((ce) => (
              <div key={ce.id} className="custom-expense-item">
                {editingExpenseId === ce.id ? (
                  <div style={{ display: 'flex', gap: '0.35rem', width: '100%', alignItems: 'center' }}>
                    <input
                      type="text"
                      className="input-control"
                      style={{ flex: 2, padding: '0.3rem 0.5rem', fontSize: '0.78rem' }}
                      value={editExpenseName}
                      onChange={(e) => setEditExpenseName(e.target.value)}
                    />
                    <input
                      type="number"
                      className="input-control"
                      style={{ flex: 1, padding: '0.3rem 0.5rem', fontSize: '0.78rem' }}
                      value={editExpenseCost}
                      onChange={(e) => setEditExpenseCost(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ padding: '0.3rem 0.5rem' }}
                      onClick={() => handleSaveExpenseEdit(ce.id)}
                      aria-label="Save expense"
                    >
                      <i className="fa-solid fa-check"></i>
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="name">
                      <i className={`fa-solid ${ce.icon || 'fa-tag'}`}></i> {ce.name}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <span className="cost">{formatCurrency(ce.costUSD, currency, liveRates)}</span>
                      <button
                        type="button"
                        className="btn-delete-item"
                        onClick={() => {
                          setEditingExpenseId(ce.id);
                          setEditExpenseName(ce.name);
                          setEditExpenseCost(String(toDisplayAmount(ce.costUSD, currency, liveRates)));
                        }}
                        title="Edit expense"
                        aria-label={`Edit ${ce.name}`}
                      >
                        <i className="fa-solid fa-pen"></i>
                      </button>
                      <button
                        type="button"
                        className="btn-delete-item"
                        onClick={() => {
                          dispatch(customExpenseSlice.actions.removeCustomExpense(ce.id));
                          dispatch(toastSlice.actions.addToast({ type: 'info', text: `Removed: ${ce.name}` }));
                        }}
                        title="Remove expense"
                        aria-label={`Remove ${ce.name}`}
                      >
                        <i className="fa-solid fa-xmark"></i>
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}

            <form onSubmit={handleAddCustomExpense} style={{ display: 'flex', gap: '0.4rem', marginTop: '0.75rem' }}>
              <input
                type="text"
                className="input-control"
                placeholder="Expense (e.g. Gondola)"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                style={{ flex: 2, padding: '0.45rem 0.65rem', fontSize: '0.8rem' }}
              />
              <input
                type="number"
                className="input-control"
                placeholder={`Cost (${currencySymbol})`}
                value={customCost}
                onChange={(e) => setCustomCost(e.target.value)}
                style={{ flex: 1.2, padding: '0.45rem 0.65rem', fontSize: '0.8rem' }}
                min="1"
              />
              <button type="submit" className="btn btn-primary btn-sm" aria-label="Add custom expense">
                <i className="fa-solid fa-plus"></i>
              </button>
            </form>
            {customError && <p className="field-error-msg">{customError}</p>}
          </div>
        </aside>

        {/* Right Analytics Dashboard */}
        <article className="dashboard-content">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <span className="preset-title" style={{ fontSize: '0.75rem' }}>
              <i className="fa-solid fa-chart-simple"></i> REAL-TIME FINANCIAL OVERVIEW ({currency})
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={toggleCompactMetrics}
              title="Toggle compact KPI view"
            >
              <i className={`fa-solid ${compactMetrics ? 'fa-expand' : 'fa-compress'}`}></i>{' '}
              {compactMetrics ? 'Expanded View' : 'Compact View'}
            </button>
          </div>

          <div className="metrics-row">
            <div className="metric-card pink-accent">
              <div className="metric-label">Estimated Total Trip Cost</div>
              <div className="metric-value" data-testid="kpi-total-cost">
                {formatCurrency(metrics.totalCost, currency, liveRates)}
              </div>
              {!compactMetrics && (
                <div className="metric-sub">
                  <i className="fa-solid fa-calculator"></i> {metrics.days} days &bull;{' '}
                  {formatCurrency(metrics.costPerDay, currency, liveRates)}/day
                </div>
              )}
            </div>

            <div className="metric-card blue-accent">
              <div className="metric-label">Cost Per Family Member</div>
              <div className="metric-value" data-testid="kpi-per-person">
                {formatCurrency(metrics.costPerPerson, currency, liveRates)}
              </div>
              {!compactMetrics && (
                <div className="metric-sub">
                  <i className="fa-solid fa-user-group"></i> Across {metrics.totalPeople} travelers
                </div>
              )}
            </div>

            <div className="metric-card warning-accent">
              <div className="metric-label">{metrics.balance >= 0 ? 'Remaining Cushion' : 'Budget Deficit'}</div>
              <div
                className="metric-value"
                data-testid="kpi-balance"
                style={{ color: metrics.balance >= 0 ? 'var(--green-success)' : 'var(--red-danger)' }}
              >
                {formatCurrency(Math.abs(metrics.balance), currency, liveRates)}
              </div>
              {!compactMetrics && (
                <div className="metric-sub">
                  <i
                    className={`fa-solid ${metrics.balance >= 0 ? 'fa-circle-check' : 'fa-triangle-exclamation'}`}
                    style={{ color: metrics.balance >= 0 ? 'var(--green-success)' : 'var(--red-danger)' }}
                  ></i>
                  {metrics.balance >= 0 ? 'Safe & Under Budget' : 'Over Budget Warning'}
                </div>
              )}
            </div>
          </div>

          {/* Budget Status Progress Banner */}
          <div className="budget-status-banner">
            <div className="status-info">
              <div className={`status-icon ${metrics.balance < 0 ? 'over-budget' : ''}`}>
                <i className={`fa-solid ${metrics.balance >= 0 ? 'fa-shield-halved' : 'fa-triangle-exclamation'}`}></i>
              </div>
              <div className="status-details">
                <h4>
                  {metrics.balance >= 0
                    ? 'Trip is Under Available Budget'
                    : `Over Budget by ${formatCurrency(Math.abs(metrics.balance), currency, liveRates)}`}
                </h4>
                <p>
                  {metrics.balance >= 0
                    ? `You have ${formatCurrency(metrics.balance, currency, liveRates)} cushion for extra experiences or souvenirs.`
                    : 'Consider adjusting hotel level, transport mode, or daily food allowance.'}
                </p>
              </div>
            </div>
            <div className="progress-container">
              <div className="form-label">
                <span>Budget Capacity Used</span>
                <span style={{ color: 'var(--blue-cyan)', fontWeight: 700 }}>{metrics.percentUsed}%</span>
              </div>
              <div className="progress-bar-bg">
                <div
                  className={`progress-bar-fill ${metrics.balance < 0 ? 'over' : ''}`}
                  style={{ width: `${Math.min(metrics.percentUsed, 100)}%` }}
                ></div>
              </div>
            </div>
          </div>

          {/* Charts */}
          <BudgetCharts
            metrics={metrics}
            currency={currency}
            liveRates={liveRates}
            transportType={budget.transportType}
            days={budget.days}
            theme={theme}
          />

          {/* Smart Recommendations */}
          <div className="glass-card">
            <div className="card-header">
              <h3 className="card-title">
                <i className="fa-solid fa-lightbulb" style={{ color: 'var(--yellow-warning)' }}></i> Smart Budget
                Recommendations
              </h3>
              <span className="preset-title">AUTO TAILORED</span>
            </div>
            <div className="smart-tips-container">
              {smartTips.map((tip, idx) => (
                <div key={idx} className={`tip-card ${tip.pink ? 'pink-border' : ''}`}>
                  <div className="tip-icon">
                    <i className={tip.icon} aria-hidden="true"></i>
                  </div>
                  <div className="tip-content">
                    <h5>{tip.title}</h5>
                    <p>{tip.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
