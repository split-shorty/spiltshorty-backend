import { Router } from 'express';
import { prisma } from '../db.js';

const router = Router();

/**
 * GET /api/health
 * Returns service liveness + database reachability.
 */
router.get('/', async (_req, res) => {
  let dbStatus = 'ok';
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    dbStatus = 'unreachable';
  }

  res.json({
    status: 'ok',
    db: dbStatus,
    ts: new Date().toISOString(),
  });
});

export default router;
