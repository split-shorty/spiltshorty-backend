import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import healthRouter   from './routes/health.js';
import splitsRouter   from './routes/splits.js';
import streamsRouter  from './routes/streams.js';
import activityRouter from './routes/activity.js';
import reportsRouter  from './routes/reports.js';

// Express uses JSON.stringify internally; BigInt values from Prisma must be
// converted to strings before serialisation.
const bigIntReplacer = (_key: string, value: unknown) =>
  typeof value === 'bigint' ? value.toString() : value;

export function createApp() {
  const app = express();

  // ── Middleware ──────────────────────────────────────────────────────────────
  app.use(helmet());
  app.use(cors());
  app.use(express.json());
  app.set('json replacer', bigIntReplacer);

  // ── Routes ──────────────────────────────────────────────────────────────────
  app.use('/api/health',   healthRouter);
  app.use('/api/splits',   splitsRouter);
  app.use('/api/streams',  streamsRouter);
  app.use('/api/activity', activityRouter);
  app.use('/api/reports',  reportsRouter);

  // ── 404 fallback ────────────────────────────────────────────────────────────
  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // ── Global error handler ────────────────────────────────────────────────────
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
