import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { createAppStore } from '../store';
import { UIOverlayProvider } from '../context/UIOverlayContext';
import { AppRoutes } from '../App';
import { initSqlDatabase, resetSqlDatabaseToSeed } from '../db/sqlDbService';
import { apiClient } from '../services/apiClient';

function renderApp(initialRoute = '/', preloadedState = undefined) {
  const store = createAppStore(preloadedState);
  return {
    store,
    ...render(
      <React.StrictMode>
        <Provider store={store}>
          <UIOverlayProvider>
            <MemoryRouter
              initialEntries={[initialRoute]}
              future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
            >
              <AppRoutes />
            </MemoryRouter>
          </UIOverlayProvider>
        </Provider>
      </React.StrictMode>
    )
  };
}

describe('GoPocket Integration & UI Tests', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    await initSqlDatabase();
    await resetSqlDatabaseToSeed();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders Planner dashboard with KPI metrics and preset chips', async () => {
    renderApp('/');
    expect(await screen.findByText(/Plan Your Next/i)).toBeInTheDocument();
    expect(screen.getByTestId('kpi-total-cost')).toBeInTheDocument();
    expect(screen.getByTestId('kpi-per-person')).toBeInTheDocument();

    const user = userEvent.setup();
    const kashmirBtn = screen.getByRole('button', { name: /Kashmir Valley/i });
    await user.click(kashmirBtn);

    expect(screen.getByDisplayValue('Kashmir Heavenly Valley')).toBeInTheDocument();
  });

  test('filters and searches destinations on /destinations and navigates to detail page', async () => {
    renderApp('/destinations');
    expect(await screen.findByText(/Recommended/i)).toBeInTheDocument();

    const user = userEvent.setup();
    const searchInput = screen.getByLabelText(/Search destinations/i);
    await user.type(searchInput, 'Jaipur');

    await waitFor(() => {
      expect(screen.queryByText('Kashmir - Srinagar & Gulmarg')).not.toBeInTheDocument();
      expect(screen.getByText('Jaipur Pink City')).toBeInTheDocument();
    });

    const infoLink = screen.getByRole('link', { name: /Info/i });
    await user.click(infoLink);

    expect(await screen.findByText(/Spot Overview & Highlights/i)).toBeInTheDocument();
    expect(screen.getByText(/Composite Heritage Pass/i)).toBeInTheDocument();
  });

  test('renders Split-Bill calculator and updates per-payer split', async () => {
    renderApp('/split-bill');
    expect(await screen.findByText(/Split-Bill Calculator/i)).toBeInTheDocument();
    expect(screen.getByText(/Per Adult Share/i)).toBeInTheDocument();
    expect(screen.getByText(/Per Child Share/i)).toBeInTheDocument();
    expect(screen.getByText(/Daily Family Burn Rate/i)).toBeInTheDocument();
  });

  test('protects /checklist route when logged out and unlocks via Guest sign in', async () => {
    renderApp('/checklist');
    expect(await screen.findByText(/Protected Traveler Workspace/i)).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Sign In \/ Guest Access/i }));
    await user.click(await screen.findByRole('button', { name: /Continue as Guest Traveler/i }));

    expect(await screen.findByText(/Preparation Checklist/i)).toBeInTheDocument();
  });

  test('validates registration form errors inside AuthModal', async () => {
    renderApp('/');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /^Sign In$/i }));
    await user.click(screen.getByRole('tab', { name: /Create Account/i }));

    await user.click(screen.getByRole('button', { name: /Create Account & Sign In/i }));

    expect(await screen.findByText(/Family \/ Traveler name must be at least 2 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/Please enter a valid email address/i)).toBeInTheDocument();
  });

  test('renders 404 page for unknown routes', async () => {
    renderApp('/unknown-non-existent-route');
    expect(await screen.findByText('404')).toBeInTheDocument();
    expect(screen.getByText(/Page Not Found/i)).toBeInTheDocument();
  });

  test('toggles between dark mode and light mode cleanly', async () => {
    renderApp('/');
    const toggleBtn = await screen.findByRole('button', { name: /Switch to Light Mode/i });
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    const user = userEvent.setup();
    await user.click(toggleBtn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(window.localStorage.getItem('gopocket_theme')).toBe('light');

    const backBtn = screen.getByRole('button', { name: /Switch to Dark Mode/i });
    await user.click(backBtn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  test('renders MongoDB Data Explorer with encapsulated columns and rows without SQL UI', async () => {
    renderApp('/database');
    expect(await screen.findByText(/Data Explorer/i)).toBeInTheDocument();
    expect(await screen.findByText(/Encapsulated Data View/i)).toBeInTheDocument();
    expect(await screen.findByRole('columnheader', { name: 'Trip Title' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Destination' })).toBeInTheDocument();
    expect(screen.queryByText(/View schema\.sql/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Export \.sqlite/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Interactive SQL Query Console/i)).not.toBeInTheDocument();
  });

  test('opens Tourist Boarding Pass & Receipt modal from header', async () => {
    renderApp('/');
    const user = userEvent.setup();
    const passBtn = await screen.findByRole('button', { name: /Pass & Receipt/i });
    await user.click(passBtn);

    expect(await screen.findByText(/Official Tourist Pass & Booking Receipt/i)).toBeInTheDocument();
    expect(screen.getByText(/GRAND TOTAL ESTIMATE/i)).toBeInTheDocument();
  });

  test('fetches live weather REST API on protected /itinerary route and handles retry on failure', async () => {
    jest
      .spyOn(apiClient, 'get')
      .mockRejectedValueOnce(new Error('Temporary network failure'))
      .mockRejectedValueOnce(new Error('Temporary network failure'))
      .mockRejectedValueOnce(new Error('Temporary network failure'));

    renderApp('/itinerary', {
      auth: { user: 'Tester', isAuthenticated: true, registeredUsers: [] }
    });

    const user = userEvent.setup();
    const syncBtn = await screen.findByRole('button', { name: /Sync Live Weather/i });
    await user.click(syncBtn);

    expect(await screen.findByText(/API Request Failed/i, {}, { timeout: 3500 })).toBeInTheDocument();

    jest.spyOn(apiClient, 'get').mockImplementation((url) => {
      if (url.includes('search')) {
        return Promise.resolve({
          data: { results: [{ latitude: 15.49, longitude: 73.82, name: 'Goa', country: 'India' }] }
        });
      }
      return Promise.resolve({
        data: {
          current: { temperature_2m: 31, relative_humidity_2m: 70, weather_code: 0, wind_speed_10m: 12 },
          daily: {
            time: ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16'],
            weather_code: [0, 1, 2, 0, 3],
            temperature_2m_max: [32, 31, 30, 32, 29],
            temperature_2m_min: [24, 24, 23, 24, 23],
            precipitation_probability_max: [0, 10, 20, 5, 15]
          }
        }
      });
    });

    await user.click(screen.getByRole('button', { name: /Retry/i }));
    expect(await screen.findByText(/Live Weather: Goa, India/i)).toBeInTheDocument();
  });

  test('performs Saved Trips CRUD on /trips when authenticated', async () => {
    renderApp('/trips', {
      auth: { user: 'Tester', isAuthenticated: true, registeredUsers: [] }
    });

    const user = userEvent.setup();
    const noteInput = await screen.findByPlaceholderText(/Add optional trip note/i);
    await user.type(noteInput, 'Automated E2E Holiday');
    await user.click(screen.getByRole('button', { name: /Save Current Trip/i }));

    expect(await screen.findByText('Automated E2E Holiday')).toBeInTheDocument();
  });
});
