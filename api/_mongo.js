import { MongoClient } from 'mongodb';
import {
  DEFAULT_CHECKLIST,
  INITIAL_DESTINATIONS,
  INITIAL_ITINERARY,
  PRESETS
} from '../src/data/travelData.js';

export const ACTIVE_WORKSPACE_TRIP_ID = 'ACTIVE_PLANNER';

export function getMongoUri() {
  return process.env.MONGODB_URI || process.env.MONGO_URL || '';
}

export function getMongoDbName() {
  return process.env.MONGODB_DB || 'gopocket';
}

export async function connectMongo() {
  const uri = getMongoUri();
  if (!uri) return null;

  if (!globalThis.__gopocketMongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 4000
    });
    globalThis.__gopocketMongoClientPromise = client.connect();
  }

  const client = await globalThis.__gopocketMongoClientPromise;
  const db = client.db(getMongoDbName());

  if (!globalThis.__gopocketMongoSeeded) {
    await ensureMongoIndexesAndSeed(db);
    globalThis.__gopocketMongoSeeded = true;
  }

  return { client, db };
}

export async function ensureMongoIndexesAndSeed(db) {
  await Promise.all([
    db.collection('users').createIndex({ email: 1 }, { unique: true }),
    db.collection('destinations').createIndex({ category: 1 }),
    db.collection('saved_trips').createIndex({ is_active_workspace: 1 }),
    db.collection('custom_expenses').createIndex({ trip_id: 1 }),
    db.collection('itinerary_days').createIndex({ day_number: 1 }, { unique: true }),
    db.collection('checklist_items').createIndex({ category: 1 })
  ]);

  const tripCount = await db.collection('saved_trips').countDocuments();
  if (tripCount === 0) {
    const b = PRESETS.beach;
    const k = PRESETS.kashmir;
    await db.collection('saved_trips').insertMany([
      {
        _id: ACTIVE_WORKSPACE_TRIP_ID,
        id: ACTIVE_WORKSPACE_TRIP_ID,
        tripName: b.tripName,
        destination: b.destination,
        adults: b.adults,
        children: b.children,
        days: b.days,
        availableBudget: b.availableBudget,
        transportType: b.transportType,
        hotelCategory: b.hotelCategory,
        foodDailyPerPerson: b.foodDailyPerPerson,
        sightseeing: b.sightseeing,
        shopping: b.shopping,
        emergency: b.emergency,
        notes: 'Active Planner Workspace',
        is_active_workspace: true,
        createdAt: new Date().toISOString()
      },
      {
        _id: 'trip-seed-1',
        id: 'trip-seed-1',
        notes: 'Summer family coastal vacation with kids',
        is_active_workspace: false,
        createdAt: '2026-06-15T10:00:00.000Z',
        ...b
      },
      {
        _id: 'trip-seed-2',
        id: 'trip-seed-2',
        notes: 'Winter snow gondola & houseboat experience',
        is_active_workspace: false,
        createdAt: '2026-07-02T14:30:00.000Z',
        ...k
      }
    ]);

    await db.collection('custom_expenses').insertMany([
      { _id: 'ce-1', id: 'ce-1', trip_id: ACTIVE_WORKSPACE_TRIP_ID, name: 'Visa & Entry Permits', costUSD: 80, icon: 'fa-passport' },
      { _id: 'ce-2', id: 'ce-2', trip_id: ACTIVE_WORKSPACE_TRIP_ID, name: 'Family Photography Session', costUSD: 60, icon: 'fa-camera' },
      { _id: 'trip-seed-1-ce-seed-1', id: 'ce-seed-1', trip_id: 'trip-seed-1', name: 'Water Sports Package', costUSD: 120, icon: 'fa-water' },
      { _id: 'trip-seed-2-ce-seed-2', id: 'ce-seed-2', trip_id: 'trip-seed-2', name: 'Gulmarg Gondola Phase 2', costUSD: 95, icon: 'fa-cable-car' }
    ]);
  }

  const destCount = await db.collection('destinations').countDocuments();
  if (destCount === 0) {
    await db.collection('destinations').insertMany(
      INITIAL_DESTINATIONS.map((d) => ({
        _id: d.id,
        ...d,
        is_custom: false
      }))
    );
  }

  const itinCount = await db.collection('itinerary_days').countDocuments();
  if (itinCount === 0) {
    await db.collection('itinerary_days').insertMany(
      INITIAL_ITINERARY.map((day) => ({
        _id: `day-${day.day}`,
        day_number: day.day,
        ...day
      }))
    );
  }

  const chkCount = await db.collection('checklist_items').countDocuments();
  if (chkCount === 0) {
    await db.collection('checklist_items').insertMany(
      DEFAULT_CHECKLIST.map((item) => ({
        _id: item.id,
        ...item
      }))
    );
  }

  await db.collection('app_settings').updateOne(
    { _id: 'selected_currency' },
    { $setOnInsert: { _id: 'selected_currency', setting_value: 'INR', updatedAt: new Date().toISOString() } },
    { upsert: true }
  );
}

