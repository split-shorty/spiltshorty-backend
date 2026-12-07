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
          txHash: 'deadbeef',
          contractId: 'CXXX',
          splitId: '1',
          streamId: null,
          payload: {
            split_id: '1',
            token: 'GDQOE23CFSUMSVQK4Y5JHPPYK73VYCNHZHA7ENKCV37P6SUEO6XQBKPP',
            depositor: 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN',
            amount: '500000',
          },
          createdAt: new Date(),
        },
      ]),
      count: vi.fn().mockResolvedValue(1),
    },
  },
}));

describe('GET /api/reports/:address/export', () => {
  const app = createApp();

  it('returns JSON with rows array by default', async () => {
    const res = await request(app).get(`/api/reports/${VALID_ADDRESS}/export`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/json/);
    const body = JSON.parse(res.text);
    expect(body).toHaveProperty('address', VALID_ADDRESS);
    expect(body).toHaveProperty('rows');
    expect(Array.isArray(body.rows)).toBe(true);
    expect(body.rows[0]).toHaveProperty('eventType', 'SplitDeposited');
    expect(body.rows[0]).toHaveProperty('amount', '500000');
  });

  it('returns CSV with correct headers when format=csv', async () => {
    const res = await request(app).get(`/api/reports/${VALID_ADDRESS}/export?format=csv`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.text).toContain('date,eventType,txHash');
    expect(res.text).toContain('SplitDeposited');
  });

  it('returns 400 for invalid address', async () => {
    const res = await request(app).get('/api/reports/bad-addr!/export');
    expect(res.status).toBe(400);
  });

  it('returns 400 for unknown format', async () => {
    const res = await request(app).get(`/api/reports/${VALID_ADDRESS}/export?format=xml`);
    expect(res.status).toBe(400);
  });
});
