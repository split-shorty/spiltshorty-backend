# Contributing to splitshorty-backend

## Setup

```bash
git clone https://github.com/split-shorty/splitshorty-backend
cd splitshorty-backend
npm install
cp .env.example .env   # fill in DATABASE_URL at minimum
docker compose up -d   # start Postgres
npx prisma db push
npm run dev
```

## Workflow

1. Branch off `main`: `git checkout -b feat/my-feature`
2. Write code and tests. All new logic must be covered by unit tests.
3. Tests must pass with zero failures: `npm test`
4. TypeScript must compile cleanly: `npx tsc --noEmit`
5. Use conventional commits:
   - `feat(backend): ...` — new functionality
   - `fix(backend): ...` — bug fixes
   - `test(backend): ...` — test-only changes
   - `chore(backend): ...` — tooling, deps, config
6. Open a pull request against `main`.

## Testing Guidelines

- Tests live in `src/__tests__/`.
- Mock Prisma via `vi.mock('../db.js', () => ({ prisma: { ... } }))`.
- **Never** reference outer-scope variables inside `vi.mock` factories — vitest hoists them.
- Each route needs: one happy-path test, one invalid-input (400) test.

## Adding a New Route

1. Create `src/routes/my-route.ts` — export a Router.
2. Register in `src/app.ts`.
3. Add OpenAPI path entry in `src/docs/openapi.ts`.
4. Add tests in `src/__tests__/my-route.test.ts`.

## Prisma Schema Changes

1. Edit `prisma/schema.prisma`.
2. Run `npx prisma migrate dev --name describe-change` (requires running Postgres).
3. Commit the migration files alongside schema changes.

## Reporting Issues

Open a GitHub Issue with:
- Steps to reproduce.
- Expected vs actual behavior.
- Node.js version (`node --version`) and relevant env vars (redact secrets).
