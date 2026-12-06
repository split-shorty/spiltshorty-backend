import dotenv from 'dotenv';
dotenv.config();

function required(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

export const config = {
  port: parseInt(process.env['PORT'] ?? '3001', 10),
  nodeEnv: process.env['NODE_ENV'] ?? 'development',
  databaseUrl: process.env['DATABASE_URL'] ?? '',

  sorobanRpcUrl: process.env['SOROBAN_RPC_URL'] ?? 'https://soroban-testnet.stellar.org',
  stellarNetworkPassphrase:
    process.env['STELLAR_NETWORK_PASSPHRASE'] ?? 'Test SDF Network ; September 2015',
  contractId: process.env['CONTRACT_ID'] ?? '',

  indexerPollIntervalMs: parseInt(process.env['INDEXER_POLL_INTERVAL_MS'] ?? '5000', 10),
} as const;
