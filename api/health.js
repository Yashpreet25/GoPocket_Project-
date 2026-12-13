import { connectMongo, getMongoDbName, getMongoUri } from './_mongo.js';
import { ensurePostgresReady, getConnectionString } from './_db.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // 1. Primary: MongoDB (if MONGODB_URI is configured)
  const mongoUri = getMongoUri();
  if (mongoUri) {
    try {
      const conn = await connectMongo();
      const db = conn.db;
      const buildInfo = await db.admin().command({ buildInfo: 1 }).catch(() => ({ version: 'MongoDB' }));
      const collectionsInfo = await db.listCollections().toArray();
      const collections = [];
      for (const col of collectionsInfo) {
        const count = await db.collection(col.name).countDocuments();
        collections.push({ name: col.name, rowCount: count });
      }
      collections.sort((a, b) => a.name.localeCompare(b.name));

      return res.status(200).json({
        connected: true,
        engine: 'MongoDB',
        dbName: getMongoDbName(),
        version: `MongoDB ${buildInfo.version || ''}`.trim(),
        tables: collections
      });
    } catch (err) {
      return res.status(200).json({
        connected: false,
        engine: 'client-sqlite-fallback',
        reason: `MongoDB error: ${err.message}`
      });
    }
  }

  // 2. Secondary: PostgreSQL (if POSTGRES_URL / DATABASE_URL is configured)
  const pgConn = getConnectionString();
  if (pgConn) {
    try {
      const pool = await ensurePostgresReady();
      const { rows: metaRows } = await pool.query('SELECT NOW() AS server_time, version() AS pg_version');
      const { rows: tableRows } = await pool.query(`
        SELECT tablename AS table_name
        FROM pg_tables
        WHERE schemaname = 'public'
        ORDER BY tablename
      `);
      const tables = [];
      for (const row of tableRows) {
        const countRes = await pool.query(`SELECT COUNT(*)::int AS cnt FROM "${row.table_name}"`);
        tables.push({ name: row.table_name, rowCount: countRes.rows[0]?.cnt ?? 0 });
      }
      return res.status(200).json({
        connected: true,
        engine: 'PostgreSQL',
        serverTime: metaRows[0]?.server_time,
        version: metaRows[0]?.pg_version?.split(',')[0] || 'PostgreSQL',
        tables
      });
    } catch (err) {
      return res.status(200).json({
        connected: false,
        engine: 'client-sqlite-fallback',
        reason: err.message || 'Could not reach PostgreSQL instance.'
      });
    }
  }

  return res.status(200).json({
    connected: false,
    engine: 'client-sqlite-fallback',
    reason: 'Neither MONGODB_URI nor POSTGRES_URL / DATABASE_URL is attached.'
  });
}
