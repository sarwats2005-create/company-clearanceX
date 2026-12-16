# ClearanceX — نظام إدارة تخليص الحاويات

Arabic (RTL) web app for a container-clearance company in Basra, Iraq. It replaces the old Excel workbook and does four jobs:

- Tracks containers from registration until delivery.
- Records every expense on a container and who paid it, with splits between traders.
- Keeps exact IQD and USD balances for traders, parties and cash vaults (القاصة), using one double-entry ledger.
- Prints receipts and statements, shares them on WhatsApp (JPEG or text), and exports lists to Excel.

Built for one owner. The app is Arabic only, uses the Iraqi Arabic dialect for labels, Latin digits, and the Gregorian calendar.

## Tech stack

- Next.js 16.4 (App Router, Server Components, Server Actions, Turbopack)
- React 19.3, TypeScript 6, Tailwind CSS 4.3, React Aria Components, Untitled UI starter kit
- PostgreSQL (Neon) with Drizzle ORM, `pg`, and raw SQL triggers/migrations in `src/db/sql/`
- Zod 4 for input validation, `decimal.js` for money, Vitest 5 for tests
- pnpm 10.28, Node 22 or newer

## Quick start

```bash
pnpm install
cp .env.example .env          # fill DATABASE_URL and the OWNER_* values
pnpm db:setup                 # migrate and create the owner login + starting lists
pnpm dev                      # http://localhost:3000
```

## Scripts

| Script | What it does |
| --- | --- |
| `pnpm dev` | Dev server with Turbopack |
| `pnpm build` / `pnpm start` | Build, then prepare the database and start the server |
| `pnpm typecheck` | TypeScript check |
| `pnpm lint` | Checks for physical left/right classes (RTL rule) |
| `pnpm test` | Unit and integration tests (needs Postgres; see `vitest.config.mts`) |
| `pnpm db:generate` / `db:migrate` / `db:setup` / `db:seed` / `db:demo` | Database tools |
| `pnpm audit:deps` | Production dependency audit |

## Project layout

- `src/app/` — pages: `(app)` (home, containers, money, accounts, settings, vault), `(auth)/login`, `print/*`, `export/*`, `api/health`
- `src/features/<domain>/` — actions (server actions), schemas (Zod), queries (reads), service (writes in one transaction), models
- `src/features/ledger/` — the double-entry money engine
- `src/db/` — schema, pool, seed, demo data, and `sql/` migrations/triggers
- `src/lib/` — auth, money/format helpers, Arabic strings helper, password rules, and other utilities
- `src/messages/ar.json` — UI strings
- `src/components/app/` — app-specific components; `base/` and `application/` are Untitled UI components
- `tests/unit/`, `tests/integration/` — Vitest tests

## More reading

- `docs/PRD.md` — product requirements
- `DECISIONS.md` — why things are built this way
- `SECURITY.md` — security model and rules for changes
- `docs/DEPLOY.md` — Neon + Railway + Cloudflare deployment
- `CLAUDE.md` — coding conventions (Arabic RTL, components, tokens)
- `.claude/skills/clearancex-redesign/` — the owner's UI brief and UX rules
