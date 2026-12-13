import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, NavLink } from 'react-router-dom';
import confetti from 'canvas-confetti';
import {
  authSlice,
  budgetSlice,
  currencySlice,
  fetchLiveRates,
  selectBudgetMetrics,
  toastSlice,
  uiSlice
} from '../store/slices';
import { useUIOverlay } from '../context/UIOverlayContext';
import { exportTripToCSV } from '../utils/budgetCalculations';
import { Dropdown } from './ui/ReusableUI';

export const APP_NAV_ITEMS = [
  { path: '/', id: 'planner', label: 'Planner', icon: 'fa-calculator', protected: false },
  { path: '/split-bill', id: 'split', label: 'Split Bill', icon: 'fa-hand-holding-dollar', protected: false },
  { path: '/destinations', id: 'destinations', label: 'Destinations', icon: 'fa-compass', protected: false },
  { path: '/trips', id: 'trips', label: 'Saved Trips', icon: 'fa-suitcase-rolling', protected: true },
  { path: '/itinerary', id: 'itinerary', label: 'Itinerary', icon: 'fa-calendar-days', protected: true },
  { path: '/checklist', id: 'checklist', label: 'Checklist', icon: 'fa-list-check', protected: true },
  { path: '/database', id: 'database', label: 'MongoDB', icon: 'fa-leaf', protected: false }
];

export function Header() {
  const dispatch = useDispatch();
  const { openAuthModal, theme, toggleTheme } = useUIOverlay();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currency = useSelector((state) => state.currency.selected);
  const liveRates = useSelector((state) => state.currency.rates);
  const rateStatus = useSelector((state) => state.currency.rateStatus);
  const user = useSelector((state) => state.auth.user);
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);
  const budget = useSelector((state) => state.budget);
  const metrics = useSelector(selectBudgetMetrics);
  const customExpenses = useSelector((state) => state.customExpenses.items);

  const handleReset = () => {
    dispatch(budgetSlice.actions.resetBudget());
    dispatch(toastSlice.actions.addToast({ type: 'info', text: 'Reset planner to Goa baseline preset.' }));
    try {
      confetti({
        particleCount: 40,
        spread: 50,
        origin: { y: 0.6 },
        colors: ['#00f0ff', '#ff2a85']
      });
    } catch {
      // Ignore confetti in headless test environments
    }
  };

  const handleSyncRates = () => {
    dispatch(fetchLiveRates())
      .unwrap()
      .then(() => {
        dispatch(toastSlice.actions.addToast({ type: 'success', text: 'Live FX exchange rates synced!' }));
      })
      .catch(() => {
        dispatch(toastSlice.actions.addToast({ type: 'info', text: 'Using cached offline FX rates.' }));
      });
  };

  const actionItems = [
    {
      label: 'Boarding Pass & Visa',
      icon: 'fa-solid fa-passport',
      onClick: () => dispatch(uiSlice.actions.openReceiptModal())
    },
    {
      label: 'Export CSV Report',
      icon: 'fa-solid fa-file-csv',
      onClick: () => {
        exportTripToCSV(budget, metrics, customExpenses, currency, liveRates);
        dispatch(toastSlice.actions.addToast({ type: 'success', text: 'Exported CSV summary spreadsheet.' }));
      }
    },
    {
      label: 'Print / Save PDF Slip',
      icon: 'fa-solid fa-file-pdf',
      onClick: () => window.print()
    },
    {
      label: 'Reset to Default Preset',
      icon: 'fa-solid fa-rotate-right',
      onClick: handleReset
    }
  ];

  return (
    <header className="app-header">
      <div className="header-container">
        <div className="header-brand-row">
          <Link to="/" className="brand" aria-label="GoPocket Home">
            <div className="brand-icon">
              <i className="fa-solid fa-plane-departure" aria-hidden="true"></i>
            </div>
            <div>
              <h1 className="brand-title">
                Go<span className="gradient-text">Pocket</span>
              </h1>
              <p className="brand-subtitle">Smart Family Travel Planner</p>
            </div>
          </Link>

          <button
            type="button"
            className="btn btn-secondary btn-sm mobile-nav-toggle"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            <i className={`fa-solid ${mobileMenuOpen ? 'fa-xmark' : 'fa-bars'}`}></i>
          </button>
        </div>

        <nav className={`nav-tabs ${mobileMenuOpen ? 'mobile-open' : ''}`} aria-label="Main Navigation">
          {APP_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) => `tab-btn ${isActive ? 'active' : ''}`}
            >
              <i className={`fa-solid ${item.icon}`} aria-hidden="true"></i>
              <span>{item.label}</span>
              {item.protected && !isAuthenticated && (
                <i className="fa-solid fa-lock" style={{ fontSize: '0.68rem', opacity: 0.7 }} aria-hidden="true"></i>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="header-actions">
          <div className="currency-select-wrap" title="Change display currency">
            <i className="fa-solid fa-coins" style={{ color: 'var(--yellow-warning)', fontSize: '0.85rem' }} aria-hidden="true"></i>
            <select
              aria-label="Select currency"
              value={currency}
              onChange={(e) => {
                dispatch(currencySlice.actions.setCurrency(e.target.value));
                dispatch(toastSlice.actions.addToast({ type: 'info', text: `Switched currency to ${e.target.value}` }));
              }}
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="AUD">AUD (A$)</option>
              <option value="AED">AED</option>
            </select>
            <button
              type="button"
              className="fx-sync-btn"
              onClick={handleSyncRates}
              title={rateStatus === 'succeeded' ? 'Live FX synced — click to refresh' : 'Sync live FX exchange rates'}
              aria-label="Sync live exchange rates"
            >
              <i className={`fa-solid fa-arrows-rotate ${rateStatus === 'loading' ? 'fa-spin' : ''}`}></i>
            </button>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => dispatch(uiSlice.actions.openReceiptModal())}
            title="View Boarding Pass, Tourist Visa & Receipt Slip"
          >
            <i className="fa-solid fa-receipt"></i> Pass &amp; Receipt
          </button>

          <Dropdown label="Export" icon="fa-solid fa-share-from-square" items={actionItems} />

          <button
            type="button"
            className="btn btn-secondary btn-sm theme-toggle-btn"
            onClick={() => {
              const nextTheme = theme === 'dark' ? 'light' : 'dark';
              toggleTheme();
              dispatch(
                toastSlice.actions.addToast({
                  type: 'info',
                  text: `Switched to ${nextTheme === 'light' ? 'Light' : 'Dark'} mode`
                })
              );
            }}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            <i className={`fa-solid ${theme === 'dark' ? 'fa-sun' : 'fa-moon'}`} style={{ color: theme === 'dark' ? 'var(--yellow-warning)' : 'var(--pink-primary)' }}></i>
            <span className="hide-sm">{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>

          {isAuthenticated ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                dispatch(authSlice.actions.logout());
                dispatch(toastSlice.actions.addToast({ type: 'info', text: 'Signed out cleanly.' }));
              }}
              title={`Signed in as ${user}. Click to Sign Out`}
            >
              <i className="fa-solid fa-user-check" style={{ color: 'var(--green-success)' }}></i>
              <span className="hide-sm">{user}</span>
              <i className="fa-solid fa-arrow-right-from-bracket"></i>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => openAuthModal('login')}
            >
              <i className="fa-solid fa-right-to-bracket"></i> Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
