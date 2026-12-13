import { useSelector } from 'react-redux';

export function Footer() {
  const dbStatus = useSelector((state) => state.db.status);
  const backendConnected = useSelector((state) => state.db.backendConnected);
  const backendEngine = useSelector((state) => state.db.backendEngine);
  const backendDbName = useSelector((state) => state.db.backendDbName);

  return (
    <footer className="app-footer">
      <div>
        <strong>GoPocket VoyageSmart</strong> &copy; 2026 Smart Family Travel Budget Planner.
      </div>
      <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
        <span>
          <i className="fa-solid fa-leaf" style={{ color: 'var(--green-success)' }} aria-hidden="true"></i>{' '}
          {backendConnected
            ? `${backendEngine} Connected${backendDbName ? ` (${backendDbName})` : ''}`
            : `Local Browser Storage (${dbStatus})`}
        </span>
        <span>
          <i className="fa-solid fa-palette" style={{ color: 'var(--blue-cyan)' }} aria-hidden="true"></i> GitHub Dark &amp; Light Theme
        </span>
        <span>
          <i className="fa-solid fa-code" style={{ color: 'var(--blue-cyan)' }} aria-hidden="true"></i> React 18 &bull; Vite &bull; Router v6 &bull; Redux Toolkit
        </span>
      </div>
    </footer>
  );
}
