import { connectMongo, getMongoUri } from './_mongo.js';
import { ensurePostgresReady } from './_db.js';

export default async function handler(req, res) {
  if (getMongoUri()) {
    try {
      const { db } = await connectMongo();
      if (req.method === 'GET') {
        const trips = await db.collection('saved_trips').find({ is_active_workspace: false }).toArray();
        return res.status(200).json({ engine: 'MongoDB', trips });
      }
      if (req.method === 'POST') {
        const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
        const id = body.id || `trip-${Date.now()}`;
        const doc = { _id: id, id, ...(body.budget || body), notes: body.notes || '', is_active_workspace: false, createdAt: new Date().toISOString() };
        await db.collection('saved_trips').insertOne(doc);
        return res.status(201).json({ ok: true, engine: 'MongoDB', id });
      }
      if (req.method === 'DELETE') {
        const id = req.query?.id;
        if (!id) return res.status(400).json({ error: 'Missing trip id' });
        await db.collection('saved_trips').deleteOne({ _id: id, is_active_workspace: false });
        await db.collection('custom_expenses').deleteMany({ trip_id: id });
        return res.status(200).json({ ok: true, engine: 'MongoDB' });
      }
      res.setHeader('Allow', 'GET, POST, DELETE');
      return res.status(405).json({ error: 'Method not allowed' });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  let pool;
  try {
    pool = await ensurePostgresReady();
  } catch (err) {
    return res.status(503).json({ error: 'Database connection failed', detail: err.message });
  }

  if (!pool) {
    return res.status(503).json({ error: 'MONGODB_URI or POSTGRES_URL not configured' });
  }

  try {
    if (req.method === 'GET') {
      const { rows } = await pool.query('SELECT * FROM v_trip_budget_summary ORDER BY available_budget_usd DESC');
      return res.status(200).json({ engine: 'PostgreSQL', trips: rows });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const id = body.id || `trip-${Date.now()}`;
      const b = body.budget || body;
      await pool.query(
        `INSERT INTO saved_trips (
          id, trip_name, destination, adults, children, days, available_budget_usd,
          transport_type, hotel_category, food_daily_usd, sightseeing_usd, shopping_usd,
          emergency_usd, notes, is_active_workspace
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,FALSE)`,
        [
          id,
          b.tripName || 'Saved Trip',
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
          Math.max(0, Number(b.emergency) || 0),
          body.notes || ''
        ]
      );
      return res.status(201).json({ ok: true, engine: 'PostgreSQL', id });
    }
    if (req.method === 'DELETE') {
      const id = req.query?.id;
      if (!id) return res.status(400).json({ error: 'Missing trip id' });
      await pool.query('DELETE FROM saved_trips WHERE id = $1 AND is_active_workspace = FALSE', [id]);
      return res.status(200).json({ ok: true, engine: 'PostgreSQL' });
    }
    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
