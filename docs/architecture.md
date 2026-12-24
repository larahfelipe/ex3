# Architecture

Who owns what, which way the dependencies point, and what does not belong in
each layer. What the entities mean is in [`domain-model.md`](domain-model.md);
the contract of each route is in [`api-inventory.md`](api-inventory.md).

## Map

```text
                    ┌─────────────────────────────────────────────┐
browser ───────────▶│ Frontend            web/src/app, components,│
                    │                     hooks, providers        │
                    ├─────────────────────────────────────────────┤
                    │ Next proxy          web/src/app/api/v1      │──┐
                    └─────────────────────────────────────────────┘  │ Bearer
                                                                     ▼
                    ┌─────────────────────────────────────────────┐
                    │ API        routes ▸ middleware ▸ controllers│
                    │            ▸ services                       │
                    ├──────────────────────┬──────────────────────┤
                    │ Domain               │ ports: MarketData-   │
                    │ pure computation     │ Provider, Economic-  │
                    │                      │ DataProvider         │
                    ├──────────────────────┼──────────────────────┤
                    │ Persistence          │ Market Data          │
                    │ infra/database       │ infra/market-data    │
                    └──────────┬───────────┴───────────┬──────────┘
                               ▼                       ▼
                          PostgreSQL        YH Finance · BCB SGS

Authentication cuts across the layers: cookie and redirect in the web, Bearer
in the proxy, verification in the API middleware, hashing and signing in infra.
```

| Layer | Code | May import | Never imports |
| --- | --- | --- | --- |
| Frontend | `web/src/app`, `components`, `hooks`, `providers`, `lib` | its own proxy, over HTTP | backend, database driver |
| API | `backend/src/routes`, `middleware`, `controllers`, `validation`, `services` | Domain, Persistence, Market Data | — |
| Domain | `backend/src/domain` | itself only | `@/infra`, `express` |
| Persistence | `backend/src/infra/database` | Domain | `express`, `@/services` |
| Market Data | `backend/src/infra/market-data` | Domain (the port it implements) | `express`, `@/services` |
| Authentication | `web/src/proxy.ts`, `web/src/lib`, `backend/src/middleware/AuthMiddleware.ts`, `backend/src/infra/cryptography` | the layer it lives in | — |

The last three columns are checkable by search, and the corresponding searches
return nothing today:

```sh
cd backend/src
grep -rl "from '@/infra" domain           # the domain does not reach infrastructure
grep -rl "from 'express'" domain services # neither domain nor service knows HTTP
grep -rl '@prisma/client' controllers     # no controller talks to the database
```

The only dependency on `@prisma/client` outside `infra/database` is
`Prisma.Decimal`, the numeric type the domain uses so that money is never
computed in floating point — a value, not database access.

## Frontend

**Responsibility:** render the state the API delivers and capture user intent.
It computes no domain number: average cost, market value, allocation and return
arrive ready, in the base currency the response states, and so do what a bill
still owes, a plan's balance and a report's totals; a chart turns an amount
into a number only to size a bar.

`web/src/app` is the App Router, in two groups: `(public)` with sign-in and
sign-up, `(protected)` with overview, assets, finances and account. `web/src/proxy.ts`
runs ahead of every page request, decides the session and emits the CSP with a
nonce. `components/ui` are primitives over Radix and Tailwind; `components` are
the product's composites. `providers/app-provider.tsx` wires the `QueryClient`,
the error boundary with `Suspense`, and the `Toaster`.

**Reading rule:** every browser request originates in a hook from
`web/src/hooks` over TanStack Query — no screen calls `fetch` on its own, and
every request that exists is inventoried in
[`data-fetching.md`](data-fetching.md). Accessibility, layout and frontend
performance criteria are in [`accessibility.md`](accessibility.md),
[`responsiveness.md`](responsiveness.md) and
[`performance.md`](performance.md).

**Proxy.** The Route Handlers under `web/src/app/api/v1` are the boundary: they
read the `httpOnly` session cookie, send `Authorization: Bearer` to the
backend and return the API's body. The browser never receives the token or the
backend URL — `API_URL` exists only on the Next server. A handler that merely
forwards delegates all of this to `forwardToApi`, in
`web/src/lib/api-proxy.ts`: it declares verb, path, query string and whether
there is a body to pass along. `sign-in`, `sign-up`, `sign-out` and
`session/expire` keep their own handler because they write or clear cookies.

