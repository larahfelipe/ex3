# EX3

EX3 is a self-hostable investment portfolio tracker and personal finance manager
built with arbitrary-precision decimal arithmetic (`DECIMAL(38,18)` and
`Prisma.Decimal`).

It pairs an investment ledger that reconstructs positions, cost basis,
allocation, and time-weighted performance from transaction history with a
separate personal finance module for bills, credit cards, personal income,
cash flow, and monthly category budgets. The two domains stay decoupled:
personal finance never modifies investment data, and a dedicated read-only
Net Worth view consolidates both in a single reporting currency.

## Repository Layout

Two independent TypeScript packages, each with its own `package.json` and
lockfile. There is no root `package.json` and no pnpm workspace — every package
command runs inside `backend/` or `web/`.

| Package | Stack | Local port |
| --- | --- | --- |
| `backend` | Node 24, TypeScript 6, Express 5, Prisma 7 (`@prisma/adapter-pg`), Zod 4, PostgreSQL 17 | `8080` |
| `web` | Next.js 16 (App Router), React 19, TypeScript 6, TanStack Query 5, Tailwind CSS 4, Radix UI | `3000` |

## Features

### Investments

- **Multi-portfolio & Consolidated View** — Manage multiple portfolios with
  independent base currencies, or inspect a consolidated cross-portfolio view
  with currency conversion and concentration metrics.
- **Ledger-Driven Positions** — Record buys, sells, dividends, JCP, interest,
  bonuses, splits/reverse splits (with optional fraction proceeds), and
  transfers; migrate tickers and track ticker aliases.
- **Multi-Asset Coverage** — Track listed equities, ETFs, REITs, and funds
  (`B3`, `NYSE`, `NASDAQ`), cryptocurrencies (`BRL`, `USD`, `EUR`), and
  Brazilian fixed income (`BOND`, `TREASURY`, `CASH` indexed to prefixed rates,
  `% CDI`, `CDI+`, `IPCA+`, or `SELIC+`) with ANBIMA `DU/252` mark-to-curve
  valuation on the São Paulo calendar day and FIFO lot-based regressive IR
  estimation.
- **Performance & Benchmarks** — Evaluate average cost, realized and unrealized
  P&L, income history, and time-weighted performance against market benchmarks
  and Brazilian economic series (`CDI`, `SELIC`, `IPCA` from Banco Central do
  Brasil), including IPCA real-return deflation.
- **Allocation & Goals** — Define class-level and per-asset target allocations
  with tolerance bands and contribution splitting, plus net-value and
  monthly-income portfolio goals with a compound projection simulator.
- **Transaction Import** — Preview, atomically import, and undo trading history
  from B3 Investor Area exports (`.xlsx`: *Negociação*, *Movimentação*,
  *Proventos recebidos*) or EX3's CSV template.

### Personal Finances

- **Bills, Installments & Recurrences** — Track one-time bills with partial or
  full payments, installment plans (with rescheduling and cancellation),
  recurring expenses, a due-date calendar, and spending reports.
- **Credit Cards** — Track cards with closing/due days and credit limits, review
  monthly statements, and settle a statement atomically.
- **Personal Income & Cash Flow** — Record one-time and recurring income with
  receipt history, and view projected and realized cash flow (starting from a
  zero baseline with overdue carry-in).
- **Category Budgets** — Set monthly category budgets with credit card
  purchase-date attribution, rollover across months (with configurable negative
  rollover), and one-click copy from the previous month.
- **In-App Reminders** — Due and overdue alerts surfaced in the navigation
  under *Notifications* (no email or push delivery).

### Net Worth

- **Cross-Domain Snapshot** — Read-only Net Worth view (`GET /v1/net-worth`)
  combining consolidated investment portfolios with open personal-finance
  liabilities in a single currency.

### Interface & Usability

- **Bilingual UI** — Brazilian Portuguese (`pt-BR`, default) and American
  English (`en-US`), switchable from the sidebar or the account page, with
  locale-aware number, currency, and date formatting while preserving each
  record's currency ([`docs/i18n.md`](docs/i18n.md)).
- **Themes** — Light, dark, and system themes persisted on the user account with
  pre-paint sync.
- **Privacy Mode** — Toggle with `Alt+P` (or from the sidebar/command palette)
  to mask personal monetary values while keeping public market quotes visible.
- **Command Palette** — Press `Ctrl+K` / `Cmd+K` to jump across screens, open
  positions, open bills, theme selection, and Privacy Mode.

## Architecture

```text
browser ──▶ web (Next.js)                           ──▶ backend (Express)          ──▶ PostgreSQL
            proxy.ts        session, CSP nonce          routes ──▶ middleware          (Prisma 7)
            app/(public)    sign-in, sign-up                   ──▶ controllers
            app/(protected) overview, assets, import,          ──▶ services        ──▶ YH Finance
                            portfolios, consolidated,          ──▶ domain (pure)   ──▶ BCB SGS
                            finances, net-worth,               ──▶ infra           ──▶ Turnstile
                            account
            app/api/v1      proxy, httpOnly cookie
```

