import { ensurePostgresReady } from './_db.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let pool;
  try {
    pool = await ensurePostgresReady();
  } catch (err) {
    return res.status(503).json({ error: 'PostgreSQL connection failed', detail: err.message });
  }

  if (!pool) {
    return res.status(503).json({ error: 'POSTGRES_URL / DATABASE_URL not configured' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const sql = (body.sql || '').trim();
    if (!sql) {
      return res.status(400).json({ error: 'SQL statement is required.' });
    }

    const result = await pool.query(sql);
    const statements = Array.isArray(result) ? result : [result];

    const resultSets = statements
      .filter((st) => Array.isArray(st.fields) && st.fields.length > 0)
      .map((st) => ({
        columns: st.fields.map((f) => f.name),
        values: st.rows.map((r) => st.fields.map((f) => r[f.name]))
      }));

    const rowsModified = statements.reduce((sum, st) => sum + (st.rowCount || 0), 0);

    return res.status(200).json({
      resultSets,
      rowsModified
    });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}
