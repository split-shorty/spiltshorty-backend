import { prisma } from '../db.js';
import type { ParsedEvent } from './parser.js';
import type {
  SplitCreatedPayload,
  SplitDepositedPayload,
  SplitClaimedPayload,
  StreamCreatedPayload,
} from './types.js';

/**
 * Persist a single parsed event to the database.
 * Uses upsert / create-if-not-exists to remain idempotent on replay.
 */
export async function processEvent(event: ParsedEvent): Promise<void> {
  const base = {
    eventType: event.eventType,
    ledger: event.ledger,
    timestamp: event.timestamp,
    txHash: event.txHash,
    contractId: event.contractId,
    payload: event.payload as object,
  };

  switch (event.eventType) {
    case 'SplitCreated': {
      const p = event.payload as SplitCreatedPayload;
      await prisma.$transaction([
        // Upsert the Split record
        prisma.split.upsert({
          where: { id: p.split_id },
          create: { id: p.split_id, adminAddress: p.admin },
          update: {},
        }),
        // Record the ledger event
        prisma.ledgerEvent.create({
          data: { ...base, splitId: p.split_id },
        }),
      ]);
      break;
    }

    case 'SplitDeposited':
    case 'SplitClaimed': {
      const p = event.payload as SplitDepositedPayload | SplitClaimedPayload;
      await prisma.ledgerEvent.create({
        data: { ...base, splitId: p.split_id },
      });
      break;
    }

    case 'StreamCreated': {
      const p = event.payload as StreamCreatedPayload;
      await prisma.$transaction([
        prisma.stream.upsert({
          where: { id: p.stream_id },
          create: {
            id: p.stream_id,
            senderAddress: p.sender,
            recipientAddress: p.recipient,
            tokenAddress: p.token,
            totalAmount: p.total_amount,
            startTime: 0n,
            cliffTime: 0n,
            endTime: 0n,
          },
          update: {},
        }),
        prisma.ledgerEvent.create({
          data: { ...base, streamId: p.stream_id },
        }),
      ]);
      break;
    }

    case 'StreamClaimed': {
      const p = event.payload as { stream_id: string };
      await prisma.ledgerEvent.create({
        data: { ...base, streamId: p.stream_id },
      });
      break;
    }

    case 'StreamCancelled': {
      const p = event.payload as { stream_id: string };
      await prisma.$transaction([
        prisma.stream.updateMany({
          where: { id: p.stream_id },
          data: { isEnded: true },
        }),
        prisma.ledgerEvent.create({
          data: { ...base, streamId: p.stream_id },
        }),
      ]);
      break;
    }
  }
}
