import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  budgetSlice,
  customExpenseSlice,
  savedTripsSlice,
  toastSlice
} from '../store/slices';
import { computeBudgetMetrics, formatCurrency } from '../utils/budgetCalculations';

export default function SavedTripsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const trips = useSelector((state) => state.savedTrips.trips);
  const currentBudget = useSelector((state) => state.budget);
  const currentCustomExpenses = useSelector((state) => state.customExpenses.items);
  const currency = useSelector((state) => state.currency.selected);
  const liveRates = useSelector((state) => state.currency.rates);

  const [tripNote, setTripNote] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNote, setEditNote] = useState('');

  const handleSaveCurrent = (e) => {
    e.preventDefault();
    dispatch(
      savedTripsSlice.actions.saveTrip({
        budget: currentBudget,
        customExpenses: currentCustomExpenses,
        notes: tripNote.trim() || `${currentBudget.adults} Adults, ${currentBudget.children} Kids • ${currentBudget.days} Days`
      })
    );
    dispatch(toastSlice.actions.addToast({ type: 'success', text: `Saved "${currentBudget.tripName}"!` }));
    setTripNote('');
  };

  const handleLoadTrip = (trip) => {
    dispatch(budgetSlice.actions.loadTripSnapshot(trip.budget));
    dispatch(customExpenseSlice.actions.replaceAllExpenses(trip.customExpenses || []));
    dispatch(toastSlice.actions.addToast({ type: 'success', text: `Loaded "${trip.budget.tripName}" into Planner!` }));
    navigate('/');
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(trips, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'GoPocket_Saved_Trips.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    dispatch(toastSlice.actions.addToast({ type: 'success', text: 'Exported trips backup as JSON.' }));
  };

  const handleImportJSON = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = JSON.parse(evt.target.result);
        if (Array.isArray(parsed)) {
          dispatch(savedTripsSlice.actions.importTrips(parsed));
          dispatch(toastSlice.actions.addToast({ type: 'success', text: `Imported ${parsed.length} saved trip(s).` }));
        } else {
          dispatch(toastSlice.actions.addToast({ type: 'error', text: 'Invalid JSON trips file.' }));
        }
      } catch {
        dispatch(toastSlice.actions.addToast({ type: 'error', text: 'Failed to parse JSON file.' }));
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="page-fade-in">
      <div className="destinations-header">
        <h2>
          Saved <span className="gradient-text">Family Trips Manager</span>
        </h2>
        <p>Create, compare, edit, delete, and export/import your family trip snapshots via JSON &amp; LocalStorage.</p>
      </div>

      {/* Save Current Trip Bar */}
      <form className="glass-card" onSubmit={handleSaveCurrent} style={{ maxWidth: '950px', margin: '0 auto 1.75rem' }}>
        <div className="card-header">
          <h3 className="card-title">
            <i className="fa-solid fa-bookmark"></i> Snapshot Active Trip: {currentBudget.tripName}
          </h3>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleExportJSON}>
              <i className="fa-solid fa-file-export"></i> Export JSON
            </button>
            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
              <i className="fa-solid fa-file-import"></i> Import JSON
              <input type="file" accept="application/json" onChange={handleImportJSON} style={{ display: 'none' }} />
            </label>
          </div>
        </div>
        <div className="add-item-bar" style={{ marginBottom: 0 }}>
          <input
            type="text"
            className="input-control"
            placeholder="Add optional trip note (e.g. Diwali school break family plan)..."
            value={tripNote}
            onChange={(e) => setTripNote(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" style={{ whiteSpace: 'nowrap' }}>
            <i className="fa-solid fa-floppy-disk"></i> Save Current Trip
          </button>
        </div>
      </form>

      {/* Saved Trips Grid */}
      <div className="destinations-grid" style={{ maxWidth: '1150px', margin: '0 auto' }}>
        {trips.map((trip) => {
          const tripMetrics = computeBudgetMetrics(trip.budget, trip.customExpenses || []);
          const isUnder = tripMetrics.balance >= 0;
          const isEditing = editingId === trip.id;

          return (
            <article key={trip.id} className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {isEditing ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <input
                    type="text"
                    className="input-control"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    aria-label="Edit trip title"
                  />
                  <input
                    type="text"
                    className="input-control"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="Trip notes"
                    aria-label="Edit trip notes"
                  />
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        dispatch(
                          savedTripsSlice.actions.updateTrip({
                            id: trip.id,
                            tripName: editTitle.trim() || trip.budget.tripName,
                            notes: editNote
                          })
                        );
                        setEditingId(null);
                        dispatch(toastSlice.actions.addToast({ type: 'info', text: 'Updated saved trip.' }));
                      }}
                    >
                      Save
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingId(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                    <div>
                      <span className="preset-title" style={{ fontSize: '0.7rem' }}>
                        <i className="fa-solid fa-location-dot"></i> {trip.budget.destination}
                      </span>
                      <h3 style={{ fontSize: '1.15rem', marginTop: '0.2rem' }}>{trip.budget.tripName}</h3>
                    </div>
                    <span
                      className="value-badge"
                      style={{
                        color: isUnder ? 'var(--green-success)' : 'var(--red-danger)',
                        background: isUnder ? 'rgba(0, 230, 168, 0.12)' : 'rgba(255, 77, 109, 0.12)',
                        padding: '0.25rem 0.6rem',
                        borderRadius: 'var(--radius-xl)',
                        fontSize: '0.72rem',
                        fontWeight: 700
                      }}
                    >
                      {isUnder ? 'Under Budget' : 'Over Budget'}
                    </span>
                  </div>

                  {trip.notes && <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{trip.notes}</p>}

                  <div className="saved-trip-stats">
                    <div>
                      <small>ESTIMATED COST</small>
                      <strong>{formatCurrency(tripMetrics.totalCost, currency, liveRates)}</strong>
                    </div>
                    <div>
                      <small>DURATION</small>
                      <strong>{trip.budget.days} Days</strong>
                    </div>
                    <div>
                      <small>TRAVELERS</small>
                      <strong>
                        {trip.budget.adults}A + {trip.budget.children}K
                      </strong>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: 'auto', paddingTop: '0.5rem' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => handleLoadTrip(trip)}
                    >
                      <i className="fa-solid fa-upload"></i> Load in Planner
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setEditingId(trip.id);
                        setEditTitle(trip.budget.tripName);
                        setEditNote(trip.notes || '');
                      }}
                      title="Edit trip details"
                    >
                      <i className="fa-solid fa-pen"></i>
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        dispatch(savedTripsSlice.actions.deleteTrip(trip.id));
                        dispatch(toastSlice.actions.addToast({ type: 'info', text: `Deleted "${trip.budget.tripName}"` }));
                      }}
                      title="Delete trip"
                    >
                      <i className="fa-solid fa-trash-can"></i>
                    </button>
                  </div>
                </>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
