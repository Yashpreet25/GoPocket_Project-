import {
  executeSqlConsole,
  getDatabaseMetrics,
  initSqlDatabase,
  readSnapshotFromSql,
  resetSqlDatabaseToSeed,
  syncActiveExpensesToSql
} from '../db/sqlDbService';
import { checkPostgresHealth } from '../db/postgresClient';
import { createAppStore } from '../store';
import {
  authSlice,
  budgetSlice,
  checklistSlice,
  currencySlice,
  customExpenseSlice,
  destinationsSlice,
  itinerarySlice,
  savedTripsSlice
} from '../store/slices';

describe('SQLite Relational DBMS Tests', () => {
  beforeAll(async () => {
    await initSqlDatabase();
  });

  beforeEach(async () => {
    await resetSqlDatabaseToSeed();
  });

  test('initializes relational tables, seeds rows, and queries SQL view', () => {
    const metrics = getDatabaseMetrics();
    const tableNames = metrics.tables.map((t) => t.name);
    expect(tableNames).toEqual(
      expect.arrayContaining([
        'users',
        'destinations',
        'saved_trips',
        'custom_expenses',
        'itinerary_days',
        'checklist_items',
        'app_settings'
      ])
    );

    const viewRes = executeSqlConsole('SELECT * FROM v_trip_budget_summary ORDER BY id ASC;');
    expect(viewRes.resultSets.length).toBe(1);
    expect(viewRes.resultSets[0].values.length).toBe(2);
  });

  test('enforces FOREIGN KEY and CHECK constraints', () => {
    expect(() => {
      executeSqlConsole(
        "INSERT INTO custom_expenses (id, trip_id, name, cost_usd) VALUES ('bad-fk', 'NON_EXISTENT_TRIP', 'Test', 50);"
      );
    }).toThrow();

    expect(() => {
      executeSqlConsole(
        "INSERT INTO destinations (id, name, country, category, avg_cost_usd) VALUES ('bad-cat', 'Nowhere', 'India', 'InvalidCategory', 50);"
      );
    }).toThrow();
  });

  test('syncs Redux custom expenses to SQLite and reads snapshot accurately', () => {
    syncActiveExpensesToSql([
      { id: 'ce-test-1', name: 'Snorkeling Tour', costUSD: 145, icon: 'fa-water' }
    ]);

    const snapshot = readSnapshotFromSql();
    expect(snapshot.activeExpenses).toHaveLength(1);
    expect(snapshot.activeExpenses[0].name).toBe('Snorkeling Tour');
    expect(snapshot.activeExpenses[0].costUSD).toBe(145);
  });

  test('supports ON DELETE CASCADE when deleting a saved trip', () => {
    const before = executeSqlConsole("SELECT COUNT(*) FROM custom_expenses WHERE trip_id = 'trip-seed-1';");
    expect(before.resultSets[0].values[0][0]).toBe(1);

    executeSqlConsole("DELETE FROM saved_trips WHERE id = 'trip-seed-1';");

    const after = executeSqlConsole("SELECT COUNT(*) FROM custom_expenses WHERE trip_id = 'trip-seed-1';");
    expect(after.resultSets[0].values[0][0]).toBe(0);
  });

  test('Redux sqlitePersistenceMiddleware mirrors all slice mutations directly into SQLite tables', () => {
    const store = createAppStore();

    store.dispatch(budgetSlice.actions.loadPreset('dubai'));
    store.dispatch(currencySlice.actions.setCurrency('EUR'));
    store.dispatch(
      customExpenseSlice.actions.addCustomExpense({
        id: 'ce-mw-1',
        name: 'Desert Safari VIP',
        costUSD: 210,
        icon: 'fa-sun'
      })
    );
    store.dispatch(checklistSlice.actions.addItem({ text: 'Universal Adapter', category: 'Electronics & Tech' }));
    store.dispatch(itinerarySlice.actions.addDayPlan({ title: 'Burj Khalifa Night', activity: 'Fountain show' }));
    store.dispatch(
      destinationsSlice.actions.addDestination({
        id: 'dest-custom-99',
        name: 'Rishikesh Rafting',
        country: 'India',
        category: 'Nature',
        avgCostPerPersonPerDay: 45,
        rating: 4.9,
        highlights: ['Ganga Rafting']
      })
    );
    store.dispatch(
      savedTripsSlice.actions.saveTrip({
        budget: store.getState().budget,
        customExpenses: store.getState().customExpenses.items,
        notes: 'Middleware E2E snapshot'
      })
    );
    store.dispatch(
      authSlice.actions.registerUser({
        name: 'Test Family',
        email: 'family@example.com',
        password: 'Password123',
        remember: false
      })
    );

    const snapshot = readSnapshotFromSql();
    expect(snapshot.activeBudget.tripName).toBe('Futuristic Dubai Family Safari');
    expect(snapshot.selectedCurrency).toBe('EUR');
    expect(snapshot.activeExpenses.some((e) => e.name === 'Desert Safari VIP')).toBe(true);
    expect(snapshot.checklist.some((c) => c.text === 'Universal Adapter')).toBe(true);
    expect(snapshot.itinerary.some((d) => d.title === 'Burj Khalifa Night')).toBe(true);
    expect(snapshot.destinations.some((d) => d.id === 'dest-custom-99')).toBe(true);
    expect(snapshot.savedTrips.some((t) => t.notes === 'Middleware E2E snapshot')).toBe(true);
    expect(snapshot.users.some((u) => u.email === 'family@example.com')).toBe(true);
  });

  test('checkPostgresHealth gracefully returns local sqlite fallback in offline/test mode', async () => {
    const health = await checkPostgresHealth();
    expect(health.connected).toBe(false);
    expect(health.engine).toBe('client-sqlite-fallback');
  });
});
