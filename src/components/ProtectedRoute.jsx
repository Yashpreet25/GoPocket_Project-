import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { useUIOverlay } from '../context/UIOverlayContext';

/**
 * ProtectedRoute guard for authenticated-only views (/itinerary, /checklist, /trips).
 * Displays a clear inline authorization gate with 1-click Sign In / Guest unlock
 * while preserving the target route.
 */
export function ProtectedRoute({ children }) {
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);
  const location = useLocation();
  const { openAuthModal } = useUIOverlay();

  if (!isAuthenticated) {
    return (
      <section className="glass-card protected-gate page-fade-in" aria-label="Protected Route Gate">
        <div className="protected-gate-icon">
          <i className="fa-solid fa-shield-halved"></i>
        </div>
        <h2>Protected Traveler Workspace</h2>
        <p style={{ color: 'var(--text-muted)', maxWidth: '480px', margin: '0.6rem auto 1.5rem' }}>
          Sign in, create a free family account, or continue as a Guest to unlock personalized{' '}
          <strong>Itinerary &amp; Weather</strong>, <strong>Packing Checklist</strong>, and{' '}
          <strong>Saved Trips</strong>.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openAuthModal('login', location.pathname)}
          >
            <i className="fa-solid fa-right-to-bracket"></i> Sign In / Guest Access
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => openAuthModal('register', location.pathname)}
          >
            <i className="fa-solid fa-user-plus"></i> Create Account
          </button>
        </div>
      </section>
    );
  }

  return children;
}