## API

**Responsibility:** translate HTTP into a use case and a use case into HTTP. It
is the only layer that knows `Request` and `Response`.

| Module | Does | Does not |
| --- | --- | --- |
| `routes` | declares path, method and the middleware chain | logic |
| `middleware` | correlation and logging, helmet, CORS, body limit, rate limit, authentication, 404 and the error boundary | business rules |
| `controllers` | validates input with zod and calls a service | reach a repository or provider |
| `services` | orchestrates the use case: ownership, repositories, provider, database transaction | know HTTP |
| `validation` | zod schemas and the `validate` that turns a `ZodError` into a `ValidationError` | — |
| `errors` | the classes that name each failure category | respond |

Middleware order in `config/App.ts` is meaningful: logging comes first, so that
every request carries an id, including one that dies in CORS or in the rate
limiter; the error boundary comes last. The `{ code, message, details }`
envelope and the eight categories are in [`errors.md`](errors.md); the shape of
a log line is in [`observability.md`](observability.md).

Portfolio ownership is checked in a single place, `requireOwnedPortfolio` in
`services/PortfolioAccess.ts`: another user's portfolio answers as
non-existent, and no service repeats the query. The valuation use cases start
from `readPortfolioHoldings` and `quoteHoldings` (including
`quoteFixedIncomePositions`), in `services/portfolio/QuotedHoldings.ts`, which
read the portfolio's positions, batch exchange quotes from `MarketDataProvider`
and evaluate fixed-income curves via `GetEconomicSeriesService` in parallel.

