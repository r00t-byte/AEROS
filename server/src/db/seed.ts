import dotenv from 'dotenv';
import { pool } from './pool.js';
import { runMigrations } from './migrate.js';
import { BASELINE_SCHEMA_VERSION, generateBaseline, type BaselineSummary } from './baseline.js';

dotenv.config();

export async function seedDatabase(options: { force?: boolean } = {}): Promise<{
  alreadySeeded: boolean;
  summary: BaselineSummary;
}> {
  await runMigrations();

  const marker = await pool.query<{ value: string }>(
    `SELECT value FROM seed_meta WHERE key = 'baseline_version'`,
  );
  const flightCount = await pool.query<{ count: string }>(
    'SELECT COUNT(*)::text AS count FROM flights',
  );

  const versionMatches = marker.rows[0]?.value === BASELINE_SCHEMA_VERSION;
  const hasData = Number(flightCount.rows[0]?.count ?? 0) > 0;

  if (!options.force && versionMatches && hasData) {
    return { alreadySeeded: true, summary: {} };
  }

  // Seed the simulation from generated dummy operations — never from the CSV
  // fallback dataset. CSVs are only used by the frontend when the backend is
  // unreachable.
  const summary = await generateBaseline();
  console.log('[Seed] Generated airport baseline dataset:', summary);
  return { alreadySeeded: false, summary };
}

if (process.argv[1] && process.argv[1].endsWith('seed.ts')) {
  seedDatabase({ force: process.argv.includes('--force') })
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Seed Error]', err);
      process.exit(1);
    });
}
