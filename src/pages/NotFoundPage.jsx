import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="not-found-container page-fade-in">
      <div className="not-found-code">404</div>
      <h2>Page Not Found</h2>
      <p style={{ color: 'var(--text-muted)', margin: '1rem 0 1.5rem' }}>
        The page or route you are looking for doesn&apos;t exist or has moved.
      </p>
      <Link to="/" className="btn btn-primary">
        <i className="fa-solid fa-house"></i> Return to Planner
      </Link>
    </div>
  );
}
