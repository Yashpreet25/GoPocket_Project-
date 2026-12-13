import { useState, useEffect, useCallback, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  initSqlDatabase,
  readSnapshotFromSql,
  resetSqlDatabaseToSeed
} from '../db/sqlDbService';
import {
  checkPostgresHealth,
  executeMongoQuery,
  pushPostgresSync
} from '../db/postgresClient';
import { dbSlice, hydrateFromDatabase, toastSlice } from '../store/slices';

const COLLECTION_CONFIGS = [
  {
    name: 'saved_trips',
    label: 'Saved Family Trips',
    icon: 'fa-suitcase-rolling',
    fields: ['tripName', 'destination', 'adults', 'children', 'days', 'availableBudget', 'transportType', 'hotelCategory']
  },
  {
    name: 'destinations',
    label: 'Destinations Catalog',
    icon: 'fa-compass',
    fields: ['name', 'country', 'category', 'badge', 'avgCostPerPersonPerDay', 'recommendedDays', 'rating']
  },
  {
    name: 'custom_expenses',
    label: 'Custom Extra Expenses',
    icon: 'fa-receipt',
    fields: ['trip_id', 'name', 'costUSD']
  },
  {
    name: 'itinerary_days',
    label: 'Day-Wise Itinerary',
    icon: 'fa-calendar-days',
    fields: ['day', 'title', 'activity']
  },
  {
    name: 'checklist_items',
    label: 'Packing Checklist',
    icon: 'fa-list-check',
    fields: ['category', 'text', 'done']
  },
  {
    name: 'users',
    label: 'Registered Travelers',
    icon: 'fa-users',
    fields: ['name', 'email']
  }
];

const COLUMN_LABELS = {
  _id: 'Group',
  tripName: 'Trip Title',
  destination: 'Destination',
  adults: 'Adults',
  children: 'Kids',
  days: 'Days',
  availableBudget: 'Budget ($)',
  transportType: 'Transport',
  hotelCategory: 'Stay Tier',
  notes: 'Notes',
  name: 'Name',
  country: 'Country',
  category: 'Category',
  badge: 'Tag',
  avgCostPerPersonPerDay: 'Avg / Day ($)',
  recommendedDays: 'Ideal Days',
  rating: 'Rating',
  trip_id: 'Trip Ref',
  costUSD: 'Cost ($)',
  day: 'Day #',
  title: 'Title',
  activity: 'Planned Activity',
  text: 'Checklist Item',
  done: 'Status',
  email: 'Email',
  createdAt: 'Created',
  count: 'Total Places',
  avgCostUSD: 'Avg Cost ($)',
  total: 'Total Items',
  packed: 'Packed'
};

const MONGO_PRESETS = [
  {
    id: 'trips',
    label: 'Saved Trips',
    collection: 'saved_trips',
    operation: 'find',
    query: { is_active_workspace: false }
  },
  {
    id: 'destinations',
    label: 'Destinations',
    collection: 'destinations',
    operation: 'find',
    query: {}
  },
  {
    id: 'dest-agg',
    label: 'Category Cost Summary ($group)',
    collection: 'destinations',
    operation: 'aggregate',
    query: [
      { $group: { _id: '$category', count: { $sum: 1 }, avgCostUSD: { $round: [{ $avg: '$avgCostPerPersonPerDay' }, 1] } } },
      { $sort: { count: -1 } }
    ]
  },
  {
    id: 'expenses',
    label: 'Active Extra Expenses',
    collection: 'custom_expenses',
    operation: 'find',
    query: { trip_id: 'ACTIVE_PLANNER' }
  },
  {
    id: 'checklist-agg',
    label: 'Checklist Stats ($group)',
    collection: 'checklist_items',
    operation: 'aggregate',
    query: [
      { $group: { _id: '$category', total: { $sum: 1 }, packed: { $sum: { $cond: ['$done', 1, 0] } } } },
      { $sort: { _id: 1 } }
    ]
  },
  {
    id: 'itinerary',
    label: 'Itinerary Schedule',
    collection: 'itinerary_days',
    operation: 'find',
    query: {}
  }
];

