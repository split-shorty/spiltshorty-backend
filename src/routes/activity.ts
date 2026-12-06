import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';

const router = Router();

const ActivityQuery = z.object({
  address: z.string().min(2).max(69).regex(/^[A-Z2-7]+$/, 'Invalid Stellar address'),
});

const PaginationQuery = z.object({
  page:  z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

/**
 * GET /api/activity/:address
 * Returns the chronological deposit/claim ledger for :address across
 * all splits and streams. Paginated.
 */
router.get('/:address', async (req, res) => {
  const paramParsed = ActivityQuery.safeParse(req.params);
  if (!paramParsed.success) {
    res.status(400).json({ error: 'Invalid address', details: paramParsed.error.flatten() });
    return;
  }

  const queryParsed = PaginationQuery.safeParse(req.query);
  if (!queryParsed.success) {
    res.status(400).json({ error: 'Invalid query params', details: queryParsed.error.flatten() });
    return;
  }

  const { address } = paramParsed.data;
  const { page, limit } = queryParsed.data;
  const skip = (page - 1) * limit;

  // Pull all ledger events that reference this address in their payload.
  // We use a broad OR: events on splits where the address is admin/recipient,
  // or events on streams where the address is sender/recipient.
  const [events, total] = await Promise.all([
    prisma.ledgerEvent.findMany({
      where: {
        OR: [
          { split: { adminAddress: address } },
          { split: { recipients: { some: { address } } } },
          { stream: { senderAddress: address } },
          { stream: { recipientAddress: address } },
        ],
      },
      orderBy: { timestamp: 'desc' },
      skip,
      take: limit,
    }),
    prisma.ledgerEvent.count({
      where: {
        OR: [
          { split: { adminAddress: address } },
          { split: { recipients: { some: { address } } } },
          { stream: { senderAddress: address } },
          { stream: { recipientAddress: address } },
        ],
      },
    }),
  ]);

  res.json({
    events,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
});

export default router;
