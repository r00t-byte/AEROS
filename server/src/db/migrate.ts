import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { Client } from 'pg';
import { pool } from './pool.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function ensureDatabaseExists(): Promise<void> {
  const connectionString =
    process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/aeros';
  const parsed = new URL(connectionString);
  const targetDb = parsed.pathname.replace(/^\//, '') || 'aeros';

  // Connect to default 'postgres' database first to create targetDb if missing
  const adminUrl = new URL(connectionString);
  adminUrl.pathname = '/postgres';

  const adminClient = new Client({ connectionString: adminUrl.toString() });
  await adminClient.connect();
  try {
    const existsResult = await adminClient.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [targetDb],
    );
    if (existsResult.rowCount === 0) {
      await adminClient.query(`CREATE DATABASE "${targetDb.replace(/"/g, '""')}"`);
      console.log(`[Migrate] Created database "${targetDb}".`);
    }
  } finally {
    await adminClient.end();
  }
}

export async function runMigrations(): Promise<void> {
  await ensureDatabaseExists();
  // When running from source (tsx) schema.sql sits next to this file. In a
  // production build (tsc) .sql files are not emitted, so fall back to the
  // source copy shipped with the project.
  const schemaCandidates = [
    path.resolve(__dirname, 'schema.sql'),
    path.resolve(__dirname, '../../src/db/schema.sql'),
  ];

  let sql: string | null = null;
  for (const schemaPath of schemaCandidates) {
    try {
      sql = await fs.readFile(schemaPath, 'utf-8');
      break;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw err;
      }
    }
  }

  if (sql === null) {
    throw new Error(`Unable to locate schema.sql (looked in: ${schemaCandidates.join(', ')})`);
  }

  await pool.query(sql);
  console.log('[Migrate] PostgreSQL schema applied successfully.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  runMigrations()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Migrate Error]', err);
      process.exit(1);
    });
}
