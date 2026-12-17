import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { checkDatabaseConnection } from './db/pool.js';
import { runMigrations } from './db/migrate.js';
import { seedDatabase } from './db/seed.js';
import { simulationEngine } from './simulation/engine.js';
import { apiRouter } from './routes/api.js';

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 4000);
const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';

app.use(
  cors({
    origin: corsOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  }),
);
app.use(express.json());

app.use('/api', apiRouter);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[API Error]', err);
  res.status(500).json({
    error: err instanceof Error ? err.message : 'Internal server error',
  });
});

async function bootstrap() {
  // Start listening first so clients can reach us even while the database is
  // still booting (or unavailable). The frontend falls back to the CSV dataset
  // whenever the PostgreSQL-backed endpoints fail.
  app.listen(port, () => {
    console.log(`[AEROS Backend] Listening on http://localhost:${port}`);
  });

  // Ensure the target database and schema exist before opening the app pool.
  // On a fresh machine the database may not have been created yet.
  try {
    await runMigrations();
    await checkDatabaseConnection();
    console.log('[PostgreSQL] Connected.');

    const seedResult = await seedDatabase({ force: false });
    if (seedResult.alreadySeeded) {
      console.log('[Seed] Generated baseline already present.');
    }

    await simulationEngine.init();
    console.log('[Simulation] Engine initialized:', simulationEngine.getState());
  } catch (err) {
    // Without PostgreSQL the simulation cannot run. Keep the API up so the
    // frontend can serve the read-only CSV fallback instead of a blank app.
    console.warn('[Bootstrap] PostgreSQL unavailable, simulation disabled:', err instanceof Error ? err.message : err);
  }
}

bootstrap().catch((err) => {
  console.error('[Bootstrap Failed]', err);
});