export async function readMongoSnapshot(db) {
  const [activeDoc, activeExpDocs, destDocs, itinDocs, chkDocs, tripDocs, allExtras, userDocs, currDoc] =
    await Promise.all([
      db.collection('saved_trips').findOne({ _id: ACTIVE_WORKSPACE_TRIP_ID }),
      db.collection('custom_expenses').find({ trip_id: ACTIVE_WORKSPACE_TRIP_ID }).toArray(),
      db.collection('destinations').find({}).sort({ is_custom: -1, id: 1 }).toArray(),
      db.collection('itinerary_days').find({}).sort({ day_number: 1 }).toArray(),
      db.collection('checklist_items').find({}).toArray(),
      db.collection('saved_trips').find({ is_active_workspace: false }).sort({ createdAt: -1 }).toArray(),
      db.collection('custom_expenses').find({ trip_id: { $ne: ACTIVE_WORKSPACE_TRIP_ID } }).toArray(),
      db.collection('users').find({}).toArray(),
      db.collection('app_settings').findOne({ _id: 'selected_currency' })
    ]);

  const activeBudget = activeDoc
    ? {
        tripName: activeDoc.tripName,
        destination: activeDoc.destination,
        adults: Number(activeDoc.adults),
        children: Number(activeDoc.children),
        days: Number(activeDoc.days),
        availableBudget: Number(activeDoc.availableBudget),
        transportType: activeDoc.transportType,
        hotelCategory: activeDoc.hotelCategory,
        foodDailyPerPerson: Number(activeDoc.foodDailyPerPerson),
        sightseeing: Number(activeDoc.sightseeing),
        shopping: Number(activeDoc.shopping),
        emergency: Number(activeDoc.emergency),
        activePreset: 'custom'
      }
    : null;

  const extrasByTrip = {};
  allExtras.forEach((ex) => {
    if (!extrasByTrip[ex.trip_id]) extrasByTrip[ex.trip_id] = [];
    extrasByTrip[ex.trip_id].push({
      id: ex.id,
      name: ex.name,
      costUSD: Number(ex.costUSD),
      icon: ex.icon || 'fa-tag'
    });
  });

  return {
    activeBudget,
    activeExpenses: activeExpDocs.map((e) => ({
      id: e.id,
      name: e.name,
      costUSD: Number(e.costUSD),
      icon: e.icon || 'fa-tag'
    })),
    destinations: destDocs.map(({ _id, is_custom, ...rest }) => rest),
    itinerary: itinDocs.map(({ _id, day_number, ...rest }) => rest),
    checklist: chkDocs.map(({ _id, ...rest }) => rest),
    savedTrips: tripDocs.map((t) => ({
      id: t.id,
      createdAt: t.createdAt,
      notes: t.notes || '',
      budget: {
        tripName: t.tripName,
        destination: t.destination,
        adults: Number(t.adults),
        children: Number(t.children),
        days: Number(t.days),
        availableBudget: Number(t.availableBudget),
        transportType: t.transportType,
        hotelCategory: t.hotelCategory,
        foodDailyPerPerson: Number(t.foodDailyPerPerson),
        sightseeing: Number(t.sightseeing),
        shopping: Number(t.shopping),
        emergency: Number(t.emergency)
      },
      customExpenses: extrasByTrip[t.id] || []
    })),
    users: userDocs.map((u) => ({ name: u.name, email: u.email, password: u.passwordHash })),
    selectedCurrency: currDoc?.setting_value || null
  };
}