/**
 * Fallback encapsulated projection builder when running offline without MongoDB server.
 */
function buildEncapsulatedFallback(collection, operation, state) {
  if (operation === 'aggregate' && collection === 'destinations') {
    const groups = {};
    state.destinations.list.forEach((d) => {
      if (!groups[d.category]) groups[d.category] = { _id: d.category, count: 0, sum: 0 };
      groups[d.category].count += 1;
      groups[d.category].sum += Number(d.avgCostPerPersonPerDay) || 0;
    });
    const docs = Object.values(groups).map((g) => ({
      _id: g._id,
      count: g.count,
      avgCostUSD: Number((g.sum / g.count).toFixed(1))
    }));
    return { columns: ['_id', 'count', 'avgCostUSD'], documents: docs };
  }

  if (operation === 'aggregate' && collection === 'checklist_items') {
    const groups = {};
    state.checklist.items.forEach((c) => {
      if (!groups[c.category]) groups[c.category] = { _id: c.category, total: 0, packed: 0 };
      groups[c.category].total += 1;
      if (c.done) groups[c.category].packed += 1;
    });
    return { columns: ['_id', 'total', 'packed'], documents: Object.values(groups) };
  }

  switch (collection) {
    case 'saved_trips':
      return {
        columns: ['tripName', 'destination', 'adults', 'children', 'days', 'availableBudget', 'transportType', 'hotelCategory'],
        documents: state.savedTrips.trips.map((t) => ({
          tripName: t.budget.tripName,
          destination: t.budget.destination,
          adults: t.budget.adults,
          children: t.budget.children,
          days: t.budget.days,
          availableBudget: t.budget.availableBudget,
          transportType: t.budget.transportType,
          hotelCategory: t.budget.hotelCategory
        }))
      };
    case 'destinations':
      return {
        columns: ['name', 'country', 'category', 'badge', 'avgCostPerPersonPerDay', 'recommendedDays', 'rating'],
        documents: state.destinations.list.map((d) => ({
          name: d.name,
          country: d.country,
          category: d.category,
          badge: d.badge,
          avgCostPerPersonPerDay: d.avgCostPerPersonPerDay,
          recommendedDays: d.recommendedDays || 5,
          rating: d.rating
        }))
      };
    case 'custom_expenses':
      return {
        columns: ['name', 'costUSD'],
        documents: state.customExpenses.items.map((e) => ({ name: e.name, costUSD: e.costUSD }))
      };
    case 'itinerary_days':
      return {
        columns: ['day', 'title', 'activity'],
        documents: state.itinerary.daysPlan.map((d) => ({ day: d.day, title: d.title, activity: d.activity }))
      };
    case 'checklist_items':
      return {
        columns: ['category', 'text', 'done'],
        documents: state.checklist.items.map((c) => ({ category: c.category, text: c.text, done: c.done }))
      };
    case 'users':
      return {
        columns: ['name', 'email'],
        documents: state.auth.registeredUsers.map((u) => ({ name: u.name, email: u.email }))
      };
    default:
      return { columns: [], documents: [] };
  }
}

