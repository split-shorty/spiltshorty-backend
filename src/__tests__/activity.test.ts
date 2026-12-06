import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';

const VALID_ADDRESS = 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN';

vi.mock('../db.js', () => ({
  prisma: {
    $queryRaw: vi.fn().mockResolvedValue([]),
    split: { findMany: vi.fn().mockResolvedValue([]) },
    splitRecipient: { findMany: vi.fn().mockResolvedValue([]) },
    stream: { findMany: vi.fn().mockResolvedValue([]) },
    ledgerEvent: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: 'ev1',
          eventType: 'SplitDeposited',
          ledger: 100,
          timestamp: 1700000000n,
          txHash: 'abc123',
          contractId: 'CXXX',
          splitId: '1',
          streamId: null,
          payload: { amount: '500000' },
          createdAt: new Date(),
        },
      ]),
      count: vi.fn().mockResolvedValue(1),
    },
  },
}));

describe('GET /api/activity/:address', () => {
  const app = createApp();

  it('returns events with pagination metadata', async () => {
    const res = await request(app).get(`/api/activity/${VALID_ADDRESS}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('events');
    expect(res.body).toHaveProperty('pagination');
    expect(res.body.pagination.total).toBe(1);
    expect(res.body.pagination.pages).toBe(1);
  });

  it('respects page and limit query params', async () => {
    const res = await request(app).get(`/api/activity/${VALID_ADDRESS}?page=2&limit=10`);
    expect(res.status).toBe(200);
    expect(res.body.pagination.page).toBe(2);
    expect(res.body.pagination.limit).toBe(10);
  });

  it('returns 400 for an invalid address', async () => {
    const res = await request(app).get('/api/activity/not-valid!');
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 400 for limit exceeding max (200)', async () => {
    const res = await request(app).get(`/api/activity/${VALID_ADDRESS}?limit=999`);
    expect(res.status).toBe(400);
  });

  it('returns 404 for unknown routes', async () => {
    const res = await request(app).get('/api/unknown-endpoint');
    expect(res.status).toBe(404);
  });
});
