import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';

const router = Router();

// Stellar addresses: G... (account, 56 chars), C... (contract, 56 chars),
// M... (muxed, up to 69 chars). We accept 2–69 chars to stay flexible.
const AddressParam = z.object({
  address: z.string().min(2).max(69).regex(/^[A-Z2-7]+$/, 'Invalid Stellar address'),
});

/**
 * GET /api/splits/:address
 * Returns all splits where :address is admin or recipient.
 */
router.get('/:address', async (req, res) => {
  const parsed = AddressParam.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid address', details: parsed.error.flatten() });
    return;
  }

  const { address } = parsed.data;

  const [asAdmin, asRecipient] = await Promise.all([
    prisma.split.findMany({
      where: { adminAddress: address },
      include: { recipients: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.splitRecipient.findMany({
      where: { address },
      include: {
        split: { include: { recipients: true } },
      },
      orderBy: { split: { createdAt: 'desc' } },
    }),
  ]);

  // Deduplicate — an admin may also be a recipient
  const seen = new Set<string>();
  const splits = [...asAdmin];
  for (const r of asRecipient) {
    if (!seen.has(r.split.id)) {
      seen.add(r.split.id);
      if (!splits.find((s) => s.id === r.split.id)) {
        splits.push(r.split);
      }
    }
  }

  res.json({ splits });
});

export default router;
