import { useDispatch, useSelector } from 'react-redux';
import { selectBudgetMetrics, toastSlice, uiSlice } from '../store/slices';
import { exportTripToCSV, formatCurrency } from '../utils/budgetCalculations';
import { Modal } from './ui/ReusableUI';

export function TouristReceiptModal() {
  const dispatch = useDispatch();
  const isOpen = useSelector((state) => state.ui.isReceiptModalOpen);
  const pnrNumber = useSelector((state) => state.ui.bookingPnr);
  const budget = useSelector((state) => state.budget);
  const currency = useSelector((state) => state.currency.selected);
  const liveRates = useSelector((state) => state.currency.rates);
  const customExpenses = useSelector((state) => state.customExpenses.items);
  const destinations = useSelector((state) => state.destinations.list);
  const user = useSelector((state) => state.auth.user) || 'Valued Family Traveler';
  const metrics = useSelector(selectBudgetMetrics);

  if (!isOpen) return null;

  const firstWord = (budget.destination || '').toLowerCase().split(/[\s,]+/)[0];
  const currentDest =
    destinations.find((d) => d.name.toLowerCase().includes(firstWord)) || destinations[0];

  const flightNumber =
    budget.transportType === 'flight'
      ? 'AI-842 / EK-501'
      : budget.transportType === 'train'
      ? 'VANDE-BHARAT-22436'
      : budget.transportType === 'bus'
      ? 'VOLVO-EXP-408'
      : 'CAR-RENT-909';

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => dispatch(uiSlice.actions.closeReceiptModal())}
      title="Official Tourist Pass & Booking Receipt"
      icon="fa-solid fa-passport"
    >
      <div className="boarding-pass-wrap">
        <div className="boarding-pass-header">
          <div>
            <span className="boarding-pass-kicker">
              <i className="fa-solid fa-ticket"></i> OFFICIAL TRAVEL E-TICKET & BOARDING PASS
            </span>
            <h3 style={{ fontSize: '1.25rem', color: 'var(--text-main)', marginTop: '2px' }}>{budget.tripName}</h3>
          </div>
          <span className="visa-stamp-tag">
            <i className="fa-solid fa-stamp"></i> VISA: READY
          </span>
        </div>

        <div className="boarding-pass-grid">
          <div className="boarding-pass-field">
            <label>PASSENGER LEAD</label>
            <span>{user}</span>
          </div>
          <div className="boarding-pass-field">
            <label>DESTINATION</label>
            <span>{budget.destination}</span>
          </div>
          <div className="boarding-pass-field">
            <label>PNR / BOOKING REF</label>
            <span style={{ color: 'var(--pink-light)', letterSpacing: '0.05em' }}>{pnrNumber}</span>
          </div>
          <div className="boarding-pass-field">
            <label>TRANSPORT MODE</label>
            <span>
              {budget.transportType.toUpperCase()} ({flightNumber})
            </span>
          </div>
          <div className="boarding-pass-field">
            <label>TRAVELERS</label>
            <span>
              {budget.adults} Adults, {budget.children} Kids
            </span>
          </div>
          <div className="boarding-pass-field">
            <label>TRIP DURATION</label>
            <span>
              {budget.days} Days / {Math.max(0, budget.days - 1)} Nights
            </span>
          </div>
        </div>

        <div className="visa-guideline-box">
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--blue-cyan)', fontWeight: 700 }}>
              <i className="fa-solid fa-file-shield"></i> VISA & ENTRY GUIDELINE:
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              {currentDest?.visaReq ||
                'Standard tourist entry documents verified. Carry original passports / photo ID.'}
            </p>
          </div>
          <i className="fa-solid fa-barcode" style={{ fontSize: '2rem', color: 'var(--text-dim)', marginLeft: '1rem' }}></i>
        </div>
      </div>

      <h4 style={{ fontSize: '0.95rem', color: 'var(--pink-light)', marginBottom: '0.5rem' }}>
        <i className="fa-solid fa-receipt"></i> Official Itemized Payment Breakdown
      </h4>

      <table className="receipt-table">
        <thead>
          <tr>
            <th>Description</th>
            <th>Quantity / Detail</th>
            <th style={{ textAlign: 'right' }}>Total ({currency})</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Transportation ({budget.transportType.toUpperCase()})</td>
            <td>
              {metrics.totalPeople} Travelers, {budget.days} Days
            </td>
            <td style={{ textAlign: 'right', fontWeight: 700 }}>
              {formatCurrency(metrics.transportTotal, currency, liveRates)}
            </td>
          </tr>
          <tr>
            <td>Accommodation ({budget.hotelCategory.toUpperCase()})</td>
            <td>{budget.days} Nights Stays</td>
            <td style={{ textAlign: 'right', fontWeight: 700 }}>
              {formatCurrency(metrics.accommodationTotal, currency, liveRates)}
            </td>
          </tr>
          <tr>
            <td>Meals & Food Allowance</td>
            <td>
              {formatCurrency(budget.foodDailyPerPerson, currency, liveRates)}/person &bull; {budget.days} Days
            </td>
            <td style={{ textAlign: 'right', fontWeight: 700 }}>
              {formatCurrency(metrics.foodTotal, currency, liveRates)}
            </td>
          </tr>
          <tr>
            <td>Sightseeing, Shopping & Emergency</td>
            <td>Regional Passes & Contingency</td>
            <td style={{ textAlign: 'right', fontWeight: 700 }}>
              {formatCurrency(
                metrics.sightseeingTotal + metrics.shoppingTotal + metrics.emergencyTotal,
                currency,
                liveRates
              )}
            </td>
          </tr>
          {customExpenses.map((ce) => (
            <tr key={ce.id}>
              <td>Extra: {ce.name}</td>
              <td>Custom Package</td>
              <td style={{ textAlign: 'right', fontWeight: 700 }}>
                {formatCurrency(ce.costUSD, currency, liveRates)}
              </td>
            </tr>
          ))}
          <tr style={{ borderTop: '2px solid var(--border-blue)', background: 'rgba(0, 240, 255, 0.05)' }}>
            <td style={{ fontWeight: 800, color: 'var(--text-main)', paddingTop: '0.8rem' }}>GRAND TOTAL ESTIMATE</td>
            <td style={{ fontWeight: 700, color: 'var(--text-muted)', paddingTop: '0.8rem' }}>All inclusive</td>
            <td
              style={{
                textAlign: 'right',
                fontWeight: 800,
                color: 'var(--pink-light)',
                fontSize: '1.1rem',
                paddingTop: '0.8rem'
              }}
            >
              {formatCurrency(metrics.totalCost, currency, liveRates)}
            </td>
          </tr>
        </tbody>
      </table>

      <div className="receipt-modal-footer">
        <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>
          Verified by GoPocket Voyage Engine &bull; Ref #{pnrNumber}
        </span>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()}>
            <i className="fa-solid fa-print"></i> Print Receipt
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              exportTripToCSV(budget, metrics, customExpenses, currency, liveRates);
              dispatch(toastSlice.actions.addToast({ type: 'success', text: 'Receipt CSV spreadsheet saved.' }));
            }}
          >
            <i className="fa-solid fa-download"></i> Download Statement
          </button>
        </div>
      </div>
    </Modal>
  );
}
