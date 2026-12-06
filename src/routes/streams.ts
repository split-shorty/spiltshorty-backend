import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';

const router = Router();

const AddressParam = z.object({
  address: z.string().min(2).max(69).regex(/^[A-Z2-7]+$/, 'Invalid Stellar address'),
});

/**
 * GET /api/streams/:address
 * Returns all streams where :address is sender or recipient.
 */
router.get('/:address', async (req, res) => {
  const parsed = AddressParam.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid address', details: parsed.error.flatten() });
    return;
  }

  const { address } = parsed.data;

  const [outgoing, incoming] = await Promise.all([
    prisma.stream.findMany({
      where: { senderAddress: address },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.stream.findMany({
      where: { recipientAddress: address },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  res.json({ outgoing, incoming });
});

export default router;
