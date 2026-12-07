import { rpc as SorobanRpc } from '@stellar/stellar-sdk';
import { prisma } from '../db.js';
import { config } from '../config.js';
import { parseEvent } from './parser.js';
import { processEvent } from './processor.js';
import type { RawSorobanEvent } from './types.js';

const CURSOR_ID = 'singleton';
const MAX_EVENTS_PER_POLL = 100;

// Exponential backoff state
let consecutiveErrors = 0;
const BASE_BACKOFF_MS = 2_000;
const MAX_BACKOFF_MS = 60_000;

function backoffMs(): number {
  const ms = Math.min(BASE_BACKOFF_MS * 2 ** consecutiveErrors, MAX_BACKOFF_MS);
  return ms + Math.random() * 1000; // jitter
}

async function getOrCreateCursor(): Promise<string> {
  const row = await prisma.indexerCursor.upsert({
    where: { id: CURSOR_ID },
    create: { id: CURSOR_ID, cursor: '', lastLedger: 0 },
    update: {},
  });
  return row.cursor;
}

async function saveCursor(cursor: string, lastLedger: number): Promise<void> {
  await prisma.indexerCursor.update({
    where: { id: CURSOR_ID },
    data: { cursor, lastLedger },
  });
}

export async function pollOnce(server: SorobanRpc.Server): Promise<void> {
  const cursor = await getOrCreateCursor();

  // Build request params — cursor and startLedger are mutually exclusive
  const baseFilter: SorobanRpc.Server.GetEventsRequest['filters'] = [
    {
      type: 'contract',
      contractIds: [config.contractId],
    },
  ];

  const params: SorobanRpc.Server.GetEventsRequest = cursor
    ? { filters: baseFilter, cursor, limit: MAX_EVENTS_PER_POLL }
    : { filters: baseFilter, startLedger: 1, limit: MAX_EVENTS_PER_POLL };

  const response = await server.getEvents(params);
  const events = (response.events ?? []) as unknown as RawSorobanEvent[];

  if (events.length === 0) return;

  let lastCursor = cursor;
  let lastLedger = 0;

  for (const raw of events) {
    const parsed = parseEvent(raw);
    if (parsed) {
      try {
        await processEvent(parsed);
      } catch (err: unknown) {
        // Skip duplicate events (unique constraint) silently
        const msg = err instanceof Error ? err.message : String(err);
        if (!msg.includes('Unique constraint')) {
          console.error('[indexer] processEvent error:', msg);
        }
      }
    }
    lastCursor = raw.pagingToken;
    lastLedger = raw.ledger;
  }

  await saveCursor(lastCursor, lastLedger);
}

export function startIndexer(): void {
  if (!config.contractId) {
    console.warn('[indexer] CONTRACT_ID not set — indexer disabled');
    return;
  }

  const server = new SorobanRpc.Server(config.sorobanRpcUrl);

  console.log(`[indexer] Starting — contract ${config.contractId}`);
  console.log(`[indexer] RPC: ${config.sorobanRpcUrl}`);
  console.log(`[indexer] Poll interval: ${config.indexerPollIntervalMs}ms`);

  async function tick() {
    try {
      await pollOnce(server);
      consecutiveErrors = 0;
    } catch (err) {
      consecutiveErrors++;
      const wait = backoffMs();
      console.error(`[indexer] Poll error (attempt ${consecutiveErrors}), retrying in ${Math.round(wait)}ms:`, err);
      await new Promise((r) => setTimeout(r, wait));
    }
    setTimeout(tick, config.indexerPollIntervalMs);
  }

  // Kick off after a short initial delay so DB connections settle
  setTimeout(tick, 2_000);
}
