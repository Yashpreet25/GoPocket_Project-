import { useState } from 'react';
import { useSelector } from 'react-redux';
import { selectBudgetMetrics } from '../store/slices';
import { formatCurrency } from '../utils/budgetCalculations';

export default function SplitBillPage() {
  const currency = useSelector((state) => state.currency.selected);
  const liveRates = useSelector((state) => state.currency.rates);
  const metrics = useSelector(selectBudgetMetrics);
  const [groupContributors, setGroupContributors] = useState(2);

  const perContributor = groupContributors > 0 ? metrics.totalCost / groupContributors : metrics.totalCost;

  return (
    <div className="page-fade-in">
      <div className="destinations-header">
        <h2>
          Family &amp; Group <span className="gradient-text">Split-Bill Calculator</span>
        </h2>
        <p>Fair, weighted financial breakdowns by adult travelers, children, hotel rooms, and daily burn rates.</p>
      </div>

      <div className="split-grid">
        <div className="split-card">
          <h4>
            <i className="fa-solid fa-user-tie" aria-hidden="true"></i> Per Adult Share
          </h4>
          <div className="split-amount">{formatCurrency(metrics.adultShare, currency, liveRates)}</div>
          <p className="split-desc">
            Calculated across {metrics.adultsCount} adult member{metrics.adultsCount > 1 ? 's' : ''} (100% weight on
            flights, hotel &amp; meals).
          </p>
        </div>

        <div className="split-card">
          <h4>
            <i className="fa-solid fa-child" aria-hidden="true"></i> Per Child Share
          </h4>
          <div className="split-amount">{formatCurrency(metrics.childShare, currency, liveRates)}</div>
          <p className="split-desc">
            Calculated across {metrics.kidsCount} kid{metrics.kidsCount !== 1 ? 's' : ''} (subsidized 60% allocation for
            food &amp; tickets).
          </p>
        </div>

        <div className="split-card">
          <h4>
            <i className="fa-solid fa-bed" aria-hidden="true"></i> Per Room / Couple Share
          </h4>
          <div className="split-amount">{formatCurrency(metrics.costPerRoom, currency, liveRates)}</div>
          <p className="split-desc">
            Based on {metrics.roomsRequired} standard family room{metrics.roomsRequired > 1 ? 's' : ''} needed for{' '}
            {metrics.totalPeople} travelers.
          </p>
        </div>

        <div className="split-card">
          <h4>
            <i className="fa-solid fa-calendar-day" aria-hidden="true"></i> Daily Family Burn Rate
          </h4>
          <div className="split-amount">{formatCurrency(metrics.costPerDay, currency, liveRates)} / day</div>
          <p className="split-desc">
            Average total expenditure needed each day of your {metrics.days}-day holiday.
          </p>
        </div>
      </div>

      <div className="glass-card" style={{ maxWidth: '820px', margin: '0 auto 1.75rem' }}>
        <div className="card-header">
          <h3 className="card-title">
            <i className="fa-solid fa-users-between-lines"></i> Custom Payer Split (Joint Families / Friends)
          </h3>
          <span className="value-badge" style={{ color: 'var(--blue-cyan)', fontWeight: 700 }}>
            {groupContributors} Payers
          </span>
        </div>
        <div className="form-group">
          <label htmlFor="split-payers-slider" className="form-label">
            <span>Number of Contributing Families / Payers</span>
            <span className="value-badge">{groupContributors}</span>
          </label>
          <input
            id="split-payers-slider"
            type="range"
            className="range-slider"
            min="1"
            max="8"
            value={groupContributors}
            onChange={(e) => setGroupContributors(parseInt(e.target.value, 10))}
          />
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: 'var(--bg-surface-soft)',
            padding: '1rem 1.25rem',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-glass)'
          }}
        >
          <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Each Payer Contributes:</span>
          <strong style={{ fontSize: '1.5rem', color: 'var(--pink-light)', fontFamily: 'var(--font-heading)' }}>
            {formatCurrency(perContributor, currency, liveRates)}
          </strong>
        </div>
      </div>

      <div className="glass-card" style={{ maxWidth: '820px', margin: '0 auto' }}>
        <div className="card-header">
          <h3 className="card-title">
            <i className="fa-solid fa-receipt"></i> Split Summary Breakdown
          </h3>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div className="summary-line-row">
            <span style={{ color: 'var(--text-muted)' }}>Total Family Group Size:</span>
            <strong>
              {metrics.adultsCount} Adults + {metrics.kidsCount} Children = {metrics.totalPeople} Persons
            </strong>
          </div>
          <div className="summary-line-row">
            <span style={{ color: 'var(--text-muted)' }}>Total Trip Expense:</span>
            <strong style={{ color: 'var(--pink-light)' }}>
              {formatCurrency(metrics.totalCost, currency, liveRates)}
            </strong>
          </div>
          <div className="summary-line-row">
            <span style={{ color: 'var(--text-muted)' }}>
              Adult Subtotal ({metrics.adultsCount} &times; {formatCurrency(metrics.adultShare, currency, liveRates)}):
            </span>
            <strong>{formatCurrency(metrics.adultShare * metrics.adultsCount, currency, liveRates)}</strong>
          </div>
          {metrics.kidsCount > 0 && (
            <div className="summary-line-row">
              <span style={{ color: 'var(--text-muted)' }}>
                Children Subtotal ({metrics.kidsCount} &times; {formatCurrency(metrics.childShare, currency, liveRates)}):
              </span>
              <strong>{formatCurrency(metrics.childShare * metrics.kidsCount, currency, liveRates)}</strong>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '0.2rem' }}>
            <span style={{ color: 'var(--blue-cyan)' }}>Single Person Baseline Average:</span>
            <strong style={{ color: 'var(--blue-cyan)' }}>
              {formatCurrency(metrics.costPerPerson, currency, liveRates)}
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
}
