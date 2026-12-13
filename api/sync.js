import { connectMongo, getMongoUri, readMongoSnapshot, writeMongoSnapshot } from './_mongo.js';
import { ACTIVE_WORKSPACE_TRIP_ID, ensurePostgresReady } from './_db.js';

export default async function handler(req, res) {
  // 1. MongoDB Primary Handler
  if (getMongoUri()) {
    try {
      const { db } = await connectMongo();
      if (req.method === 'GET') {
        const snapshot = await readMongoSnapshot(db);
        return res.status(200).json({
          engine: 'MongoDB',
          hasData: Boolean(snapshot.activeBudget || snapshot.destinations.length > 0),
          snapshot
        });
      }
      if (req.method === 'POST') {
        const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
        await writeMongoSnapshot(db, payload);
        return res.status(200).json({ ok: true, engine: 'MongoDB', syncedAt: new Date().toISOString() });
      }
      res.setHeader('Allow', 'GET, POST');
      return res.status(405).json({ error: 'Method not allowed' });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  // 2. PostgreSQL Secondary Handler
  let pool;
  try {
    pool = await ensurePostgresReady();
  } catch (err) {
    return res.status(503).json({ error: 'Database connection failed', detail: err.message });
  }

  if (!pool) {
    return res.status(503).json({ error: 'MONGODB_URI or POSTGRES_URL not configured' });
  }

  if (req.method === 'GET') {
    try {
      const activeRes = await pool.query('SELECT * FROM saved_trips WHERE id = $1 LIMIT 1', [
        ACTIVE_WORKSPACE_TRIP_ID
      ]);
      const activeRow = activeRes.rows[0];
      const activeBudget = activeRow
        ? {
            tripName: activeRow.trip_name,
            destination: activeRow.destination,
            adults: Number(activeRow.adults),
            children: Number(activeRow.children),
            days: Number(activeRow.days),
            availableBudget: Number(activeRow.available_budget_usd),
            transportType: activeRow.transport_type,
            hotelCategory: activeRow.hotel_category,
            foodDailyPerPerson: Number(activeRow.food_daily_usd),
            sightseeing: Number(activeRow.sightseeing_usd),
            shopping: Number(activeRow.shopping_usd),
            emergency: Number(activeRow.emergency_usd),
            activePreset: 'custom'
          }
        : null;

      const activeExpRes = await pool.query(
        'SELECT id, name, cost_usd, icon FROM custom_expenses WHERE trip_id = $1',
        [ACTIVE_WORKSPACE_TRIP_ID]
      );
      const destRes = await pool.query('SELECT * FROM destinations ORDER BY is_custom DESC, id ASC');
      const itinRes = await pool.query('SELECT * FROM itinerary_days ORDER BY day_number ASC');
      const chkRes = await pool.query('SELECT * FROM checklist_items ORDER BY id ASC');
      const tripsRes = await pool.query(
        'SELECT * FROM saved_trips WHERE is_active_workspace = FALSE ORDER BY created_at DESC'
      );

      const savedTrips = [];
      for (const t of tripsRes.rows) {
        const exRes = await pool.query(
          'SELECT id, name, cost_usd, icon FROM custom_expenses WHERE trip_id = $1',
          [t.id]
        );
        savedTrips.push({
          id: t.id,
          createdAt: t.created_at,
          notes: t.notes || '',
          budget: {
            tripName: t.trip_name,
            destination: t.destination,
            adults: Number(t.adults),
            children: Number(t.children),
            days: Number(t.days),
            availableBudget: Number(t.available_budget_usd),
            transportType: t.transport_type,
            hotelCategory: t.hotel_category,
            foodDailyPerPerson: Number(t.food_daily_usd),
            sightseeing: Number(t.sightseeing_usd),
            shopping: Number(t.shopping_usd),
            emergency: Number(t.emergency_usd)
          },
          customExpenses: exRes.rows.map((ex) => ({
            id: ex.id,
            name: ex.name,
            costUSD: Number(ex.cost_usd),
            icon: ex.icon || 'fa-tag'
          }))
        });
      }

      const usersRes = await pool.query('SELECT name, email, password_hash AS password FROM users ORDER BY id ASC');
      const currRes = await pool.query(
        'SELECT setting_value FROM app_settings WHERE setting_key = $1 LIMIT 1',
        ['selected_currency']
      );

      return res.status(200).json({
        engine: 'PostgreSQL',
        hasData: Boolean(activeBudget || destRes.rows.length > 0 || savedTrips.length > 0),
        snapshot: {
          activeBudget,
          activeExpenses: activeExpRes.rows.map((r) => ({
            id: r.id,
            name: r.name,
            costUSD: Number(r.cost_usd),
            icon: r.icon || 'fa-tag'
          })),
          destinations: destRes.rows.map((d) => ({
            id: d.id,
            name: d.name,
            country: d.country,
            category: d.category,
            badge: d.badge,
            tagline: d.tagline,
            avgCostPerPersonPerDay: Number(d.avg_cost_usd),
            recommendedDays: Number(d.recommended_days),
            rating: Number(d.rating),
            image: d.image_url,
            highlights: Array.isArray(d.highlights_json) ? d.highlights_json : [],
            description: d.description,
            visaReq: d.visa_req,
            savingTip: d.saving_tip
          })),
          itinerary: itinRes.rows.map((r) => ({
            day: Number(r.day_number),
            title: r.title,
            activity: r.activity,
            weather: {
              temp: r.weather_temp || '28°C',
              icon: r.weather_icon || 'fa-sun',
              cond: r.weather_cond || 'Clear & Sunny'
            }
          })),
          checklist: chkRes.rows.map((r) => ({
            id: r.id,
            category: r.category,
            text: r.item_text,
            done: Boolean(r.is_done)
          })),
          savedTrips,
          users: usersRes.rows,
          selectedCurrency: currRes.rows[0]?.setting_value || null
        }
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'POST') {
    const client = await pool.connect();
    try {
      const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      await client.query('BEGIN');

      if (payload.activeBudget) {
        const b = payload.activeBudget;
        await client.query(
          `INSERT INTO saved_trips (
            id, trip_name, destination, adults, children, days, available_budget_usd,
            transport_type, hotel_category, food_daily_usd, sightseeing_usd, shopping_usd,
            emergency_usd, notes, is_active_workspace
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'Active Planner Workspace',TRUE)
          ON CONFLICT (id) DO UPDATE SET
            trip_name = EXCLUDED.trip_name, destination = EXCLUDED.destination,
            adults = EXCLUDED.adults, children = EXCLUDED.children, days = EXCLUDED.days,
            available_budget_usd = EXCLUDED.available_budget_usd, transport_type = EXCLUDED.transport_type,
            hotel_category = EXCLUDED.hotel_category, food_daily_usd = EXCLUDED.food_daily_usd,
            sightseeing_usd = EXCLUDED.sightseeing_usd, shopping_usd = EXCLUDED.shopping_usd,
            emergency_usd = EXCLUDED.emergency_usd`,
          [
            ACTIVE_WORKSPACE_TRIP_ID,
            b.tripName || 'My Family Trip',
            b.destination || 'Goa, India',
            Math.max(1, Number(b.adults) || 1),
            Math.max(0, Number(b.children) || 0),
            Math.max(1, Number(b.days) || 1),
            Math.max(0, Number(b.availableBudget) || 0),
            b.transportType || 'flight',
            b.hotelCategory || 'midrange',
            Math.max(0, Number(b.foodDailyPerPerson) || 0),
            Math.max(0, Number(b.sightseeing) || 0),
            Math.max(0, Number(b.shopping) || 0),
            Math.max(0, Number(b.emergency) || 0)
          ]
        );
      }

      if (Array.isArray(payload.activeExpenses)) {
        await client.query('DELETE FROM custom_expenses WHERE trip_id = $1', [ACTIVE_WORKSPACE_TRIP_ID]);
        for (const ce of payload.activeExpenses) {
          await client.query(
            `INSERT INTO custom_expenses (id, trip_id, name, cost_usd, icon)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, cost_usd = EXCLUDED.cost_usd`,
            [ce.id, ACTIVE_WORKSPACE_TRIP_ID, ce.name, Math.max(0.01, Number(ce.costUSD) || 1), ce.icon || 'fa-tag']
          );
        }
      }

      if (Array.isArray(payload.destinations)) {
        await client.query('DELETE FROM destinations');
        for (const d of payload.destinations) {
          await client.query(
            `INSERT INTO destinations (
              id, name, country, category, badge, tagline, avg_cost_usd, recommended_days,
              rating, image_url, highlights_json, description, visa_req, saving_tip, is_custom
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14,$15)`,
            [
              d.id,
              d.name,
              d.country || 'Custom',
              d.category || 'Beach',
              d.badge || '',
              d.tagline || '',
              Math.max(0, Number(d.avgCostPerPersonPerDay) || 0),
              Math.max(1, Number(d.recommendedDays) || 5),
              Math.min(5, Math.max(0, Number(d.rating) || 4.5)),
              d.image || '',
              JSON.stringify(d.highlights || []),
              d.description || '',
              d.visaReq || '',
              d.savingTip || '',
              Boolean(d.id?.startsWith('dest-custom-'))
            ]
          );
        }
      }

      if (Array.isArray(payload.itinerary)) {
        await client.query('DELETE FROM itinerary_days');
        for (const day of payload.itinerary) {
          await client.query(
            `INSERT INTO itinerary_days (day_number, title, activity, weather_temp, weather_icon, weather_cond)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [
              day.day,
              day.title,
              day.activity,
              day.weather?.temp || '28°C',
              day.weather?.icon || 'fa-sun',
              day.weather?.cond || 'Clear & Sunny'
            ]
          );
        }
      }

      if (Array.isArray(payload.checklist)) {
        await client.query('DELETE FROM checklist_items');
        for (const item of payload.checklist) {
          await client.query(
            'INSERT INTO checklist_items (id, category, item_text, is_done) VALUES ($1, $2, $3, $4)',
            [item.id, item.category, item.text, Boolean(item.done)]
          );
        }
      }

      if (Array.isArray(payload.savedTrips)) {
        await client.query('DELETE FROM saved_trips WHERE is_active_workspace = FALSE');
        for (const t of payload.savedTrips) {
          const b = t.budget;
          await client.query(
            `INSERT INTO saved_trips (
              id, trip_name, destination, adults, children, days, available_budget_usd,
              transport_type, hotel_category, food_daily_usd, sightseeing_usd, shopping_usd,
              emergency_usd, notes, is_active_workspace, created_at
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,FALSE,$15)`,
            [
              t.id,
              b.tripName,
              b.destination,
              Math.max(1, Number(b.adults) || 1),
              Math.max(0, Number(b.children) || 0),
              Math.max(1, Number(b.days) || 1),
              Math.max(0, Number(b.availableBudget) || 0),
              b.transportType || 'flight',
              b.hotelCategory || 'midrange',
              Math.max(0, Number(b.foodDailyPerPerson) || 0),
              Math.max(0, Number(b.sightseeing) || 0),
              Math.max(0, Number(b.shopping) || 0),
              Math.max(0, Number(b.emergency) || 0),
              t.notes || '',
              t.createdAt || new Date().toISOString()
            ]
          );
          for (const ex of t.customExpenses || []) {
            const rawId = String(ex.id || 'ex');
            const exId = rawId.startsWith(`${t.id}-`) ? rawId : `${t.id}-${rawId}`;
            await client.query(
              'INSERT INTO custom_expenses (id, trip_id, name, cost_usd, icon) VALUES ($1, $2, $3, $4, $5)',
              [exId, t.id, ex.name, Math.max(0.01, Number(ex.costUSD) || 1), ex.icon || 'fa-tag']
            );
          }
        }
      }

      if (payload.registerUser) {
        const u = payload.registerUser;
        await client.query(
          'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING',
          [u.name, u.email, u.password]
        );
      }

      if (payload.selectedCurrency) {
        await client.query(
          `INSERT INTO app_settings (setting_key, setting_value, updated_at)
           VALUES ('selected_currency', $1, NOW())
           ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value, updated_at = NOW()`,
          [payload.selectedCurrency]
        );
      }

      await client.query('COMMIT');
      return res.status(200).json({ ok: true, engine: 'PostgreSQL', syncedAt: new Date().toISOString() });
    } catch (err) {
      await client.query('ROLLBACK');
      return res.status(500).json({ error: err.message });
    } finally {
      client.release();
    }
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ error: 'Method not allowed' });
}
