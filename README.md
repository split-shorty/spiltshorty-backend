# splitshorty-backend

Node.js + TypeScript REST API and Soroban event indexer for **Split Shorty**.

> Part of the [Split Shorty](https://github.com/split-shorty) GitHub Organization.
> See also: [splitshorty-contracts](https://github.com/split-shorty/splitshorty-contracts) ·
> [splitshorty-frontend](https://github.com/split-shorty/splitshorty-frontend)

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    splitshorty-backend                      │
│                                                             │
│  ┌──────────────┐    ┌──────────────────────────────────┐  │
│  │   Indexer    │    │          REST API (Express)       │  │
│  │              │    │                                   │  │
│  │  Soroban RPC │───▶│  GET /api/health                  │  │
│  │  poll loop   │    │  GET /api/splits/:address         │  │
│  │  (5s, backoff│    │  GET /api/streams/:address        │  │
│  │   XDR parse) │    │  GET /api/activity/:address       │  │
│  └──────┬───────┘    │  GET /api/reports/:address/export │  │
│         │            │  GET /docs  (Swagger UI)          │  │
│         ▼            └──────────────────────────────────┘  │
│  ┌──────────────┐                    │                      │
│  │  PostgreSQL  │◀───────────────────┘                      │
│  │  (Prisma)    │                                           │
│  └──────────────┘                                           │
└─────────────────────────────────────────────────────────────┘
```

**Indexer flow:**
1. Polls Soroban RPC `getEvents` for the deployed contract ID.
2. Decodes XDR topic/value blobs via `@stellar/stellar-sdk`.
3. Upserts `Split` / `Stream` records and appends `LedgerEvent` rows.
4. Persists cursor in `IndexerCursor` for resumable, gap-free replay.
5. Exponential backoff (2 s → 60 s) on RPC errors.

---

## Database Schema

| Table | Purpose |
|---|---|
| `Split` | Split pool config (admin, on-chain split_id) |
| `SplitRecipient` | Per-recipient basis-point allocations |
| `Stream` | Stream config (sender, recipient, token, times) |
| `LedgerEvent` | Every on-chain event — deposits, claims, cancellations |
| `IndexerCursor` | Soroban RPC pagination cursor + last indexed ledger |

---

## API Reference

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Liveness + DB reachability |
| `GET` | `/api/splits/:address` | Splits where address is admin or recipient |
| `GET` | `/api/streams/:address` | Outgoing and incoming streams |
| `GET` | `/api/activity/:address` | Paginated ledger events (`?page=1&limit=50`) |
| `GET` | `/api/reports/:address/export` | Download statement (`?format=csv\|json`) |
| `GET` | `/docs` | Swagger UI |
| `GET` | `/docs.json` | Raw OpenAPI 3.0 spec |

---

## Prerequisites

| Tool | Version |
|---|---|
| Node.js | ≥ 20 |
| PostgreSQL | 14 + (or use Docker) |
| Docker + Compose | optional |

---

## Quick Start

```bash
# 1. Clone and install
git clone https://github.com/split-shorty/splitshorty-backend
cd splitshorty-backend
npm install

# 2. Start Postgres
docker compose up -d

# 3. Configure environment
cp .env.example .env
# Edit .env — set DATABASE_URL and CONTRACT_ID

# 4. Push schema to DB
npx prisma db push

# 5. Start the server (dev mode with hot reload)
npm run dev
```

The API is available at `http://localhost:3001`.
Swagger UI: `http://localhost:3001/docs`.

---

## Running Tests

```bash
npm test          # single run (vitest --run)
npm run test:watch  # watch mode
```

All 22 tests run without a database connection — the Prisma client is mocked.

---

## Environment Variables

See [`.env.example`](.env.example) for all variables. Key ones:

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | — | PostgreSQL connection string |
| `PORT` | `3001` | HTTP listen port |
| `CONTRACT_ID` | — | Deployed SplitShorty contract ID on Stellar |
| `SOROBAN_RPC_URL` | testnet | Soroban RPC endpoint |
| `INDEXER_POLL_INTERVAL_MS` | `5000` | How often to poll for new events |

---

## License

MIT — see [LICENSE](LICENSE).
