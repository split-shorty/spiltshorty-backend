import { describe, it, expect } from 'vitest';
import { parseEvent } from '../indexer/parser.js';
import { xdr, nativeToScVal } from '@stellar/stellar-sdk';
import type { RawSorobanEvent } from '../indexer/types.js';

// ── Helpers ───────────────────────────────────────────────────────────────────

function encodeScVal(value: unknown): string {
  const scVal = nativeToScVal(value);
  return scVal.toXDR('base64');
}

function makeRawEvent(
  topic0: string,
  topic1: string,
  dataObj: Record<string, unknown>,
  overrides: Partial<RawSorobanEvent> = {},
): RawSorobanEvent {
  return {
    type: 'contract',
    ledger: 1000,
    ledgerClosedAt: '2026-01-01T00:00:00Z',
    contractId: 'CTEST',
    id: 'ev1',
    pagingToken: 'pt1',
    txHash: 'deadbeef',
    topic: [
      { type: 'xdr', value: encodeScVal(topic0) },
      { type: 'xdr', value: encodeScVal(topic1) },
    ],
    value: { type: 'xdr', value: encodeScVal(dataObj) },
    ...overrides,
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('parseEvent', () => {
  it('parses a SplitCreated event', () => {
    const raw = makeRawEvent('split', 'created', {
      split_id: 1n,
      admin: 'GABC',
      recipient_count: 2,
    });
    const result = parseEvent(raw);
    expect(result).not.toBeNull();
    expect(result!.eventType).toBe('SplitCreated');
    expect(result!.ledger).toBe(1000);
    const p = result!.payload as { split_id: string; admin: string };
    expect(p.split_id).toBe('1');
    expect(p.admin).toBe('GABC');
  });

  it('parses a SplitDeposited event', () => {
    const raw = makeRawEvent('split', 'deposited', {
      split_id: 2n,
      token: 'TTOKEN',
      depositor: 'GDEPOSITOR',
      amount: 500000n,
    });
    const result = parseEvent(raw);
    expect(result).not.toBeNull();
    expect(result!.eventType).toBe('SplitDeposited');
    const p = result!.payload as { amount: string };
    expect(p.amount).toBe('500000');
  });

  it('parses a StreamCreated event', () => {
    const raw = makeRawEvent('stream', 'created', {
      stream_id: 1n,
      sender: 'GSENDER',
      recipient: 'GRECIP',
      token: 'TTOKEN',
      total_amount: 1000000n,
    });
    const result = parseEvent(raw);
    expect(result).not.toBeNull();
    expect(result!.eventType).toBe('StreamCreated');
  });

  it('parses a StreamCancelled event', () => {
    const raw = makeRawEvent('stream', 'cancelled', {
      stream_id: 3n,
      vested_to_recipient: 300000n,
      refund_to_sender: 700000n,
    });
    const result = parseEvent(raw);
    expect(result).not.toBeNull();
    expect(result!.eventType).toBe('StreamCancelled');
    const p = result!.payload as { vested_to_recipient: string; refund_to_sender: string };
    expect(p.vested_to_recipient).toBe('300000');
    expect(p.refund_to_sender).toBe('700000');
  });

  it('returns null for unknown topic combination', () => {
    const raw = makeRawEvent('unknown', 'event', { foo: 'bar' });
    expect(parseEvent(raw)).toBeNull();
  });

  it('returns null when topic array is too short', () => {
    const raw = makeRawEvent('split', 'created', { split_id: 1n, admin: 'G', recipient_count: 1 });
    raw.topic = [];
    expect(parseEvent(raw)).toBeNull();
  });
});