Personal finance hangs off the user, not a portfolio: every finance list
filters by `userId`, and every write first finds its record by id together
with `userId`, inside the transaction that then changes it — a payment must
also be one of that bill's own, and a receipt one of that income entry's own —
so another user's record answers 404 like one that does not exist. A refused
write comes back from the repository as an outcome, and `financeRefusalError`
in `services/finance/FinanceRefusalError.ts` (together with income/card/budget
refusal mappings) turns it into a 400, 409 or 422
([`financial-management.md`](financial-management.md#api)).

**Read-only cross-domain aggregation.** `GetNetWorthService`
(`services/portfolio/GetNetWorthService.ts`) is the single cross-domain
aggregator: it delegates multi-portfolio valuation (and deterministic base
currency resolution) to `GetConsolidatedPortfolioService`, reads open financial
liabilities from `FinanceReportRepository.getOpenLiabilities` (after ensuring
due recurring expense occurrences exist through the current month), converts
foreign liability currencies via `MarketDataProvider` and combines both through
pure `calculateNetWorth` (`domain/NetWorth.ts`). Neither domain writes to the
other's tables.

**Explicit service composition.** Controllers and services are singletons with
`getInstance`, wired explicitly by hand in the `index.ts` of each controller
folder (`controllers/*/index.ts`). Services never instantiate or fall back to
default infrastructure singletons internally — every repository, provider and
collaborating service (such as `GetEconomicSeriesService`,
`GetConsolidatedPortfolioService` or `GetNetWorthService`) is passed in from
the composition root, keeping the dependency graph visible in one file per
subject and directly injectable in tests.

## Domain

**Responsibility:** the rules that define the product, as pure functions over
values. No I/O, no Prisma beyond the decimal type, no `Request`.

| Module | Rule it owns |
| --- | --- |
| `PositionLedger` | rebuilds the position from the ordered ledger (including `SPLIT`, `TRANSFER_IN`, `TRANSFER_OUT`), computes realized P&L and refuses an impossible ledger |
| `PositionValuation` | cost, market value and result of one position |
| `PortfolioValuation` | portfolio positions in the base currency, filtering, sorting and allocation |
| `PortfolioPerformance` | daily series of value, net contribution (including TWR-neutral transfers and reverse-split proceeds) and time-weighted return |
| `PerformanceStatistics` | drawdown, annualized time-weighted return, money-weighted return (only when provably unique) and annualized volatility of a performance series |
| `BrazilianCalendar` | ANBIMA DU/252 business-day calendar (fixed + Easter-derived national holidays, Consciência Negra from 2024+) and shared monthly IPCA daily business-day compounding factor |
| `FixedIncomeCurve` | Brazilian fixed-income mark-to-curve valuation (`PREFIXED`, `CDI_PERCENT`, `CDI_PLUS`, `SELIC_PLUS`, `IPCA_PLUS` with D−1 accrual), curve status, FIFO open-lot derivation and regressive IR tax estimation |
| `EconomicBenchmarks` | `series:CDI` / `SELIC` / `IPCA` benchmark index series and IPCA-deflated real return (`applyRealReturnDeflation`) |
| `AllocationTargets` | class targets and per-asset targets within each class (sums per class, `assetTargetClasses`), tolerance bands (`isOutsideBand`), gaps and contribution splitting (`scope=type`, or `scope=asset` in two levels) |
| `PortfolioGoals` | `NET_VALUE` and `MONTHLY_INCOME` goal progress, multi-currency conversion, compound `requiredMonthlyContribution` and month-by-month simulation (`simulateGoalProjection`) |
| `ConsolidatedPortfolio` | deterministic default base currency selection, multi-portfolio aggregation, symbol merging and concentration metrics (`largestPosition`, `topFiveShare`, `hhi`) |
| `NetWorth` | read-only net worth snapshot combining consolidated investment assets with open financial liabilities |
| `PriceHistory` | the window of days still missing and the cut by closing price |
| `CalendarDay` | a due date as a UTC calendar day: parsing, month arithmetic that holds the month's end, and leap years |
| `FinanceMoney` | finance amounts at the currency's minor units without floating point, the split of a total into installments and a series' monthly equivalent |
| `ExpenseSettlement` | what a bill has settled and still owes, and the status derived from it |
| `CardStatement` / `CardStatementSummary` | statement cycle due-date mapping, statement grouping by month and currency, limit usage (`committedLimit`, `availableLimit`, `limitUsageRatio`), currency-safe batch payment totals and statement alert summaries |
| `InstallmentSchedule` | a plan's due dates at its frequency, its progress — paid, balance, next due, completion — and which installments a reschedule may move |
| `Recurrence` | a series' occurrence days, weekly, monthly or yearly, the next one and the series' status |
| `FinanceIncome` | income receipt settlement, income status derivation and multi-month projected cash flow (`startsFromZero`, `overdueCarryIn`) |
| `FinanceBudgets` | accrual/purchase-date expense attribution, multi-month chained rollover (`rolloverNegative`), budget status thresholds and `BUDGET_WARNING` / `REACHED` / `EXCEEDED` alerts |
| `FinanceAggregates` | the overview's and reports' totals, months and category shares from the persisted rows |
| `FinanceNotifications` | bill-level overdue and due-soon notification derivation, keys, ordering and visibility against read/dismissed marks |
| `Theme` / `Locale` | supported UI theme (`dark`, `light`, `system`) and locale (`pt-BR`, `en-US`) values |
| `models` | the domain types, independent of database rows |
| `MarketDataProvider` / `EconomicDataProvider` | the **ports** market quotes, FX rates and official macroeconomic series come in through, defined here and implemented outside |

It is the most tested layer and the cheapest to test: the unit tests exercise
these modules with no database, no network and no real clock.

## Persistence

**Responsibility:** store and retrieve state, and be the only place in the code
that speaks SQL or Prisma.

`PrismaClient` is the singleton that loads the `@prisma/adapter-pg` adapter and
exposes `runSerializable`, which runs an operation in a serializable
transaction and retries it up to three times when Postgres aborts it on a write
conflict. Each repository covers one aggregate (`User`, `Portfolio`, `PortfolioGoal`,
`Asset`, `Transaction`, `TransactionImport`, `Instrument`, `MarketQuote`,
`ExchangeRate`, `EconomicSeries`) and converts a row into a domain model — a
decimal becomes a string, never a `number`. `FixedIncomeSpec` and
`InstrumentAlias` are persisted alongside `AssetRepository` and
`InstrumentRepository`, and `AssetAllocationTarget` alongside
`PortfolioRepository`. When an operation spans more than one table it runs in a
serializable transaction: opened by the repository itself, as in
`UserRepository.delete`, or received as a `TransactionClient` from the larger
operation, as in `TransactionRepository`.

Personal finance has its own repositories — `Expense`, `InstallmentPlan`,
`RecurringExpense`, `CreditCard`, `FinanceIncome`, `CategoryBudget`,
`FinanceNotification` and `FinanceReport` (which reads aggregates, open
liabilities and reminder settings) — sharing row conversion and change history
in `FinanceRecords.ts`.

**Shared payment helper (`ExpensePaymentHelpers`).** `recordExpensePaymentInTx`
(`backend/src/infra/database/ExpensePaymentHelpers.ts`) encapsulates the
in-transaction payment recording path (cancelled/settled guards, minor-unit
precision check, `settleExpense` recomputation, `expense_payments` insert,
`expenses` settlement update and `PAYMENT_RECORDED` `FinanceEvent` audit). Both
single-bill payments (`ExpenseRepository`) and atomic batch credit card
statement payments (`CreditCardRepository.payStatement`) call it inside their
own serializable `TransactionClient`, preventing drift between the two flows.

Every write to a bill, plan, series, income entry, receipt or statement payment
opens a serializable transaction so child rows and `finance_events` commit
together; reminder settings and category budgets upsert on their own. None of
these repositories writes to an investment table; `UserRepository.delete`
removes all investment tables, private instruments and `FixedIncomeSpec`, user
and private-instrument `InstrumentAlias` rows (including aliases pointing to
catalog instruments), and every personal finance table in the same serializable
transaction.

The schema and the migrations live in `backend/prisma`. No domain write happens
outside a transaction when it touches more than one table: recording a
transaction, deleting an asset and deleting an account are atomic.

## Market Data

**Responsibility:** obtain prices and exchange rates from outside without that
leaking into the domain.

`YahooFinanceProvider` implements the `MarketDataProvider` port: it translates a
catalog symbol into the provider's symbol, sends the key only in the header of
the provider's own origin, refuses redirects and validates everything it
receives with zod — a provider response is untrusted input. It caches a quote
for 60s, joins a symbol already in flight — and, for history, a window already
in flight — into the same request, caches an empty history window for one hour
and, after a failure, answers for 30s with the last observed quote instead of
insisting, recording `quote_provider_unavailable`; a `429`, from any endpoint,
pauses it for as long as `Retry-After` asks. No more than four requests go out
at once, those to the quote endpoint ahead of histories and profiles. It also
resolves tickers across the listings the provider carries — name, class, market
and currency, from the same quote request, several tickers per request, only in
the currency a caller names, each answer cached for one hour — and the sector,
from the asset profile, so that registering an instrument does not ask the user
for those attributes.

An import resolves its tickers through the same `YahooFinanceProvider`, as the
asset search and registering an asset by hand do: its new tickers in one search,
and the sector of each new stock from its asset profile. Quotes and history come
from Yahoo as well.

A provider failure never becomes a 500: the port answers `not-found`,
`unavailable` or `range-not-served`, and the service omits from the body the
field that depended on that price, keeping the 200. Daily closes are persisted
(`MarketQuoteRepository`, `ExchangeRateRepository`) and only the missing days
are requested.

### Banco Central do Brasil SGS (`BcbSgsProvider`)

`BcbSgsProvider` (`backend/src/infra/market-data/BcbSgsProvider.ts`) implements
the `EconomicDataProvider` port against the public, keyless Banco Central do
Brasil SGS API (`https://api.bcb.gov.br/dados/serie/bcdata.sgs.{code}/dados?formato=json`):

* **Series codes:** `CDI` → `12` (daily DI rate), `SELIC` → `11` (daily Selic
  rate) and `IPCA` → `433` (monthly consumer inflation index).
* **Resilience and validation:** splits ranges longer than 5 years
  (`MAX_WINDOW_YEARS`) into sequential chunks, sets an 8-second timeout
  (`REQUEST_TIMEOUT_MS`), refuses redirects, validates every `{ data, valor }`
  row with zod, joins identical concurrent requests (`inFlight`), pauses for
  30 seconds after an HTTP error, timeout or invalid payload (logging
  `economic_series_provider_unavailable`), and answers `{ outcome: 'unavailable' }`
  without failing the caller. Disabled by default when `NODE_ENV === 'test'`.
* **Postgres caching, gap detection and negative caching
  (`GetEconomicSeriesService`, `EconomicSeriesRepository`):**
  * Observed points are stored permanently in `economic_series_points` with
    `skipDuplicates: true` on `(series, date, source)`.
  * Before calling BCB, `GetEconomicSeriesService` computes exact missing spans:
    Brazilian business-day spans (`BrazilianCalendar.isBrazilianBusinessDay`)
    up to `previousBrazilianBusinessDay(today)` for daily `CDI`/`SELIC`, and
    missing calendar months up to the expected publication month (month `−1`
    from day 15 onward, else month `−2`) for `IPCA`.
  * `economic_series_sync` stores `{ series, source, fetchedThrough, checkedAt }`
    (where `fetchedThrough` only moves forward) as a negative cache: missing
    spans already covered by `fetchedThrough` after the oldest stored point are
    skipped for 6 hours (`NEGATIVE_CACHE_TTL_MS`), and after the TTL expires
    only spans inside the recent publication window (last 7 days for daily
    series, last 2 months for IPCA) are re-checked — avoiding repeated upstream
    calls for unscheduled holidays or historical gaps while still picking up
    delayed publications.

## Authentication

**Responsibility:** prove who the caller is on every request, and revoke the
session when the user says so.

| Point | What it decides |
| --- | --- |
| `web/src/proxy.ts` | a protected route without a valid token redirects to sign-in, carrying the requested path in `next` and, when a token or a session marker exists, `reason=session-expired`; an expired token is cleared |
| `web/src/lib/session.ts` | writes the `httpOnly` cookie with the token's own expiry |
| `web/src/app/api/v1/**` | attaches `Authorization: Bearer`; with no cookie, answers 401 without calling the backend |
| `backend/src/middleware/AuthMiddleware.ts` | verifies the signature and compares the `sessionVersion` claim against the user's row |
| `backend/src/infra/cryptography` | `Jwt` signs and verifies; `Bcrypt` derives and checks the password |

The session is stateful on purpose: sign-in, sign-out and a password change
increment `sessionVersion` and invalidate every token issued earlier. The
decisions, and what has already been fixed, are in
[`authentication.md`](authentication.md).

## How a request crosses the system

`GET /v1/portfolio/positions`, from click to body:

1. The `usePositions` hook asks Next itself for `/api/v1/portfolio/positions`.
2. The Route Handler reads the cookie, builds `Authorization: Bearer` and calls
   the backend.
3. `requestLogMiddleware` assigns the request id and installs the `finish`
   listener; helmet, CORS, body limit and rate limit run next.
4. `portfolioRouter` matches the path and runs `authMiddleware`, which resolves
   `req.user`.
5. The route's handler composes repositories, service and controller, and
   delegates.
6. The controller validates the query with zod and calls `execute` with the
   authenticated `userId` — never with an id taken from the body.
7. The service confirms portfolio ownership, reads assets and ledger, asks the
   port for quotes and exchange rates, and hands the values to the domain
   functions.
8. The controller answers `200` with the page; a typed error at any point rises
   to the error boundary and becomes an envelope.
9. When the response finishes, one log line goes out with id, route, status,
   duration and the error code, if there was one.

## Known limits

* Routes register their handlers with `as Application` in 101 places, 53 of
  them in `FinanceRoutes.ts`, which follows the existing routes: the
  controllers return `Promise<Response>`, and the Express 5 signature expects
  `void`. `HealthRoutes.ts` shows the way without the cast — respond and return
  `void`.
* Per-use-case composition is written by hand in the controllers' `index.ts`.
  It is explicit and needs no injection container, at the cost of repetition
  when a service gains a dependency.
* The frontend's unit tests cover formatting, dates, decimals, error wording,
  the catalogs and component markup; there is no browser or end-to-end
  runner. Its gates are `lint`, `typecheck`, `test` and `build`.
