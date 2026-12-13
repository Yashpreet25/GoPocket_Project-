import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { UIOverlayProvider } from './context/UIOverlayContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { FloatingControls } from './components/FloatingControls';
import { ToastContainer } from './components/ToastContainer';
import { TouristReceiptModal } from './components/TouristReceiptModal';
import { AuthModal } from './components/AuthModal';
import { ProtectedRoute } from './components/ProtectedRoute';
import { initSqlDatabase, readSnapshotFromSql } from './db/sqlDbService';
import { checkPostgresHealth, fetchPostgresSnapshot, pushPostgresSync } from './db/postgresClient';
import { dbSlice, hydrateFromDatabase } from './store/slices';

// Retry dynamic module imports automatically on transient network/HMR hiccups
function lazyWithRetry(importer) {
  return lazy(async () => {
    try {
      return await importer();
    } catch (firstErr) {
      await new Promise((r) => setTimeout(r, 250));
      try {
        return await importer();
      } catch {
        throw firstErr;
      }
    }
  });
}

// Route-based Code Splitting with React.lazy & Suspense
const PlannerPage = lazyWithRetry(() => import('./pages/PlannerPage'));
const SplitBillPage = lazyWithRetry(() => import('./pages/SplitBillPage'));
const DestinationsLayout = lazyWithRetry(() => import('./pages/DestinationsLayout'));
const DestinationsPage = lazyWithRetry(() => import('./pages/DestinationsPage'));
const DestinationDetailPage = lazyWithRetry(() => import('./pages/DestinationDetailPage'));
const SavedTripsPage = lazyWithRetry(() => import('./pages/SavedTripsPage'));
const ItineraryPage = lazyWithRetry(() => import('./pages/ItineraryPage'));
const ChecklistPage = lazyWithRetry(() => import('./pages/ChecklistPage'));
const DatabasePage = lazyWithRetry(() => import('./pages/DatabasePage'));
const NotFoundPage = lazyWithRetry(() => import('./pages/NotFoundPage'));

function RouteLoader() {
  return (
    <div className="glass-card" style={{ textAlign: 'center', padding: '3rem 1.5rem', maxWidth: '480px', margin: '3rem auto' }}>
      <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: '2rem', color: 'var(--blue-cyan)', marginBottom: '0.75rem' }}></i>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>Loading GoPocket workspace...</p>
    </div>
  );
}

export function AppRoutes() {
  const dispatch = useDispatch();

  useEffect(() => {
    let active = true;

    async function bootstrapDatabases() {
      try {
        await initSqlDatabase();
        const localSnapshot = readSnapshotFromSql();

        const pgHealth = await checkPostgresHealth();
        if (!active) return;

        dispatch(dbSlice.actions.setBackendStatus(pgHealth));

        if (pgHealth.connected) {
          const pgData = await fetchPostgresSnapshot();
          if (!active) return;

          if (pgData.hasData && pgData.snapshot) {
            dispatch(hydrateFromDatabase(pgData.snapshot));
          } else if (localSnapshot) {
            await pushPostgresSync(localSnapshot);
            dispatch(hydrateFromDatabase(localSnapshot));
          }
          return;
        }

        if (localSnapshot) {
          dispatch(hydrateFromDatabase(localSnapshot));
        } else {
          dispatch(dbSlice.actions.setDbReady());
        }
      } catch (err) {
        if (active) {
          dispatch(dbSlice.actions.setDbError(err?.message || 'Database initialization error'));
        }
      }
    }

    bootstrapDatabases();
    return () => {
      active = false;
    };
  }, [dispatch]);

  return (
    <>
      <AuthModal />
      <TouristReceiptModal />
      <ToastContainer />
      <Header />
      <main className="main-wrapper" id="main-content">
        <ErrorBoundary>
          <Suspense fallback={<RouteLoader />}>
            <Routes>
              {/* Core Routes */}
              <Route path="/" element={<PlannerPage />} />
              <Route path="/split-bill" element={<SplitBillPage />} />

              {/* Nested & Dynamic Routes */}
              <Route path="/destinations" element={<DestinationsLayout />}>
                <Route index element={<DestinationsPage />} />
                <Route path=":id" element={<DestinationDetailPage />} />
              </Route>

              {/* Protected Routes */}
              <Route
                path="/trips"
                element={
                  <ProtectedRoute>
                    <SavedTripsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/itinerary"
                element={
                  <ProtectedRoute>
                    <ItineraryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/checklist"
                element={
                  <ProtectedRoute>
                    <ChecklistPage />
                  </ProtectedRoute>
                }
              />

              {/* Relational DBMS & SQL Console */}
              <Route path="/database" element={<DatabasePage />} />

              {/* 404 Catch-All Route */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer />
      <FloatingControls />
    </>
  );
}

export default function App() {
  return (
    <UIOverlayProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AppRoutes />
      </BrowserRouter>
    </UIOverlayProvider>
  );
}
