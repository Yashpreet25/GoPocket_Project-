import { useParams, useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { budgetSlice, toastSlice, uiSlice } from '../store/slices';
import { FALLBACK_DEST_IMAGE } from '../data/travelData';
import { formatCurrency } from '../utils/budgetCalculations';

export default function DestinationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const currency = useSelector((state) => state.currency.selected);
  const liveRates = useSelector((state) => state.currency.rates);
  const destinations = useSelector((state) => state.destinations.list);

  const destination = destinations.find((d) => d.id === id);

  if (!destination) {
    return (
      <div className="not-found-container page-fade-in">
        <div className="not-found-code">404</div>
        <h2>Destination Not Found</h2>
        <p style={{ color: 'var(--text-muted)', margin: '1rem 0 1.5rem' }}>
          The travel spot you requested does not exist or has been removed.
        </p>
        <Link to="/destinations" className="btn btn-primary">
          <i className="fa-solid fa-arrow-left"></i> Back to Destinations
        </Link>
      </div>
    );
  }

  const handleApply = () => {
    dispatch(budgetSlice.actions.updateField({ field: 'destination', value: destination.name }));
    if (destination.recommendedDays) {
      dispatch(budgetSlice.actions.updateField({ field: 'days', value: destination.recommendedDays }));
    }
    dispatch(
      toastSlice.actions.addToast({
        type: 'success',
        text: `Applied ${destination.name} to budget plan!`
      })
    );
    navigate('/');
  };

  return (
    <div className="dest-detail-container page-fade-in">
      <div className="dest-detail-banner">
        <img
          src={destination.image}
          alt={destination.name}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = FALLBACK_DEST_IMAGE;
          }}
        />
        <div className="dest-detail-overlay">
          <span
            className="dest-badge"
            style={{ position: 'static', alignSelf: 'flex-start', marginBottom: '0.75rem' }}
          >
            {destination.badge} &bull; {destination.category}
          </span>
          <h1 style={{ fontSize: '2.2rem', color: '#fff' }}>{destination.name}</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '1rem' }}>{destination.tagline}</p>
        </div>
      </div>

      <div className="glass-card" style={{ marginBottom: '2rem' }}>
        <div className="card-header">
          <h2 className="card-title">
            <i className="fa-solid fa-circle-info"></i> Spot Overview &amp; Highlights
          </h2>
          <div className="dest-rating" style={{ fontSize: '1.05rem' }}>
            <i className="fa-solid fa-star"></i> {destination.rating} / 5.0 Rating
          </div>
        </div>

        <p style={{ color: 'var(--text-main)', fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '1.5rem' }}>
          {destination.description || destination.tagline}
        </p>

        <div className="detail-info-grid">
          <div className="detail-info-box blue">
            <strong style={{ color: 'var(--blue-cyan)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
              <i className="fa-solid fa-passport"></i> Visa &amp; Entry Regulation
            </strong>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              {destination.visaReq || 'Government-authorized photo ID or tourist e-Visa required prior to boarding.'}
            </p>
          </div>

          {destination.savingTip && (
            <div className="detail-info-box pink">
              <strong style={{ color: 'var(--pink-light)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                <i className="fa-solid fa-lightbulb"></i> Smart Family Saving Tip
              </strong>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>{destination.savingTip}</p>
            </div>
          )}
        </div>

        <h4 style={{ color: 'var(--blue-cyan)', marginBottom: '0.75rem', fontSize: '1rem' }}>
          Key Family Highlights &amp; Activities
        </h4>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '0.75rem',
            marginBottom: '2rem'
          }}
        >
          {destination.highlights.map((h, i) => (
            <div
              key={i}
              style={{
                background: 'rgba(255,255,255,0.04)',
                padding: '0.75rem 1rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-glass)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem'
              }}
            >
              <i className="fa-solid fa-check" style={{ color: 'var(--green-success)' }}></i>
              <span style={{ fontSize: '0.88rem' }}>{h}</span>
            </div>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
            borderTop: '1px solid var(--border-glass)',
            paddingTop: '1.25rem'
          }}
        >
          <div>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              Estimated Cost per Person ({destination.recommendedDays || 5}d ideal):{' '}
            </span>
            <strong style={{ color: 'var(--blue-cyan)', fontSize: '1.25rem' }}>
              {formatCurrency(destination.avgCostPerPersonPerDay, currency, liveRates)} / day
            </strong>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => dispatch(uiSlice.actions.openReceiptModal())}
            >
              <i className="fa-solid fa-receipt"></i> View Pass &amp; Receipt
            </button>
            <Link to="/destinations" className="btn btn-secondary">
              <i className="fa-solid fa-arrow-left"></i> All Spots
            </Link>
            <button type="button" className="btn btn-primary" onClick={handleApply}>
              <i className="fa-solid fa-calculator"></i> Apply Destination to Planner
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