- **BFF Proxy Boundary** — The browser never talks to the backend directly.
  Every request goes through Route Handlers under `web/src/app/api/v1`, which
  read the JWT from the `httpOnly` `ex3:token` cookie (`__Host-ex3:token` in
  production) and forward it as `Authorization: Bearer`. `web/src/proxy.ts`
  handles session gating and emits a per-request CSP nonce. The backend knows
  nothing about cookies or browser sessions.
- **Layered Backend** — Dependencies point inward only: `routes` declares the
  HTTP contract, `middleware` handles logging, security headers, rate limiting,
  authentication, and the single error boundary, `controllers` validates inputs
  with Zod, `services` orchestrates use cases and database transactions,
  `domain` holds pure, I/O-free calculations, and `infra` isolates Prisma,
  external providers, spreadsheet parsing, cryptography, and structured logging.
- **Single Error Boundary** — Errors are raised as typed `ApplicationError`
  subclasses in any layer and serialized into a consistent HTTP envelope in one
  place ([`docs/errors.md`](docs/errors.md)).

## Requirements

| Tool | Version | Where it is pinned |
| --- | --- | --- |
| Node.js | `24.15` | `.node-version`, `.nvmrc`, `engines` in both `package.json` files, Dockerfiles |
| pnpm | `11.18.0` | `packageManager` in both `package.json` files (enable with `corepack enable`) |
| Docker Engine + Compose v2 | — | Required for container development and the integration-test database |
| PostgreSQL | `17.6` | `postgres:17.6-alpine` in `compose.yaml` and CI |

## Getting Started

### With Docker Compose (recommended)

```sh
cp .env.example .env
# Fill in required values in .env:
#   POSTGRES_PASSWORD  -> openssl rand -hex 24      (hex goes into URLs unescaped)
#   JWT_SECRET         -> openssl rand -base64 48
#   HOST_UID, HOST_GID -> id -u, id -g              (Linux only, when not 1000)

docker compose up --build
```

Compose installs dependencies, runs pending Prisma migrations, seeds the
development instrument catalog, and starts both services in watch mode with
source mounted from the host:

- Web: `http://localhost:3000`
- API: `http://localhost:8080`

Both ports bind to `127.0.0.1` only. Services, volumes, and image targets are
detailed in [`docs/containers.md`](docs/containers.md).

### Without Containers

Requires a local PostgreSQL 17 instance. Run each package in its own terminal:

```sh
corepack enable

# Terminal 1 — Backend
cd backend
cp .env.example .env            # Fill in DATABASE_URL and JWT_SECRET
pnpm install                    # postinstall runs prisma generate
pnpm exec prisma migrate deploy
pnpm exec prisma db seed        # Optional: loads the sample instrument catalog
pnpm dev
```

```sh
# Terminal 2 — Web
cd web
cp .env.example .env            # Set API_URL=http://localhost:8080
pnpm install
pnpm dev
```

### First Run & Market Data

