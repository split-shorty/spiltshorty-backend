// Soroban RPC event shapes returned by getEvents / subscribeEvents

export interface SorobanEventValue {
  type: string;
  value: string; // base64-encoded XDR
}

export interface RawSorobanEvent {
  type: string;
  ledger: number;
  ledgerClosedAt: string;
  contractId: string;
  id: string;
  pagingToken: string;
  topic: SorobanEventValue[];
  value: SorobanEventValue;
  txHash: string;
}

export interface GetEventsResponse {
  events: RawSorobanEvent[];
  latestLedger: number;
  cursor?: string;
}

// ── Parsed event payloads ─────────────────────────────────────────────────────

export interface SplitCreatedPayload {
  split_id: string;
  admin: string;
  recipient_count: number;
}

export interface SplitDepositedPayload {
  split_id: string;
  token: string;
  depositor: string;
  amount: string;
}

export interface SplitClaimedPayload {
  split_id: string;
  token: string;
  recipient: string;
  amount: string;
}

export interface StreamCreatedPayload {
  stream_id: string;
  sender: string;
  recipient: string;
  token: string;
  total_amount: string;
}

export interface StreamClaimedPayload {
  stream_id: string;
  recipient: string;
  amount: string;
}

export interface StreamCancelledPayload {
  stream_id: string;
  vested_to_recipient: string;
  refund_to_sender: string;
}

export type ParsedEventPayload =
  | SplitCreatedPayload
  | SplitDepositedPayload
  | SplitClaimedPayload
  | StreamCreatedPayload
  | StreamClaimedPayload
  | StreamCancelledPayload;

export type EventType =
  | 'SplitCreated'
  | 'SplitDeposited'
  | 'SplitClaimed'
  | 'StreamCreated'
  | 'StreamClaimed'
  | 'StreamCancelled';
