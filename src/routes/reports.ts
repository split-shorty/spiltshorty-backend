import { Router } from 'express';
import { z } from 'zod';
import { format as formatCsv } from 'fast-csv';
import { prisma } from '../db.js';

const router = Router();

const ReportParams = z.object({
  address: z.string().min(2).max(69).regex(/^[A-Z2-7]+$/, 'Invalid Stellar address'),
});

const ReportQuery = z.object({
  format: z.enum(['csv', 'json']).default('json'),
});

// Column headers for the CSV / field order for JSON
const COLUMNS = [
  'date',
  'eventType',
  'txHash',
  'ledger',
  'splitId',
  'streamId',
  'token',
  'amount',
  'counterparty',
  'contractId',
] as const;

type ReportRow = Record<(typeof COLUMNS)[number], string>;

function buildRow(event: {
  eventType: string;
  ledger: number;
  timestamp: bigint;
  txHash: string;
  contractId: string;
  splitId: string | null;
  streamId: string | null;
  payload: unknown;
}): ReportRow {
  const p = (event.payload ?? {}) as Record<string, string>;
  const date = new Date(Number(event.timestamp) * 1000).toISOString();

  // Best-effort token / amount / counterparty extraction across all event types
  const token = p['token'] ?? '';
  const amount =
    p['amount'] ??
    p['total_amount'] ??
    p['vested_to_recipient'] ??
    '';
  const counterparty =
    p['depositor'] ??
    p['recipient'] ??
    p['sender'] ??
    p['admin'] ??
    '';

  return {
    date,
    eventType: event.eventType,
    txHash: event.txHash,
    ledger: String(event.ledger),
    splitId: event.splitId ?? '',
    streamId: event.streamId ?? '',
    token,
    amount,
    counterparty,
    contractId: event.contractId,
  };
}

/**
 * GET /api/reports/:address/export?format=csv|json
 *
 * Generates a full payout & accounting statement for the given address —
 * all ledger events across splits (admin or recipient) and streams
 * (sender or recipient), ordered chronologically.
 */
router.get('/:address/export', async (req, res) => {
  const paramParsed = ReportParams.safeParse(req.params);
  if (!paramParsed.success) {
    res.status(400).json({ error: 'Invalid address', details: paramParsed.error.flatten() });
    return;
  }

  const queryParsed = ReportQuery.safeParse(req.query);
  if (!queryParsed.success) {
    res.status(400).json({ error: 'Invalid query', details: queryParsed.error.flatten() });
    return;
  }

  const { address } = paramParsed.data;
  const { format } = queryParsed.data;

  const events = await prisma.ledgerEvent.findMany({
    where: {
      OR: [
        { split: { adminAddress: address } },
        { split: { recipients: { some: { address } } } },
        { stream: { senderAddress: address } },
        { stream: { recipientAddress: address } },
      ],
    },
    orderBy: { timestamp: 'asc' },
  });

  const rows: ReportRow[] = events.map(buildRow);

  if (format === 'json') {
    res.setHeader('Content-Disposition', `attachment; filename="splitshorty-${address.slice(0, 8)}.json"`);
    res.setHeader('Content-Type', 'application/json');
    // Manual serialise — BigInt fields already converted to strings via buildRow
    res.end(JSON.stringify({ address, generatedAt: new Date().toISOString(), rows }, null, 2));
    return;
  }

  // CSV stream
  res.setHeader('Content-Disposition', `attachment; filename="splitshorty-${address.slice(0, 8)}.csv"`);
  res.setHeader('Content-Type', 'text/csv');

  const csvStream = formatCsv({ headers: [...COLUMNS] });
  csvStream.pipe(res);

  for (const row of rows) {
    csvStream.write(row);
  }
  csvStream.end();
});

export default router;
