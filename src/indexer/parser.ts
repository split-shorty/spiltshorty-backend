import { xdr, scValToNative } from '@stellar/stellar-sdk';
import type {
  RawSorobanEvent,
  EventType,
  ParsedEventPayload,
  SplitCreatedPayload,
  SplitDepositedPayload,
  SplitClaimedPayload,
  StreamCreatedPayload,
  StreamClaimedPayload,
  StreamCancelledPayload,
} from './types.js';

// ── Helpers ───────────────────────────────────────────────────────────────────

function decodeScVal(base64: string): unknown {
  const buf = Buffer.from(base64, 'base64');
  const val = xdr.ScVal.fromXDR(buf);
  return scValToNative(val);
}

function topicString(base64: string): string {
  const decoded = decodeScVal(base64);
  return String(decoded);
}

/** Determine event type from the two static topic strings. */
function resolveEventType(
  topic0: string,
  topic1: string,
): EventType | null {
  const t0 = topic0.toLowerCase();
  const t1 = topic1.toLowerCase();

  if (t0 === 'split' && t1 === 'created')   return 'SplitCreated';
  if (t0 === 'split' && t1 === 'deposited') return 'SplitDeposited';
  if (t0 === 'split' && t1 === 'claimed')   return 'SplitClaimed';
  if (t0 === 'stream' && t1 === 'created')  return 'StreamCreated';
  if (t0 === 'stream' && t1 === 'claimed')  return 'StreamClaimed';
  if (t0 === 'stream' && t1 === 'cancelled') return 'StreamCancelled';
  return null;
}

/** Convert a native ScVal value to a string (handles BigInt / number / string). */
function toStr(v: unknown): string {
  if (typeof v === 'bigint') return v.toString();
  if (typeof v === 'number') return String(v);
  return String(v ?? '');
}

// ── Main parser ───────────────────────────────────────────────────────────────

export interface ParsedEvent {
  eventType: EventType;
  ledger: number;
  timestamp: bigint;
  txHash: string;
  contractId: string;
  payload: ParsedEventPayload;
}

export function parseEvent(raw: RawSorobanEvent): ParsedEvent | null {
  try {
    if (!raw.topic || raw.topic.length < 2) return null;

    const topic0 = topicString(raw.topic[0]!.value);
    const topic1 = topicString(raw.topic[1]!.value);
    const eventType = resolveEventType(topic0, topic1);
    if (!eventType) return null;

    const data = decodeScVal(raw.value.value) as Record<string, unknown>;

    const ledgerTs = BigInt(Math.floor(new Date(raw.ledgerClosedAt).getTime() / 1000));

    let payload: ParsedEventPayload;

    switch (eventType) {
      case 'SplitCreated': {
        payload = {
          split_id: toStr(data['split_id']),
          admin: toStr(data['admin']),
          recipient_count: Number(data['recipient_count'] ?? 0),
        } satisfies SplitCreatedPayload;
        break;
      }
      case 'SplitDeposited': {
        payload = {
          split_id: toStr(data['split_id']),
          token: toStr(data['token']),
          depositor: toStr(data['depositor']),
          amount: toStr(data['amount']),
        } satisfies SplitDepositedPayload;
        break;
      }
      case 'SplitClaimed': {
        payload = {
          split_id: toStr(data['split_id']),
          token: toStr(data['token']),
          recipient: toStr(data['recipient']),
          amount: toStr(data['amount']),
        } satisfies SplitClaimedPayload;
        break;
      }
      case 'StreamCreated': {
        payload = {
          stream_id: toStr(data['stream_id']),
          sender: toStr(data['sender']),
          recipient: toStr(data['recipient']),
          token: toStr(data['token']),
          total_amount: toStr(data['total_amount']),
        } satisfies StreamCreatedPayload;
        break;
      }
      case 'StreamClaimed': {
        payload = {
          stream_id: toStr(data['stream_id']),
          recipient: toStr(data['recipient']),
          amount: toStr(data['amount']),
        } satisfies StreamClaimedPayload;
        break;
      }
      case 'StreamCancelled': {
        payload = {
          stream_id: toStr(data['stream_id']),
          vested_to_recipient: toStr(data['vested_to_recipient']),
          refund_to_sender: toStr(data['refund_to_sender']),
        } satisfies StreamCancelledPayload;
        break;
      }
    }

    return {
      eventType,
      ledger: raw.ledger,
      timestamp: ledgerTs,
      txHash: raw.txHash,
      contractId: raw.contractId,
      payload,
    };
  } catch (err) {
    console.warn('[indexer] Failed to parse event', raw.id, err);
    return null;
  }
}
