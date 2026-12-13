import { connectMongo, getMongoUri } from './_mongo.js';

const ALLOWED_COLLECTIONS = new Set([
  'users',
  'destinations',
  'saved_trips',
  'custom_expenses',
  'itinerary_days',
  'checklist_items',
  'app_settings'
]);

/**
 * Encapsulated projections per collection: hides internal/sensitive fields
 * (_id, passwordHash, is_active_workspace, image URLs, raw arrays) so only
 * user-relevant fields are transmitted and displayed.
 */
const ENCAPSULATED_PROJECTIONS = {
  saved_trips: {
    _id: 0,
    tripName: 1,
    destination: 1,
    adults: 1,
    children: 1,
    days: 1,
    availableBudget: 1,
    transportType: 1,
    hotelCategory: 1,
    notes: 1
  },
  destinations: {
    _id: 0,
    name: 1,
    country: 1,
    category: 1,
    badge: 1,
    avgCostPerPersonPerDay: 1,
    recommendedDays: 1,
    rating: 1
  },
  custom_expenses: {
    _id: 0,
    trip_id: 1,
    name: 1,
    costUSD: 1
  },
  itinerary_days: {
    _id: 0,
    day: 1,
    title: 1,
    activity: 1
  },
  checklist_items: {
    _id: 0,
    category: 1,
    text: 1,
    done: 1
  },
  users: {
    _id: 0,
    name: 1,
    email: 1,
    createdAt: 1
  },
  app_settings: {
    _id: 0,
    setting_value: 1,
    updatedAt: 1
  }
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!getMongoUri()) {
    return res.status(503).json({ error: 'MONGODB_URI not configured' });
  }

  try {
    const { db } = await connectMongo();
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const {
      collection,
      operation = 'find',
      filter = {},
      pipeline = [],
      projection = null,
      limit = 50
    } = body;

    if (!ALLOWED_COLLECTIONS.has(collection)) {
      return res.status(400).json({ error: `Unknown collection "${collection}".` });
    }

    const col = db.collection(collection);
    const effectiveFilter =
      collection === 'saved_trips' && Object.keys(filter || {}).length === 0
        ? { is_active_workspace: false }
        : filter || {};

    if (operation === 'find') {
      const effectiveProj = projection || ENCAPSULATED_PROJECTIONS[collection] || { _id: 0 };
      const docs = await col
        .find(effectiveFilter, { projection: effectiveProj })
        .limit(Math.min(100, Number(limit) || 50))
        .toArray();

      const columns = docs.length > 0 ? Object.keys(docs[0]) : Object.keys(effectiveProj).filter((k) => effectiveProj[k] === 1);
      return res.status(200).json({
        operation,
        collection,
        count: docs.length,
        columns,
        documents: docs
      });
    }

    if (operation === 'aggregate') {
      const docs = await col.aggregate(Array.isArray(pipeline) ? pipeline : []).toArray();
      const columns = docs.length > 0 ? Object.keys(docs[0]) : [];
      return res.status(200).json({
        operation,
        collection,
        count: docs.length,
        columns,
        documents: docs
      });
    }

    return res.status(400).json({ error: `Unsupported operation "${operation}".` });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}