- **Account & Portfolios** — Sign-up is by invitation only. Create the first code
  with `docker compose exec backend pnpm invitation:create`; administrators create
  the others on the account page
  ([`docs/authentication.md`](docs/authentication.md#invitations)). Sign-up
  creates the user and an initial portfolio.
  Additional portfolios can be created, renamed, deleted, and switched from
  `/portfolios`.
- **Instruments** — Users can add listed instruments via search/quote lookup or
  transaction import, and create private user-owned fixed-income instruments
  directly. Under Compose, `migrate` also seeds a development catalog; creating
  or editing shared catalog entries (`POST /v1/instrument`,
  `PATCH /v1/instrument/:symbol`) is restricted to administrators. Promote the
  first administrator via SQL:

  ```sh
  docker compose exec postgres psql --username=ex3 --dbname=ex3 \
    --command="UPDATE users SET \"isAdmin\" = true WHERE email = 'you@example.com';"
  ```

- **External Data Providers** — None of the API keys are required to boot in
  development:
  - `YAHOO_FINANCE_API_KEY`: supplies live quotes, FX rates, historical prices,
    and fundamentals. Without it, the app still runs and reports quotes as
    unavailable while displaying quantity and cost basis.
  - **BCB SGS**: public Banco Central do Brasil API used for `CDI`, `SELIC`, and
    `IPCA` series; requires no key and caches points in PostgreSQL.
- **Personal Finances** — Needs no seed or configuration; every account starts
  empty, with in-app reminders under *Notifications*
  ([`docs/financial-management.md`](docs/financial-management.md#notifications)).

## Environment Variables

| File | Read by | Required keys |
| --- | --- | --- |
| `.env` | Docker Compose (`compose.yaml`) | `POSTGRES_PASSWORD`, `JWT_SECRET` |
| `backend/.env` | Backend runtime (`process.loadEnvFile`) and Prisma CLI | `DATABASE_URL`, `JWT_SECRET` |
| `backend/.env.test` | Backend tests (`--env-file`); tracked in git | — |
| `web/.env` | Next.js (build time and runtime) | `API_URL` |

### Production-Only Requirements & Defaults

- **`CORS_ALLOWED_ORIGINS`** — Comma-separated browser origins. Required when
  `NODE_ENV=production`.
- **`API_PROXY_SECRET`** (min. 32 chars) — Shared secret between `web` and
  `backend` so the API trusts forwarded client IP addresses and throttles
  sign-in/sign-up per visitor instead of per web server. Required when
  `NODE_ENV=production`; may be left blank on both sides in development.
- **`TURNSTILE_SECRET_KEY` / `TURNSTILE_SITE_KEY`** — Cloudflare Turnstile pair
  guarding sign-in and sign-up. Required in production (Cloudflare test keys are
  rejected); leaving both blank disables the challenge in development
  ([`docs/security.md`](docs/security.md#bot-challenge)).
- **Backend Defaults** — `NODE_ENV=development`, `PORT=8080`, `BCRYPT_SALT=12`
  (minimum `10`), `JWT_EXPIRATION=1d` (positive integer + `s|m|h|d`, at most
  `30d`), and optional `DIRECT_URL` (used only by Prisma CLI).

[`backend/src/config/EnvsSchema.ts`](backend/src/config/EnvsSchema.ts) validates
all backend variables at startup and aborts boot with a structured list of
issues; empty strings count as unset and fall back to defaults.

## Database

Prisma 7 separates runtime and CLI connections: the runtime receives
`DATABASE_URL` through `@prisma/adapter-pg`, while the Prisma CLI reads
[`backend/prisma.config.ts`](backend/prisma.config.ts), preferring `DIRECT_URL`
over `DATABASE_URL` (needed when migrations require a non-transaction-pooled
connection such as Supabase's Session pooler; see
[`docs/deployment.md`](docs/deployment.md#supabase)).

| Command (run in `backend/` unless noted) | Purpose |
| --- | --- |
| `pnpm exec prisma migrate dev --name <name>` | Create and apply a migration from schema changes |
| `pnpm exec prisma migrate deploy` | Apply pending migrations (used by Compose, CI, and production) |
| `pnpm exec prisma generate` | Regenerate Prisma Client (`postinstall` already runs this) |
| `pnpm exec prisma db seed` | Idempotently seed the sample development instrument catalog |
| `docker compose exec postgres psql --username=ex3 --dbname=ex3` | Open `psql` against the Compose database (run at repo root) |

Migrations live in `backend/prisma/migrations` and are applied in production by
[`.github/workflows/migrate.yaml`](.github/workflows/migrate.yaml) once CI
succeeds on `master`.

## Scripts

### Backend (`cd backend`)

| Script | Description |
| --- | --- |
| `pnpm dev` | Run API server with live reload (`tsx watch`) |
| `pnpm build` / `pnpm start` | Compile TypeScript to `dist/` and run the production bundle |
| `pnpm lint` / `pnpm lint:fix` | Run ESLint with `--max-warnings=0` |
| `pnpm prettier` / `pnpm prettier:fix` | Check or apply Prettier formatting |
| `pnpm typecheck` | Run `tsc --noEmit` |
| `pnpm invitation:create` | Create an invitation code from the server, for the first account |
| `pnpm test` | Run `test:unit` followed by `test:integration` |
| `pnpm test:unit` / `pnpm test:unit:watch` | Run unit tests (`src/**/*.test.ts`, no I/O) |
| `pnpm test:integration` | Prepare test DB and run HTTP integration tests (`src/**/*.integration.ts`) |
| `pnpm test:db:up` / `pnpm test:db:down` | Start or remove the `postgres-test` container (`127.0.0.1:5432`, tmpfs) |

### Web (`cd web`)

| Script | Description |
| --- | --- |
| `pnpm dev` | Run Next.js development server |
| `pnpm build` / `pnpm start` | Build production output and run Next.js server |
| `pnpm lint` / `pnpm lint:fix` | Run ESLint with `--max-warnings=0` |
| `pnpm prettier` / `pnpm prettier:fix` | Check or apply Prettier formatting |
| `pnpm typecheck` | Run `tsc --noEmit` |
| `pnpm test` | Run web unit tests (`src/**/*.test.{ts,tsx}`) |

## Testing

Both packages use Node's built-in `node:test` runner through `tsx`, with no
external test framework.

```sh
# Backend (unit + integration against tmpfs PostgreSQL)
cd backend
pnpm test:db:up
pnpm test
pnpm test:db:down

# Web (unit tests, no database required)
cd web
pnpm test
```

- **Backend unit tests** (`src/**/*.test.ts`) exercise pure domain and service
  logic without I/O.
- **Backend integration tests** (`src/**/*.integration.ts`) apply Prisma
  migrations to `ex3_test` and test the full HTTP stack serially via
  `supertest` ([`docs/testing.md`](docs/testing.md)).
- **Web unit tests** (`src/**/*.test.{ts,tsx}`) cover message catalogs, `pt-BR`
  and `en-US` number/currency/date formatting across time zones, locale and
  theme switching, decimal parsing, and component behavior
  ([`docs/i18n.md`](docs/i18n.md#tests)).
- **Containerized check profile** — `docker compose --profile check up` runs
  `lint`, `typecheck`, `test`, and `build` for both packages in containers. CI
  ([`.github/workflows/ci.yaml`](.github/workflows/ci.yaml)) additionally runs
  `prettier` and `pnpm audit --audit-level=high`.

## Deployment

| Stage | Where |
| --- | --- |
| CI gates on push and PR (`master`, `develop`) | [`.github/workflows/ci.yaml`](.github/workflows/ci.yaml) |
| Production database migrations | [`.github/workflows/migrate.yaml`](.github/workflows/migrate.yaml) (runs after CI passes on `master`) |
| Production stack | [`compose.prod.yaml`](compose.prod.yaml) (`runner` stages behind a Cloudflare Tunnel, database on Supabase) |

`web`'s `API_URL` is passed as a build arg and declared as a container runtime
environment variable (server-side only; never shipped to the client bundle).
`API_PROXY_SECRET`, `TURNSTILE_SECRET_KEY`, and `TURNSTILE_SITE_KEY` are
provided strictly at runtime so secrets are never baked into image layers.
Production images are built locally on the host and not published to an external
registry. Full setup, deploy, rollback, and operational notes are in
[`docs/deployment.md`](docs/deployment.md).

## Documentation

### Core Architecture & Domain

| Document | Subject |
| --- | --- |
| [`docs/architecture.md`](docs/architecture.md) | Layers, responsibilities, and dependency boundaries |
| [`docs/domain-model.md`](docs/domain-model.md) | Investment entities, ownership, values, currencies, and dates |
| [`docs/financial-rules.md`](docs/financial-rules.md) | Mathematical definitions of average cost, P&L, fixed-income curves, allocation, and performance |
| [`docs/financial-management.md`](docs/financial-management.md) | Personal Finances module: data model, business rules, API, screens, notifications, and tests |
| [`docs/transaction-import.md`](docs/transaction-import.md) | B3 statement and CSV template import formats, preview/commit flow, and undo semantics |
| [`docs/api-inventory.md`](docs/api-inventory.md) | Express and Next.js proxy routes, contracts, and baseline evolution |
| [`docs/errors.md`](docs/errors.md) | The eight error categories and API error envelope |

### Security, Infrastructure & Quality

| Document | Subject |
| --- | --- |
| [`docs/authentication.md`](docs/authentication.md) | Session lifecycle, JWT, `httpOnly` cookie, and authorization |
| [`docs/security.md`](docs/security.md) | Security checklist: inputs, secrets, headers, rate limiting, Turnstile, and accepted risks |
| [`docs/observability.md`](docs/observability.md) | Structured logging, request correlation, health, and readiness checks |
| [`docs/testing.md`](docs/testing.md) | Test infrastructure, database isolation, and conventions |
| [`docs/containers.md`](docs/containers.md) | Compose services, volumes, and production multi-stage images |
| [`docs/deployment.md`](docs/deployment.md) | Production stack: Cloudflare Tunnel, Supabase, setup, deploys, rollbacks, and backups |
| [`docs/toolchain.md`](docs/toolchain.md) | Pinned runtime and toolchain versions and rationale |

### Frontend & Product Reference

| Document | Subject |
| --- | --- |
| [`docs/data-fetching.md`](docs/data-fetching.md) | Browser requests inventoried hook by hook |
| [`docs/component-inventory.md`](docs/component-inventory.md) | Reusable UI primitives and composite component guidelines |
| [`docs/i18n.md`](docs/i18n.md) | `pt-BR` and `en-US` catalogs, locale persistence, formatting rules, and adding locales |
| [`docs/accessibility.md`](docs/accessibility.md) | Normative accessibility criteria |
| [`docs/responsiveness.md`](docs/responsiveness.md) | Normative responsive layout criteria |
| [`docs/performance.md`](docs/performance.md) | Normative frontend performance criteria |
| [`docs/competitive-benchmarking.md`](docs/competitive-benchmarking.md) | Feature comparison with other investment trackers and scope decisions |

## License

MIT. See [`LICENSE`](LICENSE).