export async function writeMongoSnapshot(db, payload) {
  if (payload.activeBudget) {
    const b = payload.activeBudget;
    await db.collection('saved_trips').updateOne(
      { _id: ACTIVE_WORKSPACE_TRIP_ID },
      {
        $set: {
          id: ACTIVE_WORKSPACE_TRIP_ID,
          tripName: b.tripName || 'My Family Trip',
          destination: b.destination || 'Goa, India',
          adults: Math.max(1, Number(b.adults) || 1),
          children: Math.max(0, Number(b.children) || 0),
          days: Math.max(1, Number(b.days) || 1),
          availableBudget: Math.max(0, Number(b.availableBudget) || 0),
          transportType: b.transportType || 'flight',
          hotelCategory: b.hotelCategory || 'midrange',
          foodDailyPerPerson: Math.max(0, Number(b.foodDailyPerPerson) || 0),
          sightseeing: Math.max(0, Number(b.sightseeing) || 0),
          shopping: Math.max(0, Number(b.shopping) || 0),
          emergency: Math.max(0, Number(b.emergency) || 0),
          notes: 'Active Planner Workspace',
          is_active_workspace: true
        }
      },
      { upsert: true }
    );
  }

  if (Array.isArray(payload.activeExpenses)) {
    await db.collection('custom_expenses').deleteMany({ trip_id: ACTIVE_WORKSPACE_TRIP_ID });
    if (payload.activeExpenses.length > 0) {
      await db.collection('custom_expenses').insertMany(
        payload.activeExpenses.map((ce) => ({
          _id: ce.id,
          id: ce.id,
          trip_id: ACTIVE_WORKSPACE_TRIP_ID,
          name: ce.name,
          costUSD: Math.max(0.01, Number(ce.costUSD) || 1),
          icon: ce.icon || 'fa-tag'
        }))
      );
    }
  }

  if (Array.isArray(payload.destinations)) {
    await db.collection('destinations').deleteMany({});
    if (payload.destinations.length > 0) {
      await db.collection('destinations').insertMany(
        payload.destinations.map((d) => ({
          _id: d.id,
          ...d,
          is_custom: Boolean(d.id?.startsWith('dest-custom-'))
        }))
      );
    }
  }

  if (Array.isArray(payload.itinerary)) {
    await db.collection('itinerary_days').deleteMany({});
    if (payload.itinerary.length > 0) {
      await db.collection('itinerary_days').insertMany(
        payload.itinerary.map((day) => ({
          _id: `day-${day.day}`,
          day_number: day.day,
          ...day
        }))
      );
    }
  }

  if (Array.isArray(payload.checklist)) {
    await db.collection('checklist_items').deleteMany({});
    if (payload.checklist.length > 0) {
      await db.collection('checklist_items').insertMany(
        payload.checklist.map((item) => ({
          _id: item.id,
          ...item
        }))
      );
    }
  }

  if (Array.isArray(payload.savedTrips)) {
    await db.collection('saved_trips').deleteMany({ is_active_workspace: false });
    await db.collection('custom_expenses').deleteMany({ trip_id: { $ne: ACTIVE_WORKSPACE_TRIP_ID } });
    if (payload.savedTrips.length > 0) {
      await db.collection('saved_trips').insertMany(
        payload.savedTrips.map((t) => ({
          _id: t.id,
          id: t.id,
          notes: t.notes || '',
          createdAt: t.createdAt || new Date().toISOString(),
          is_active_workspace: false,
          ...t.budget
        }))
      );
      const tripExtras = [];
      payload.savedTrips.forEach((t) => {
        (t.customExpenses || []).forEach((ex, idx) => {
          const rawId = String(ex.id || idx);
          const exId = rawId.startsWith(`${t.id}-`) ? rawId : `${t.id}-${rawId}`;
          tripExtras.push({
            _id: exId,
            id: ex.id || exId,
            trip_id: t.id,
            name: ex.name,
            costUSD: Math.max(0.01, Number(ex.costUSD) || 1),
            icon: ex.icon || 'fa-tag'
          });
        });
      });
      if (tripExtras.length > 0) {
        await db.collection('custom_expenses').insertMany(tripExtras);
      }
    }
  }

  if (payload.registerUser) {
    const u = payload.registerUser;
    await db.collection('users').updateOne(
      { email: u.email },
      {
        $setOnInsert: {
          name: u.name,
          email: u.email,
          passwordHash: u.password,
          createdAt: new Date().toISOString()
        }
      },
      { upsert: true }
    );
  }

  if (payload.selectedCurrency) {
    await db.collection('app_settings').updateOne(
      { _id: 'selected_currency' },
      { $set: { setting_value: payload.selectedCurrency, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );
  }
}
