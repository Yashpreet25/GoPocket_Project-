import { configureStore } from '@reduxjs/toolkit';
import {
  authSlice,
  uiSlice,
  toastSlice,
  currencySlice,
  budgetSlice,
  customExpenseSlice,
  destinationsSlice,
  checklistSlice,
  itinerarySlice,
  weatherSlice,
  savedTripsSlice,
  dbSlice
} from './slices';
import {
  getDbInstance,
  syncActiveBudgetToSql,
  syncActiveExpensesToSql,
  syncChecklistToSql,
  syncCurrencySettingToSql,
  syncDestinationsToSql,
  syncItineraryToSql,
  syncSavedTripsToSql,
  syncUserRegisterToSql
} from '../db/sqlDbService';
import { schedulePostgresSync } from '../db/postgresClient';

/**
 * Redux middleware that mirrors mutations synchronously into local SQLite DBMS
 * AND debounces sync to PostgreSQL (/api/sync) when a Postgres connector is attached.
 */
const sqlitePersistenceMiddleware = (storeApi) => (next) => (action) => {
  const result = next(action);
  const type = action?.type || '';
  if (type === 'db/hydrateFromDatabase' || type.startsWith('db/')) {
    return result;
  }

  const state = storeApi.getState();
  const pgConnected = state.db?.backendConnected || state.db?.postgresConnected;
  const hasLocalSqlite = Boolean(getDbInstance());

  try {
    if (type.startsWith('budget/')) {
      if (hasLocalSqlite) syncActiveBudgetToSql(state.budget);
      if (pgConnected) schedulePostgresSync({ activeBudget: state.budget });
      if (hasLocalSqlite || pgConnected) storeApi.dispatch(dbSlice.actions.markDbWrite());
    } else if (type.startsWith('customExpenses/')) {
      if (hasLocalSqlite) syncActiveExpensesToSql(state.customExpenses.items);
      if (pgConnected) schedulePostgresSync({ activeExpenses: state.customExpenses.items });
      if (hasLocalSqlite || pgConnected) storeApi.dispatch(dbSlice.actions.markDbWrite());
    } else if (
      type.startsWith('destinations/addDestination') ||
      type.startsWith('destinations/updateDestination') ||
      type.startsWith('destinations/deleteDestination')
    ) {
      if (hasLocalSqlite) syncDestinationsToSql(state.destinations.list);
      if (pgConnected) schedulePostgresSync({ destinations: state.destinations.list });
      if (hasLocalSqlite || pgConnected) storeApi.dispatch(dbSlice.actions.markDbWrite());
    } else if (type.startsWith('checklist/')) {
      if (hasLocalSqlite) syncChecklistToSql(state.checklist.items);
      if (pgConnected) schedulePostgresSync({ checklist: state.checklist.items });
      if (hasLocalSqlite || pgConnected) storeApi.dispatch(dbSlice.actions.markDbWrite());
    } else if (type.startsWith('itinerary/')) {
      if (hasLocalSqlite) syncItineraryToSql(state.itinerary.daysPlan);
      if (pgConnected) schedulePostgresSync({ itinerary: state.itinerary.daysPlan });
      if (hasLocalSqlite || pgConnected) storeApi.dispatch(dbSlice.actions.markDbWrite());
    } else if (type.startsWith('savedTrips/')) {
      if (hasLocalSqlite) syncSavedTripsToSql(state.savedTrips.trips);
      if (pgConnected) schedulePostgresSync({ savedTrips: state.savedTrips.trips });
      if (hasLocalSqlite || pgConnected) storeApi.dispatch(dbSlice.actions.markDbWrite());
    } else if (type === 'auth/registerUser') {
      if (hasLocalSqlite) syncUserRegisterToSql(action.payload);
      if (pgConnected) schedulePostgresSync({ registerUser: action.payload });
      if (hasLocalSqlite || pgConnected) storeApi.dispatch(dbSlice.actions.markDbWrite());
    } else if (type === 'currency/setCurrency') {
      if (hasLocalSqlite) syncCurrencySettingToSql(state.currency.selected);
      if (pgConnected) schedulePostgresSync({ selectedCurrency: state.currency.selected });
      if (hasLocalSqlite || pgConnected) storeApi.dispatch(dbSlice.actions.markDbWrite());
    }
  } catch {
    // Keep UI responsive even if DB write hits a constraint
  }

  return result;
};

export function createAppStore(preloadedState) {
  return configureStore({
    reducer: {
      auth: authSlice.reducer,
      ui: uiSlice.reducer,
      toast: toastSlice.reducer,
      currency: currencySlice.reducer,
      budget: budgetSlice.reducer,
      customExpenses: customExpenseSlice.reducer,
      destinations: destinationsSlice.reducer,
      checklist: checklistSlice.reducer,
      itinerary: itinerarySlice.reducer,
      weather: weatherSlice.reducer,
      savedTrips: savedTripsSlice.reducer,
      db: dbSlice.reducer
    },
    preloadedState,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(sqlitePersistenceMiddleware)
  });
}

export const store = createAppStore();
