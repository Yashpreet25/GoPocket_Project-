import fs from 'node:fs';
import path from 'node:path';
import { connectMongo, getMongoDbName, getMongoUri } from '../api/_mongo.js';

function loadEnvLocal() {
  const envFile = path.resolve(process.cwd(), '.env.local');
  if (fs.existsSync(envFile)) {
    const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq > 0) {
        const k = trimmed.slice(0, eq).trim();
        const v = trimmed.slice(eq + 1).trim();
        if (!process.env[k]) process.env[k] = v;
      }
    }
  }
}

async function main() {
  loadEnvLocal();
  if (!process.env.MONGODB_URI) {
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/gopocket';
  }
  if (!process.env.MONGODB_DB) {
    process.env.MONGODB_DB = 'gopocket';
  }

  console.log(`Connecting to MongoDB: ${getMongoUri()} (db: ${getMongoDbName()})...`);
  const { client, db } = await connectMongo();

  const ping = await db.command({ ping: 1 });
  const cols = await db.listCollections().toArray();

  console.log('MongoDB Ping:', ping);
  console.log('Seeded Collections:');
  for (const c of cols.sort((a, b) => a.name.localeCompare(b.name))) {
    const count = await db.collection(c.name).countDocuments();
    console.log(`  - ${c.name}: ${count} document(s)`);
  }

  await client.close();
  console.log('MongoDB terminal verification completed cleanly.');
}

main().catch((err) => {
  console.error('MongoDB connection failed:', err.message);
  process.exit(1);
});
