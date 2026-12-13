import { Outlet } from 'react-router-dom';

/**
 * Nested route parent layout for /destinations and /destinations/:id
 */
export default function DestinationsLayout() {
  return (
    <div className="destinations-layout">
      <Outlet />
    </div>
  );
}
