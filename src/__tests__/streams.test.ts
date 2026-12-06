import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';

const VALID_ADDRESS = 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN';

vi.mock('../db.js', () => ({
  prisma: {
    $queryRaw: vi.fn().mockResolvedValue([]),
    split: { findMany: vi.fn().mockResolvedValue([]) },
    splitRecipient: { findMany: vi.fn().mockResolvedValue([]) },
    stream: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: '1',
          senderAddress: 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN',
          recipientAddress: 'GBZXN7PIRZGNMHGA7MUUUF4GWPY5AYPGK5IFIKHJNCMQD6CZSIMKPZM',
          tokenAddress: 'GDQOE23CFSUMSVQK4Y5JHPPYK73VYCNHZHA7ENKCV37P6SUEO6XQBKPP',
          totalAmount: '1000000',
          startTime: 0n,
          cliffTime: 0n,
          endTime: 1000n,
          isEnded: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]),
    },
    ledgerEvent: {
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
    },
  },
}));

describe('GET /api/streams/:address', () => {
  const app = createApp();

  it('returns outgoing and incoming arrays', async () => {
    const res = await request(app).get(`/api/streams/${VALID_ADDRESS}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('outgoing');
    expect(res.body).toHaveProperty('incoming');
    expect(Array.isArray(res.body.outgoing)).toBe(true);
    expect(Array.isArray(res.body.incoming)).toBe(true);
  });

  it('returns 400 for a too-short address', async () => {
    const res = await request(app).get('/api/streams/not-valid!');
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });
});
