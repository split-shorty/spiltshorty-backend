import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';

const VALID_ADDRESS = 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN';

vi.mock('../db.js', () => ({
  prisma: {
    $queryRaw: vi.fn().mockResolvedValue([]),
    split: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: '1',
          adminAddress: 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN',
          createdAt: new Date(),
          updatedAt: new Date(),
          recipients: [
            {
              id: 'r1',
              splitId: '1',
              address: 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN',
              bps: 10000,
            },
          ],
        },
      ]),
    },
    splitRecipient: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    stream: { findMany: vi.fn().mockResolvedValue([]) },
    ledgerEvent: {
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
    },
  },
}));

describe('GET /api/splits/:address', () => {
  const app = createApp();

  it('returns splits for a valid address', async () => {
    const res = await request(app).get(`/api/splits/${VALID_ADDRESS}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('splits');
    expect(Array.isArray(res.body.splits)).toBe(true);
  });

  it('returns 400 for a too-short address', async () => {
    const res = await request(app).get('/api/splits/not-a-valid-address!');
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('deduplicates when address matches both admin and recipient queries', async () => {
    const { prisma } = await import('../db.js');
    const sharedSplit = {
      id: '1',
      adminAddress: VALID_ADDRESS,
      createdAt: new Date(),
      updatedAt: new Date(),
      recipients: [{ id: 'r1', splitId: '1', address: VALID_ADDRESS, bps: 10000 }],
    };
    vi.mocked(prisma.split.findMany).mockResolvedValueOnce([sharedSplit]);
    vi.mocked(prisma.splitRecipient.findMany).mockResolvedValueOnce([
      { id: 'r1', splitId: '1', address: VALID_ADDRESS, bps: 10000, split: sharedSplit } as any,
    ]);

    const res = await request(app).get(`/api/splits/${VALID_ADDRESS}`);
    expect(res.status).toBe(200);
    const ids = res.body.splits.map((s: { id: string }) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
