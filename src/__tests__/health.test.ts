import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';

// Mock the Prisma client so tests run without a real database.
vi.mock('../db.js', () => ({
  prisma: {
    $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
    split: { findMany: vi.fn().mockResolvedValue([]) },
    splitRecipient: { findMany: vi.fn().mockResolvedValue([]) },
    stream: { findMany: vi.fn().mockResolvedValue([]) },
    ledgerEvent: {
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
    },
  },
}));

describe('GET /api/health', () => {
  const app = createApp();

  it('returns 200 with status ok and db ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.db).toBe('ok');
    expect(res.body.ts).toMatch(/^\d{4}-/);
  });

  it('returns db unreachable when Prisma throws', async () => {
    const { prisma } = await import('../db.js');
    vi.mocked(prisma.$queryRaw).mockRejectedValueOnce(new Error('connection refused'));

    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.db).toBe('unreachable');
  });
});
