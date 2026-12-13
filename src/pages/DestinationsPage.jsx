import { useState, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import confetti from 'canvas-confetti';
import {
  budgetSlice,
  destinationsSlice,
  selectBudgetMetrics,
  toastSlice,
  uiSlice
} from '../store/slices';
import { FALLBACK_DEST_IMAGE } from '../data/travelData';
import { useDebounce } from '../hooks/useTravelHooks';
import { formatCurrency, toUsdBaseline } from '../utils/budgetCalculations';
import { FormField } from '../components/ui/ReusableUI';

export default function DestinationsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const budget = useSelector((state) => state.budget);
  const metrics = useSelector(selectBudgetMetrics);
  const currency = useSelector((state) => state.currency.selected);
  const liveRates = useSelector((state) => state.currency.rates);
  const destinations = useSelector((state) => state.destinations.list);
  const activeFilter = useSelector((state) => state.destinations.filter);
  const searchQuery = useSelector((state) => state.destinations.searchQuery);
  const sortBy = useSelector((state) => state.destinations.sortBy);
  const currentPage = useSelector((state) => state.destinations.currentPage);
  const itemsPerPage = useSelector((state) => state.destinations.itemsPerPage);

  const debouncedSearch = useDebounce(searchQuery, 250);

  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Beach');
  const [tagline, setTagline] = useState('');
  const [costPerDay, setCostPerDay] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [savingTip, setSavingTip] = useState('');
  const [formErrors, setFormErrors] = useState({});

  const filterCategories = ['all', 'Beach', 'Mountain', 'Cultural', 'Nature', 'Luxury'];

  const handleApplyDestination = (dest) => {
    dispatch(budgetSlice.actions.updateField({ field: 'destination', value: dest.name }));
    if (dest.recommendedDays) {
      dispatch(budgetSlice.actions.updateField({ field: 'days', value: dest.recommendedDays }));
    }
    dispatch(
      toastSlice.actions.addToast({
        type: 'success',
        text: `Applied ${dest.name} (${dest.recommendedDays || budget.days} days) to Planner!`
      })
    );
    navigate('/');
  };

  const handleCreateDestination = (e) => {
    e.preventDefault();
    const errs = {};
    if (name.trim().length < 2) errs.name = 'Enter a destination name (min 2 characters).';
    if ((parseFloat(costPerDay) || 0) <= 0) errs.costPerDay = 'Enter a positive daily cost.';
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }
    setFormErrors({});

    const normalizedCost = toUsdBaseline(parseFloat(costPerDay), currency, liveRates);

    const newDest = {
      id: `dest-custom-${Date.now()}`,
      name: name.trim(),
      country: 'Custom',
      category,
      badge: 'Custom Destination',
      tagline: tagline.trim() || 'Exciting user-added family getaway destination.',
      avgCostPerPersonPerDay: Math.max(10, Math.round(normalizedCost)),
      recommendedDays: 5,
      rating: 5.0,
      image:
        imageUrl.trim() ||
        'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=800&q=80',
      highlights: ['Custom Family Excursion', 'Top Local Attractions', 'Scenic Spots'],
      description: tagline.trim() || 'A custom destination configured directly in GoPocket.',
      visaReq: 'Standard ID & Tour Permits Required',
      savingTip: savingTip.trim() || 'Book family passes and stays early for seasonal discounts.'
    };

    dispatch(destinationsSlice.actions.addDestination(newDest));
    dispatch(toastSlice.actions.addToast({ type: 'success', text: `Created destination card: ${name}` }));
    setName('');
    setTagline('');
    setCostPerDay('');
    setImageUrl('');
    setSavingTip('');
    setShowAddForm(false);

    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#00f0ff', '#ff2a85']
      });
    } catch {
      // Ignore in tests
    }
  };

  const processedDestinations = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    const result = destinations.filter((dest) => {
      const matchCat = activeFilter === 'all' || dest.category.toLowerCase() === activeFilter.toLowerCase();
      const matchSearch =
        query === '' ||
        dest.name.toLowerCase().includes(query) ||
        dest.country.toLowerCase().includes(query) ||
        dest.tagline.toLowerCase().includes(query);
      return matchCat && matchSearch;
    });

    if (sortBy === 'price-asc') {
      result.sort((a, b) => a.avgCostPerPersonPerDay - b.avgCostPerPersonPerDay);
    } else if (sortBy === 'price-desc') {
      result.sort((a, b) => b.avgCostPerPersonPerDay - a.avgCostPerPersonPerDay);
    } else if (sortBy === 'rating') {
      result.sort((a, b) => b.rating - a.rating);
    }

    return result;
  }, [destinations, activeFilter, debouncedSearch, sortBy]);

  const totalPages = Math.ceil(processedDestinations.length / itemsPerPage) || 1;
  const paginatedDestinations = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return processedDestinations.slice(startIndex, startIndex + itemsPerPage);
  }, [processedDestinations, currentPage, itemsPerPage]);

  return (
    <div className="page-fade-in">
      <div className="destinations-header">
        <h2>
          Recommended <span className="gradient-text">Top Family Destinations</span>
        </h2>
        <p>
          Explore {destinations.length} domestic &amp; international getaways filtered live for your{' '}
          <strong>{metrics.totalPeople}-person</strong> family budget ({formatCurrency(budget.availableBudget, currency, liveRates)}).
        </p>

        <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'center', gap: '0.8rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowAddForm(!showAddForm)}
          >
            <i className={`fa-solid ${showAddForm ? 'fa-xmark' : 'fa-plus'}`}></i>{' '}
            {showAddForm ? 'Close Form' : 'Add Custom Destination'}
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => dispatch(uiSlice.actions.openReceiptModal())}
          >
            <i className="fa-solid fa-passport"></i> View Tourist Pass &amp; Visa
          </button>
        </div>

        {showAddForm && (
          <form
            className="glass-card"
            onSubmit={handleCreateDestination}
            style={{ maxWidth: '620px', margin: '1.5rem auto 0', textAlign: 'left' }}
            noValidate
          >
            <h3 style={{ fontSize: '1.1rem', marginBottom: '0.9rem', color: 'var(--pink-light)' }}>
              <i className="fa-solid fa-map-location-dot"></i> Add New Custom Destination
            </h3>
            <FormField id="dest-name" label="Destination Name" error={formErrors.name}>
              <input
                id="dest-name"
                type="text"
                className="input-control"
                placeholder="e.g. Kasol Valley, Jaisalmer Desert"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </FormField>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <FormField id="dest-cat" label="Category">
                <select
                  id="dest-cat"
                  className="select-control"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="Beach">Beach</option>
                  <option value="Mountain">Mountain</option>
                  <option value="Cultural">Cultural</option>
                  <option value="Nature">Nature</option>
                  <option value="Luxury">Luxury</option>
                </select>
              </FormField>
              <FormField
                id="dest-cost"
                label={`Avg Cost / Person / Day (${currency})`}
                error={formErrors.costPerDay}
              >
                <input
                  id="dest-cost"
                  type="number"
                  className="input-control"
                  placeholder={`e.g. ${currency === 'INR' ? '4000' : '75'}`}
                  value={costPerDay}
                  onChange={(e) => setCostPerDay(e.target.value)}
                />
              </FormField>
            </div>
            <FormField id="dest-tagline" label="Short Tagline">
              <input
                id="dest-tagline"
                type="text"
                className="input-control"
                placeholder="e.g. Golden sand dunes, starry nights, and desert safaris"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
              />
            </FormField>
            <FormField id="dest-tip" label="Smart Money-Saving Tip (Optional)">
              <input
                id="dest-tip"
                type="text"
                className="input-control"
                placeholder="e.g. Book desert camps directly with local hosts"
                value={savingTip}
                onChange={(e) => setSavingTip(e.target.value)}
              />
            </FormField>
            <FormField id="dest-img" label="Image URL (Optional)">
              <input
                id="dest-img"
                type="url"
                className="input-control"
                placeholder="https://images.unsplash.com/..."
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
              />
            </FormField>
            <button type="submit" className="btn btn-primary">
              <i className="fa-solid fa-circle-plus"></i> Save Destination Card
            </button>
          </form>
        )}
      </div>

      {/* Search, Filter & Sort Toolbar */}
      <div className="destinations-toolbar">
        <div className="search-input-wrap">
          <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <input
            type="text"
            aria-label="Search destinations"
            className="input-control"
            placeholder="Search Kashmir, Himachal, Kerala, Dubai, USA..."
            value={searchQuery}
            onChange={(e) => dispatch(destinationsSlice.actions.setSearchQuery(e.target.value))}
          />
        </div>

        <div className="filter-bar" style={{ margin: 0 }}>
          {filterCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`filter-btn ${activeFilter.toLowerCase() === cat.toLowerCase() ? 'active' : ''}`}
              onClick={() => dispatch(destinationsSlice.actions.setFilter(cat))}
            >
              {cat === 'all' ? 'All Places' : cat}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <label htmlFor="dest-sort" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Sort:
          </label>
          <select
            id="dest-sort"
            className="select-control"
            style={{ width: 'auto', padding: '0.4rem 0.8rem', fontSize: '0.82rem' }}
            value={sortBy}
            onChange={(e) => dispatch(destinationsSlice.actions.setSortBy(e.target.value))}
          >
            <option value="featured">Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
          </select>
        </div>
      </div>

      {/* Empty Search State */}
      {paginatedDestinations.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
          <i className="fa-solid fa-compass" style={{ fontSize: '2.5rem', color: 'var(--pink-light)', marginBottom: '0.8rem' }}></i>
          <h3>No Destinations Match Your Filter</h3>
          <p style={{ color: 'var(--text-muted)', margin: '0.5rem 0 1.25rem' }}>
            Try adjusting your search keywords or category filter.
          </p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => dispatch(destinationsSlice.actions.resetFilters())}
          >
            <i className="fa-solid fa-rotate-left"></i> Reset Filters
          </button>
        </div>
      ) : (
        <div className="destinations-grid">
          {paginatedDestinations.map((d) => {
            const estTotalUSD = d.avgCostPerPersonPerDay * metrics.totalPeople * (budget.days || 5);
            const fitsBudget = (budget.availableBudget || 0) >= estTotalUSD;
            const isCustom = d.id.startsWith('dest-custom-');

            return (
              <div key={d.id} className="destination-card">
                <div className="dest-image-container">
                  <img
                    src={d.image}
                    alt={d.name}
                    className="dest-image"
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = FALLBACK_DEST_IMAGE;
                    }}
                  />
                  <span className="dest-badge">{d.badge}</span>
                  <span
                    className="dest-match-tag"
                    style={{ background: fitsBudget ? 'var(--green-success)' : 'var(--pink-primary)', color: fitsBudget ? '#051510' : '#fff' }}
                  >
                    {fitsBudget ? '✓ Budget Match' : 'Stretch Budget'}
                  </span>
                </div>
                <div className="dest-body">
                  <div className="dest-title-row">
                    <h3 className="dest-name">{d.name}</h3>
                    <span className="dest-rating">
                      <i className="fa-solid fa-star" aria-hidden="true"></i> {d.rating}
                    </span>
                  </div>
                  <p className="dest-tagline">{d.tagline}</p>
                  <ul className="dest-highlights">
                    {d.highlights.map((h, i) => (
                      <li key={i}>
                        <i className="fa-solid fa-check" aria-hidden="true"></i> {h}
                      </li>
                    ))}
                  </ul>
                  {d.savingTip && (
                    <div className="dest-saving-tip">
                      <i className="fa-solid fa-lightbulb" aria-hidden="true"></i>
                      <span>{d.savingTip}</span>
                    </div>
                  )}
                  <div className="dest-footer">
                    <div className="dest-cost-est">
                      Avg / day: <span>{formatCurrency(d.avgCostPerPersonPerDay, currency, liveRates)}</span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      {isCustom && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          title="Delete custom destination"
                          onClick={() => {
                            dispatch(destinationsSlice.actions.deleteDestination(d.id));
                            dispatch(toastSlice.actions.addToast({ type: 'info', text: `Deleted ${d.name}` }));
                          }}
                        >
                          <i className="fa-solid fa-trash-can"></i>
                        </button>
                      )}
                      <Link to={`/destinations/${d.id}`} className="btn btn-outline btn-sm" title="View Details">
                        <i className="fa-solid fa-eye"></i> Info
                      </Link>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleApplyDestination(d)}
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="pagination-bar" role="navigation" aria-label="Destinations Pagination">
          <button
            type="button"
            className="page-btn"
            onClick={() => dispatch(destinationsSlice.actions.setCurrentPage(Math.max(1, currentPage - 1)))}
            disabled={currentPage === 1}
            aria-label="Previous page"
          >
            <i className="fa-solid fa-chevron-left"></i>
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
            <button
              key={page}
              type="button"
              className={`page-btn ${page === currentPage ? 'active' : ''}`}
              onClick={() => dispatch(destinationsSlice.actions.setCurrentPage(page))}
            >
              {page}
            </button>
          ))}

          <button
            type="button"
            className="page-btn"
            onClick={() => dispatch(destinationsSlice.actions.setCurrentPage(Math.min(totalPages, currentPage + 1)))}
            disabled={currentPage === totalPages}
            aria-label="Next page"
          >
            <i className="fa-solid fa-chevron-right"></i>
          </button>
        </div>
      )}
    </div>
  );
}
