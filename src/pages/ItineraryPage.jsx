import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchLiveWeather, itinerarySlice, toastSlice } from '../store/slices';

export default function ItineraryPage() {
  const dispatch = useDispatch();
  const budget = useSelector((state) => state.budget);
  const daysPlan = useSelector((state) => state.itinerary.daysPlan);
  const weather = useSelector((state) => state.weather);

  const [editingDay, setEditingDay] = useState(null);
  const [titleEdit, setTitleEdit] = useState('');
  const [actEdit, setActEdit] = useState('');

  const startEdit = (dayObj) => {
    setEditingDay(dayObj.day);
    setTitleEdit(dayObj.title);
    setActEdit(dayObj.activity);
  };

  const saveEdit = (day) => {
    dispatch(
      itinerarySlice.actions.updateDayPlan({
        day,
        title: titleEdit,
        activity: actEdit
      })
    );
    dispatch(toastSlice.actions.addToast({ type: 'info', text: `Updated Day ${day} plan.` }));
    setEditingDay(null);
  };

  const handleFetchWeather = () => {
    const cleanCity = (budget.destination || '').split(',')[0].trim();
    dispatch(fetchLiveWeather(cleanCity));
  };

  const handleSyncDays = () => {
    dispatch(itinerarySlice.actions.syncDaysWithDuration(budget.days));
    dispatch(
      toastSlice.actions.addToast({
        type: 'success',
        text: `Synced itinerary to ${budget.days} days.`
      })
    );
  };

  // Use real 5-day forecast from Open-Meteo when available; otherwise show baseline projection
  const forecastStrip =
    weather.status === 'succeeded' && weather.data?.dailyForecast?.length > 0
      ? weather.data.dailyForecast.map((f) => ({
          day: f.day,
          sub: f.date,
          icon: f.icon,
          temp: `${f.tempMax}° / ${f.tempMin}°C`,
          cond: `${f.cond} (${f.precipChance}% rain)`
        }))
      : daysPlan.slice(0, 5).map((d) => ({
          day: d.day,
          sub: 'Projected',
          icon: d.weather.icon,
          temp: d.weather.temp,
          cond: d.weather.cond
        }));

  return (
    <div className="page-fade-in">
      <div className="destinations-header">
        <h2>
          Day-Wise <span className="gradient-text">Itinerary &amp; Weather</span>
        </h2>
        <p>
          Plan daily activities, sync trip days, and fetch live meteorological forecasts for{' '}
          <strong>{budget.destination}</strong>.
        </p>
      </div>

      <div className="itinerary-container">
        {/* Live REST API Weather Banner */}
        <div className="live-api-status-banner">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.2rem' }}>
              <i className="fa-solid fa-satellite-dish" style={{ color: 'var(--blue-cyan)' }}></i>
              <strong style={{ fontSize: '0.95rem' }}>Live Weather REST API Engine</strong>
              <span className="preset-title" style={{ fontSize: '0.65rem', padding: '0.1rem 0.4rem' }}>
                OPEN-METEO + AXIOS RETRY
              </span>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
              Query live satellite meteorological feeds for destination: <strong>{budget.destination}</strong>
            </p>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleFetchWeather}
            disabled={weather.status === 'loading'}
          >
            {weather.status === 'loading' ? (
              <>
                <i className="fa-solid fa-spinner fa-spin"></i> Fetching...
              </>
            ) : (
              <>
                <i className="fa-solid fa-cloud-arrow-down"></i> Sync Live Weather
              </>
            )}
          </button>
        </div>

        {/* Loading / Error / Succeeded Async States */}
        {weather.status === 'loading' && (
          <div className="glass-card" style={{ textAlign: 'center', padding: '1.5rem', marginBottom: '1.5rem' }}>
            <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: '1.8rem', color: 'var(--blue-cyan)', marginBottom: '0.5rem' }}></i>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Calling Open-Meteo REST API &amp; geocoding coordinates...
            </p>
          </div>
        )}

        {weather.status === 'failed' && (
          <div
            className="glass-card"
            role="alert"
            style={{
              borderColor: 'var(--red-danger)',
              padding: '1.25rem',
              marginBottom: '1.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '1rem',
              flexWrap: 'wrap'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <i className="fa-solid fa-circle-exclamation" style={{ color: 'var(--red-danger)', fontSize: '1.4rem' }}></i>
              <div>
                <h5 style={{ color: 'var(--red-danger)' }}>API Request Failed</h5>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>{weather.error}</p>
              </div>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleFetchWeather}>
              <i className="fa-solid fa-rotate-right"></i> Retry
            </button>
          </div>
        )}

        {weather.status === 'succeeded' && weather.data && (
          <div className="glass-card" style={{ borderColor: 'var(--green-success)', padding: '1.25rem', marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <i className={`fa-solid ${weather.data.conditionIcon}`} style={{ color: 'var(--yellow-warning)', fontSize: '1.8rem' }}></i>
                <div>
                  <h4 style={{ color: 'var(--text-main)', fontSize: '1.1rem' }}>
                    Live Weather: {weather.data.city}
                    {weather.data.country ? `, ${weather.data.country}` : ''} &bull; {weather.data.conditionLabel}
                  </h4>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                    Last synced at {weather.data.fetchedAt} via Open-Meteo REST API
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '1.5rem' }}>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>TEMPERATURE</span>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--pink-light)' }}>
                    {weather.data.currentTemp}&deg;C
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>HUMIDITY</span>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--blue-cyan)' }}>
                    {weather.data.humidity}%
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>WIND</span>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--yellow-warning)' }}>
                    {weather.data.windSpeed} km/h
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <h4 style={{ fontSize: '1rem', color: 'var(--blue-cyan)', marginBottom: '0.85rem' }}>
          <i className="fa-solid fa-cloud-sun-rain"></i> 5-Day Weather Forecast Strip{' '}
          {weather.status === 'succeeded' ? '(Live API)' : '(Estimated)'}
        </h4>
        <div className="weather-forecast-strip">
          {forecastStrip.map((w) => (
            <div key={w.day} className="weather-card">
              <div className="weather-day">
                Day {w.day} &bull; {w.sub}
              </div>
              <div className="weather-icon">
                <i className={`fa-solid ${w.icon}`}></i>
              </div>
              <div className="weather-temp">{w.temp}</div>
              <div className="weather-condition">{w.cond}</div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.6rem' }}>
          <h4 style={{ fontSize: '1rem', color: 'var(--pink-light)' }}>
            <i className="fa-solid fa-list-ol"></i> Activity Schedule ({daysPlan.length} Days)
          </h4>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleSyncDays}>
              <i className="fa-solid fa-arrows-left-right"></i> Match {budget.days}-Day Trip
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                dispatch(itinerarySlice.actions.addDayPlan());
                dispatch(toastSlice.actions.addToast({ type: 'success', text: 'Added new itinerary day.' }));
              }}
            >
              <i className="fa-solid fa-plus"></i> Add Day
            </button>
          </div>
        </div>

        {daysPlan.map((d) => (
          <div key={d.day} className="itinerary-day-row">
            <div className="itinerary-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span className="itinerary-day-badge">Day {d.day}</span>
                <strong style={{ fontSize: '1.05rem', color: 'var(--text-main)' }}>{d.title}</strong>
              </div>
              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => startEdit(d)}>
                  <i className="fa-solid fa-pencil"></i> Edit
                </button>
                {daysPlan.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      dispatch(itinerarySlice.actions.deleteDayPlan(d.day));
                      dispatch(toastSlice.actions.addToast({ type: 'info', text: `Removed Day ${d.day}` }));
                    }}
                    aria-label={`Delete Day ${d.day}`}
                  >
                    <i className="fa-solid fa-trash-can"></i>
                  </button>
                )}
              </div>
            </div>

            {editingDay === d.day ? (
              <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <input
                  type="text"
                  className="input-control"
                  value={titleEdit}
                  onChange={(e) => setTitleEdit(e.target.value)}
                />
                <textarea
                  className="input-control"
                  rows="2"
                  value={actEdit}
                  onChange={(e) => setActEdit(e.target.value)}
                ></textarea>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => saveEdit(d.day)}>
                    Save Day {d.day}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingDay(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: '1.45' }}>{d.activity}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