export default function DatabasePage() {
  const dispatch = useDispatch();
  const dbState = useSelector((state) => state.db);
  const savedTripsList = useSelector((state) => state.savedTrips.trips);
  const destinationsList = useSelector((state) => state.destinations.list);
  const customExpensesList = useSelector((state) => state.customExpenses.items);
  const itineraryDays = useSelector((state) => state.itinerary.daysPlan);
  const checklistItems = useSelector((state) => state.checklist.items);
  const registeredUsers = useSelector((state) => state.auth.registeredUsers);

  const rootState = useMemo(
    () => ({
      savedTrips: { trips: savedTripsList },
      destinations: { list: destinationsList },
      customExpenses: { items: customExpensesList },
      itinerary: { daysPlan: itineraryDays },
      checklist: { items: checklistItems },
      auth: { registeredUsers }
    }),
    [savedTripsList, destinationsList, customExpensesList, itineraryDays, checklistItems, registeredUsers]
  );

  const [activePresetId, setActivePresetId] = useState('trips');
  const [selectedCollection, setSelectedCollection] = useState('saved_trips');
  const [tableData, setTableData] = useState({ columns: [], documents: [] });
  const [tableFilter, setTableFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [queryError, setQueryError] = useState('');
  const [execTimeMs, setExecTimeMs] = useState(null);
  const [showConnectorGuide, setShowConnectorGuide] = useState(false);

  const isMongo = dbState.backendConnected && dbState.backendEngine === 'MongoDB';

  const loadCollectionView = useCallback(
    async ({ collection, operation = 'find', query = {}, presetId = null }) => {
      setSelectedCollection(collection);
      if (presetId) setActivePresetId(presetId);
      setLoading(true);
      setQueryError('');

      const t0 = performance.now();
      try {
        if (isMongo) {
          const payload =
            operation === 'aggregate'
              ? { collection, operation: 'aggregate', pipeline: query }
              : { collection, operation: 'find', filter: query };
          const res = await executeMongoQuery(payload);
          setTableData({
            columns: res.columns || [],
            documents: res.documents || []
          });
        } else {
          const fallback = buildEncapsulatedFallback(collection, operation, rootState);
          setTableData(fallback);
        }
        setExecTimeMs((performance.now() - t0).toFixed(1));
      } catch (err) {
        setQueryError(err?.response?.data?.error || err.message || 'Could not load collection data.');
        const fallback = buildEncapsulatedFallback(collection, operation, rootState);
        setTableData(fallback);
      } finally {
        setLoading(false);
      }
    },
    [isMongo, rootState]
  );

  useEffect(() => {
    loadCollectionView({
      collection: 'saved_trips',
      operation: 'find',
      query: { is_active_workspace: false },
      presetId: 'trips'
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMongo]);

  const filteredRows = useMemo(() => {
    const q = tableFilter.trim().toLowerCase();
    if (!q) return tableData.documents;
    return tableData.documents.filter((row) =>
      tableData.columns.some((col) => String(row[col] ?? '').toLowerCase().includes(q))
    );
  }, [tableData, tableFilter]);

  const collectionCounts = useMemo(() => {
    const map = {};
    if (isMongo && dbState.backendTables?.length > 0) {
      dbState.backendTables.forEach((t) => {
        map[t.name] = t.rowCount;
      });
      return map;
    }
    map.saved_trips = rootState.savedTrips.trips.length;
    map.destinations = rootState.destinations.list.length;
    map.custom_expenses = rootState.customExpenses.items.length;
    map.itinerary_days = rootState.itinerary.daysPlan.length;
    map.checklist_items = rootState.checklist.items.length;
    map.users = rootState.auth.registeredUsers.length;
    return map;
  }, [isMongo, dbState.backendTables, rootState]);

  const handleResetSeed = async () => {
    await initSqlDatabase();
    await resetSqlDatabaseToSeed();
    const snapshot = readSnapshotFromSql();
    if (snapshot) {
      dispatch(hydrateFromDatabase(snapshot));
      if (isMongo) {
        await pushPostgresSync(snapshot).catch(() => {});
        const health = await checkPostgresHealth();
        dispatch(dbSlice.actions.setBackendStatus(health));
      }
    }
    dispatch(toastSlice.actions.addToast({ type: 'info', text: 'MongoDB seed data refreshed cleanly.' }));
  };

  const renderCellValue = (col, val) => {
    if (val === null || val === undefined || val === '') {
      return <span style={{ color: 'var(--text-dim)' }}>—</span>;
    }
    if (typeof val === 'boolean') {
      return (
        <span
          className="db-row-badge"
          style={{
            color: val ? 'var(--green-success)' : 'var(--yellow-warning)',
            background: val ? 'rgba(63, 185, 80, 0.14)' : 'rgba(210, 153, 34, 0.14)'
          }}
        >
          {val ? 'Packed' : 'Pending'}
        </span>
      );
    }
    if (col === 'availableBudget' || col === 'avgCostPerPersonPerDay' || col === 'costUSD' || col === 'avgCostUSD') {
      return `$${Number(val).toLocaleString()}`;
    }
    if (col === 'rating') {
      return `${val} / 5`;
    }
    return String(val);
  };

  return (
    <div className="page-fade-in">
      <div className="destinations-header">
        <h2>
          MongoDB <span className="gradient-text">Data Explorer</span>
        </h2>
        <p>
          Encapsulated collection view showing only clean, user-relevant columns and rows from{' '}
          <strong>{isMongo ? `${dbState.backendDbName || 'gopocket'} (${dbState.backendVersion || 'MongoDB'})` : 'Local Browser Cache'}</strong>.
        </p>
      </div>

      {/* MongoDB Connection Banner */}
      <div className="live-api-status-banner" style={{ maxWidth: '1240px', margin: '0 auto 1.4rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
          <div className="status-icon" style={{ width: '40px', height: '40px', fontSize: '1rem' }}>
            <i className="fa-solid fa-leaf"></i>
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <strong>MongoDB Atlas / Local Connector</strong>
              <span
                className="value-badge"
                style={{
                  color: isMongo ? 'var(--green-success)' : 'var(--yellow-warning)',
                  background: 'var(--bg-surface-subtle)',
                  padding: '0.15rem 0.55rem',
                  borderRadius: '999px',
                  fontSize: '0.72rem',
                  fontWeight: 700
                }}
              >
                {isMongo ? `CONNECTED • ${dbState.backendDbName || 'gopocket'}` : 'OFFLINE CACHE MODE'}
              </span>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Collections: <strong>{COLLECTION_CONFIGS.length}</strong> &bull; Encapsulated Projections Enabled (sensitive/internal fields hidden)
              {dbState.lastWriteAt ? ` • Last synced: ${dbState.lastWriteAt}` : ''}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={async () => {
              const health = await checkPostgresHealth();
              dispatch(dbSlice.actions.setBackendStatus(health));
              if (health.connected) {
                dispatch(toastSlice.actions.addToast({ type: 'success', text: `Connected to ${health.engine}!` }));
              } else {
                setShowConnectorGuide(true);
                dispatch(toastSlice.actions.addToast({ type: 'info', text: health.reason || 'MongoDB not connected.' }));
              }
            }}
          >
            <i className="fa-solid fa-plug"></i> Test MongoDB
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowConnectorGuide((p) => !p)}>
            <i className="fa-solid fa-book"></i> {showConnectorGuide ? 'Hide Guide' : 'Connect Guide'}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleResetSeed}>
            <i className="fa-solid fa-rotate-left"></i> Refresh Seed Data
          </button>
        </div>
      </div>

      {/* Setup Guide */}
      {showConnectorGuide && (
        <section className="glass-card" style={{ maxWidth: '1240px', margin: '0 auto 1.4rem' }}>
          <div className="card-header">
            <h3 className="card-title">
              <i className="fa-solid fa-plug-circle-bolt"></i> Connecting MongoDB (Local Terminal &amp; MongoDB Atlas + Vercel)
            </h3>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem', fontSize: '0.83rem' }}>
            <div className="tip-card">
              <div className="tip-content">
                <h5>1. Local MongoDB (Terminal)</h5>
                <p>
                  Put <code>MONGODB_URI=mongodb://127.0.0.1:27017/gopocket</code> in <code>.env.local</code>, run{' '}
                  <code>npm.cmd run db:mongo</code>, then start <code>npm.cmd run dev</code>.
                </p>
              </div>
            </div>
            <div className="tip-card">
              <div className="tip-content">
                <h5>2. MongoDB Atlas (Vercel Production)</h5>
                <p>
                  Add <code>MONGODB_URI=mongodb+srv://...</code> and <code>MONGODB_DB=gopocket</code> in Vercel &rarr;{' '}
                  <strong>Settings &rarr; Environment Variables</strong> and redeploy.
                </p>
              </div>
            </div>
            <div className="tip-card">
              <div className="tip-content">
                <h5>3. Terminal Inspection (mongosh)</h5>
                <p>
                  Run <code>mongosh mongodb://127.0.0.1:27017/gopocket</code> and execute{' '}
                  <code>db.saved_trips.find().pretty()</code>.
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="db-studio-grid" style={{ maxWidth: '1240px', margin: '0 auto' }}>
        {/* Left Sidebar: Collections */}
        <aside className="glass-card">
          <div className="card-header">
            <h3 className="card-title">
              <i className="fa-solid fa-folder-tree"></i> Collections
            </h3>
            <span className="preset-title">SELECT TO VIEW</span>
          </div>

          <div className="db-tables-list">
            {COLLECTION_CONFIGS.map((col) => {
              const isSelected = selectedCollection === col.name;
              const count = collectionCounts[col.name] ?? 0;
              return (
                <div
                  key={col.name}
                  className="db-table-card"
                  style={{
                    borderColor: isSelected ? 'var(--blue-cyan)' : undefined,
                    background: isSelected ? 'var(--bg-card-hover)' : undefined
                  }}
                  onClick={() => {
                    setActivePresetId('');
                    loadCollectionView({ collection: col.name, operation: 'find', query: {} });
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      setActivePresetId('');
                      loadCollectionView({ collection: col.name, operation: 'find', query: {} });
                    }
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                    <strong style={{ color: 'var(--blue-cyan)', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <i className={`fa-solid ${col.icon}`}></i> {col.label}
                    </strong>
                    <span className="db-row-badge">{count} docs</span>
                  </div>
                  <div className="db-cols-wrap">
                    {col.fields.map((f) => (
                      <span key={f} className="db-col-chip">
                        {COLUMN_LABELS[f] || f}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Right Panel: Encapsulated Rows & Columns Table */}
        <article className="glass-card">
          <div className="card-header">
            <h3 className="card-title">
              <i className="fa-solid fa-table"></i> Encapsulated Data View ({selectedCollection})
            </h3>
            <span className="preset-title">
              {filteredRows.length} ROW(S){execTimeMs ? ` • ${execTimeMs} MS` : ''}
            </span>
          </div>

          {/* Preset Views */}
          <div className="sql-presets-wrap" style={{ marginBottom: '0.9rem' }}>
            {MONGO_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`preset-chip ${activePresetId === p.id ? 'active' : ''}`}
                onClick={() =>
                  loadCollectionView({
                    collection: p.collection,
                    operation: p.operation,
                    query: p.query,
                    presetId: p.id
                  })
                }
              >
                <i className="fa-solid fa-bolt"></i> {p.label}
              </button>
            ))}
          </div>

          {/* Filter Bar */}
          <div className="search-input-wrap" style={{ maxWidth: '100%', marginBottom: '1rem' }}>
            <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <input
              type="text"
              aria-label="Filter displayed rows"
              className="input-control"
              placeholder={`Filter ${filteredRows.length} rows by any visible column...`}
              value={tableFilter}
              onChange={(e) => setTableFilter(e.target.value)}
            />
          </div>

          {queryError && (
            <div className="sql-error-banner" role="alert">
              <i className="fa-solid fa-circle-exclamation"></i>
              <span>{queryError}</span>
            </div>
          )}

          {loading ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
              <i className="fa-solid fa-spinner fa-spin"></i> Loading encapsulated records...
            </div>
          ) : filteredRows.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)', border: '1px dashed var(--border-glass)', borderRadius: 'var(--radius-sm)' }}>
              No records match your current filter.
            </div>
          ) : (
            <div className="sql-results-scroll">
              <table className="sql-result-table">
                <thead>
                  <tr>
                    <th>#</th>
                    {tableData.columns.map((col) => (
                      <th key={col}>{COLUMN_LABELS[col] || col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row, idx) => (
                    <tr key={idx}>
                      <td style={{ color: 'var(--text-dim)' }}>{idx + 1}</td>
                      {tableData.columns.map((col) => (
                        <td key={col}>{renderCellValue(col, row[col])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
