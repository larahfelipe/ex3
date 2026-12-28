# Domain model

The conceptual contract of the investment domain: what each entity represents,
who owns it, where its values come from and what it is not. The Prisma schema,
the services and the API follow this document; a divergence between them and the
document is a defect on one of the two sides and is resolved explicitly.

The mathematical definition of each metric derived from these entities —
average cost, cost, P&L, allocation, performance, income and benchmarks — is in
[`financial-rules.md`](financial-rules.md).

Personal finance — bills, installment plans, recurring expenses, credit cards,
personal income, recurring income, cash flow and monthly category budgets — is
a separate domain, owned directly by the `User` and related to no entity here:
an expense is not a transaction, and a payment never moves a position. The only
cross-domain read is `GET /v1/net-worth`, which combines consolidated investment
value with open liabilities without coupling writes. Its full operational rules
are in [`financial-management.md`](financial-management.md), with the entity
summary below.

## Entities

```text
User
 ├── Portfolio ─┬── Transaction ──► Instrument ─┬── MarketQuote
 │              ├── Position ─────► Instrument  ├── FixedIncomeSpec (0..1)
 │              ├── AllocationTarget            └── InstrumentAlias (0..N)
 │              ├── AssetAllocationTarget ──► Instrument
 │              ├── PortfolioGoal
 │              ├── TransactionEvent ──► Instrument, TransactionImport
 │              └── TransactionImport ◄── Transaction (importId)
 ├── Invitation (issued, 0..N; redeemed, 0..1)
 └── (Personal finance: Expense, ExpensePayment, InstallmentPlan,
      RecurringExpense, CreditCard, IncomeEntry, IncomeReceipt,
      RecurringIncome, CategoryBudget, FinanceEvent, FinanceSettings,
      FinanceNotificationMark)

Standalone market / macro series:
  ExchangeRate · EconomicSeriesPoint · EconomicSeriesSync
```

| Entity | Responsibility | Owner | Identity |
| --- | --- | --- | --- |
| `User` | Identity, name, language, theme, credentials and session. | — | `id`; unique `email` |
| `Invitation` | A single-use code that lets one person create an account: its digest, last four characters, expiry, who issued it (`null` from the server command) and who used it. See [Invitations](authentication.md#invitations). | an administrator, or none | `id`; unique `codeDigest`; unique `usedById` |
| `Portfolio` | Groups a user's ledger and positions under a base currency. It is the access boundary: every financial resource is resolved through the authenticated user's portfolio. | a `User`, who may have several | `id`; unique `(userId, nameKey)` |
| `Instrument` | The tradable market asset or fixed-income security: stock, ETF, fund, REIT, crypto, bond, treasury, cash, other. From the global catalog, shared by every user, or private to whoever registered it. | none in the catalog; a `User` when private | `(ownerId, symbol)`, with the catalog counted as a single owner (`NULLS NOT DISTINCT`) |
| `FixedIncomeSpec` | Contractual accrual terms for a private Brazilian fixed-income instrument (`BOND`, `TREASURY`, or `CASH`), used for mark-to-curve valuation and tax estimation. | the instrument's `User` | `instrumentId` (1:1 with `Instrument`) |
| `InstrumentAlias` | Ticker migration history mapping an `oldSymbol` to its successor `instrumentId`, either user-scoped (`userId`) or catalog-wide (`userId = null`). | a `User`, or none in the catalog | `id`; unique `(userId, oldSymbol, instrumentId)` with `NULLS NOT DISTINCT` |
| `Transaction` | A financial event of a portfolio over an instrument. The source of truth of every movement. | a `Portfolio` | `id` |
| `Position` | How much of an instrument a portfolio holds and at what cost. A projection derived from the transactions, never edited directly. | a `Portfolio` | `(portfolioId, instrumentId)` |
| `AllocationTarget` | The share of a portfolio's value one asset class should hold, with an optional `tolerance` band. A portfolio's class targets form one plan that adds up to 100%. See [Target allocation](#target-allocation). | a `Portfolio` | `(portfolioId, type)` |
| `AssetAllocationTarget` | The share of its class (`Instrument.type`) one instrument of a portfolio should hold, with an optional `tolerance` band. Each class with asset targets forms its own plan that adds up to 100%. See [Target allocation](#target-allocation). | a `Portfolio` | `(portfolioId, instrumentId)` |
| `PortfolioGoal` | A portfolio's wealth (`NET_VALUE`) or passive income (`MONTHLY_INCOME`) target, with currency, optional target date and optional expected annual return. See [Portfolio goals](#portfolio-goals). | a `Portfolio` | `id` |
| `TransactionImport` | One file imported into a portfolio: its name, digest, formats, counts and the positions it opened, kept after an undo with `undoneAt`. See [`transaction-import.md`](transaction-import.md). | a `Portfolio` | `id` |
| `TransactionEvent` | One entry of a position's change history: a transaction added, edited or deleted, with its values, or a file imported or an import undone, with how many of the position's transactions it recorded or removed. Append-only. See [Transaction history](#transaction-history). | a `Portfolio` | `id`; unique `sequence` |
| `MarketQuote` | The close of one trading day of an instrument, with currency and source. | — | `(instrumentId, timestamp, source)`, with `timestamp` at the start of the day in UTC |
| `ExchangeRate` | The daily close of a currency pair against a base currency, with source. | — | `(currency, baseCurrency, timestamp, source)`, with `timestamp` at the start of the day in UTC |
| `EconomicSeriesPoint` | One observation of an official Brazilian macroeconomic index (`EconomicIndex`: `CDI`, `SELIC`, `IPCA`) on a calendar day. | — | `id`; unique `(series, date, source)` |
| `EconomicSeriesSync` | Per-index sync watermark (`fetchedThrough`, `checkedAt`, `source`) used for negative caching and gap detection against BCB SGS. | — | `series` (`EconomicIndex`) |

### Referential integrity

Every relation is a database foreign key (since migration
`20261223000000_foreign_keys`; before it, Prisma's `relationMode = "prisma"`
emulated them in the client and nothing checked inserts or raw SQL). That
includes each record's owner: `userId` on every personal finance table,
`Instrument.ownerId` and `InstrumentAlias.userId` reference `users`.

* **Delete:** refused while a row is referenced (`ON DELETE RESTRICT`), for
  optional relations too. Prisma's default for those, `SET NULL`, would turn a
  private instrument or alias into a catalog one and detach transactions from
  their import, so it is not used. Every delete path removes children first:
  account deletion table by table (the account's used invitations are kept, with
  the reference cleared), a portfolio with its ledger, a plan or series
  with its occurrences. Credit cards are archived (`deletedAt`), not deleted.
* **Update:** `ON UPDATE CASCADE`, Prisma's default; no code changes an `id`.
* **Not enforced by a key:** that a child's `userId` equals its parent's (a
  payment and its expense, an expense and its card), that a transaction's
  private instrument belongs to the portfolio's owner, `FinanceEvent.recordId`
  (it points at one of several tables), `TransactionEvent.transactionId` (the
  event of a deleted transaction outlives it) and
  `TransactionImport.openedInstrumentIds` (an array). The services check
  ownership before linking.
* **A refusal at run time:** a write that loses a race with a delete — a goal
  added to a portfolio another tab is deleting — is refused by the key and
  answered `409 CONFLICT` with `DatabaseMessages.REFERENCE_CHANGED`, writing
  nothing, and logged as `foreign_key_conflict`. Inside a serializable
  transaction, Postgres reports the same race as a serialization failure, which
  `runSerializable` retries; the retry then finds the parent gone.

## User

**A name in two parts.** `firstName` and `lastName` are stored as given,
trimmed, up to 255 characters each. The last name is optional — not every name
has one — and an empty one is stored as `null`. `name`, the full name that every
screen and message reads, is never sent: `personNames`, in
`domain/PersonName.ts`, writes it with its parts, joined by `fullName` — the
parts held, one space apart — and leaves it `null` when the account holds
neither. A change that carries one part keeps the other.

**Accounts from before the split.** The migration
`20261029000000_user_first_last_name` keeps each stored `name` whole, trimmed, as
its account's `firstName`, with no `lastName`: no split is right for every name,
and the full name read from it is the one the account already had. The person
can split it on the account screen.

**A language of its own.** `locale` holds the interface language the person
last picked, `pt-BR` or `en-US` (`domain/Locale.ts`, the web's `LOCALES`), and
`null` until they pick one; sign-up sets none. A change that carries none keeps
it, and nothing clears it. The web applies it at sign-in; see
[`i18n.md`](i18n.md#the-accounts-language).

**A theme of its own.** `theme` holds the interface colour scheme the person
last picked — `dark`, `light` or `system` (`domain/Theme.ts`) — and `null`
until they pick one; sign-up sets none. A `PATCH /v1/user` that carries no
`theme` keeps the saved value, nothing clears it, and any value outside the
three (including `null`) answers `400`. Every user response carries `theme`.

**The getting-started guide, hidden once.** `gettingStartedDismissed` starts
`false` and turns `true` when the person hides the overview's getting-started
guide; a `PATCH /v1/user` takes only `true`, so nothing in the API shows the
guide again, and a change that carries none keeps it. The migration
`20261224000000_user_getting_started_dismissed` adds it as `false` to every
account; a dismissal the web kept in the browser before it moves to the account
the next time that browser opens the overview.

## Portfolio

Every account has at least one portfolio: sign-up creates the first, with the
name registration gives it or `Main`, and deleting the last one answers `422`.
Deleting a portfolio removes its positions, transactions, imports, class target
allocations (`AllocationTarget`), per-asset target allocations
(`AssetAllocationTarget`) and goals (`PortfolioGoal`) in the same serializable
transaction; the instruments stay registered. `name` changes at any
time, and `baseCurrency` only while the portfolio has no transaction (`422`),
because the web records a new transaction in the base currency and a position
already open in another currency would refuse the write
(`CURRENCY_MISMATCH`). There is no cap on portfolios per account (TD-011).

**A name unique per owner.** The name is stored normalized by
`normalizePortfolioName` (`backend/src/domain/PortfolioName.ts`): NFC form, each
run of spaces becomes one space, no surrounding spaces; the typed case is kept.
`nameKey`, the normalized name in lowercase (`portfolioNameKey`), is unique per
`userId`: two names that differ only in case or spacing are the same name to the
owner, and different users may repeat names. The unique index is the only
authority — of simultaneous creations or renames with the same name, exactly one
passes — and the violation becomes a `409` with `details` on `name`. Renaming to
one's own name in another case keeps the key and passes. Before sending, the web
checks the names of the portfolios the screen loaded and those the API has
already refused in the open dialog; the rest only the API knows.

**Settings.** Each portfolio carries five settings, chosen on creation and
changed at any time by `PATCH /v1/portfolio` (one field alone is enough; `null`
clears the optional ones):

| Field | Values | Default | Effect |
| --- | --- | --- | --- |
| `description` | 1 to 280 characters, trimmed, or `null` | `null` | Shown on the portfolio's card and in the portfolio switcher |
| `color` | one of `orange`, `sky`, `emerald`, `violet`, `amber`, `rose`, `teal`, `indigo`, `lime`, `fuchsia`, or `null` | `null` | Marks the portfolio in the list, the consolidated view and the net worth; the web draws it with the chart tokens `chart-1`…`chart-10` |
| `hideClosedPositions` | boolean | `false` | The web lists only the positions with units on the assets screen and the overview; a switch on both, "Hide closed positions", saves this setting as soon as it is flipped |
| `includeInConsolidated` | boolean | `true` | `false` leaves the portfolio out of the consolidated view and the net worth |
| `benchmark` | a market symbol of up to 16 characters, upper-cased, or `series:CDI`, `series:SELIC` or `series:IPCA`, or `null` | `null` | The portfolio's default benchmark for the performance chart; the format and normalization are those of the performance endpoint's `benchmark` |

The settings are presentation and aggregation choices: none changes a
transaction, a position or a valuation. `hideClosedPositions` is applied by the
web, so the API keeps listing every
position the request asks for, and the performance endpoint compares only with
the benchmark the request names, whatever the stored `benchmark`. The API checks
the benchmark's format, not that a quote exists for it. The database enforces
the description length, the colour list and the benchmark length with `CHECK`
constraints, besides the request validation. On the web, the return view of the
portfolio's performance chart, and of its assets', compares with the stored
`benchmark` while the address names none; `benchmark=none` in the address shows
no comparison instead. The settings dialog and "Use as default" beside the
chart's picker set it, and a default with no quotes draws the portfolio alone
with a note.

**Main portfolio.** Each account has one main portfolio (`isMain`), the one
the web opens while no choice is stored:

* The sign-up's portfolio is the main one, and so is a portfolio created while
  the account has none.
* `isMain: true` on `POST /v1/portfolio` or `PATCH /v1/portfolio` gives the role
  to that portfolio and takes it from the previous one in the same serializable
  transaction; a portfolio that already holds it stays as it is. `isMain: false`
  answers `400`: the role only moves by going to another portfolio.
* Deleting the main portfolio gives the role to the first remaining one in the
  listing order, in the same transaction, and the response names it in
  `newMainPortfolio`, which is `null` when the role did not move.
* `GET /v1/portfolios` lists the main portfolio first, then the others in the
  owner's order (below).
* The partial unique index `portfolios_one_main_per_user` lets the database hold
  at most one per user, and the writes above keep at least one. Migration
  `20261223020000_main_portfolio` made each account's oldest portfolio, the one
  the web opened by default until then, its main one, so no account's default
  changed.

**Order.** The owner arranges their portfolios with `PUT /v1/portfolios/order`
(`{ portfolioIds }`), which must list each of their portfolios exactly once: a
list that leaves one out, as one read before another tab created a portfolio
would, or that names another user's, answers `409` and changes nothing. Each
portfolio keeps its place in `displayOrder`, internal to the API, and the
listing, the consolidated view and the net worth follow it, with the main
portfolio always first; a portfolio that stops being main returns to its place.
A new portfolio goes to the end. Migration
`20261223030000_portfolio_display_order` numbered each account's portfolios in
creation order, the order they were listed in until then; places that tie fall
back to creation order. On the web, "Arrange" on the portfolios screen, shown
from three portfolios on, since with fewer the main one leaves nothing to move,
reads every page of the listing and sends the whole order, the main portfolio
first; a `409` reloads the current list with what changed and asks for the
order to be saved again.

**Active portfolio.** The web operates one portfolio at a time: the one chosen
on the portfolios screen, kept in the browser's `localStorage`
(`ex3:active-portfolio`), or the main one while no choice exists, so making
another portfolio main moves the default but not a choice already stored. A choice the API
no longer resolves, because the portfolio was deleted or belongs to another
account, is discarded, and sign-out clears it. The choice is a display
preference only: the API resolves each portfolio through the authenticated user.

## Instrument catalog

An instrument belongs to the catalog, with no owner and shared by every
portfolio, or is private, with `ownerId` on the user who registered it and
visible to them alone. Deleting the account of someone who holds a catalog
instrument keeps the instrument; deleting the account of a private instrument's
owner removes the instrument, its `FixedIncomeSpec`, its `InstrumentAlias` rows
and its quote series in the same transaction. In addition, account deletion
removes every `InstrumentAlias` row created by the user (`userId = id`),
including aliases pointing to shared catalog instruments, so no user-scoped
migration record survives account erasure (LGPD cleanup).

| Field | Rule |
| --- | --- |
| `symbol` | identity, unique per scope and never changed; uppercase letters and digits only (`^[A-Z0-9]+$`), up to 6 characters (`InstrumentLimits.SYMBOL_MAX_LENGTH`) for standard market tickers and up to 16 characters (`InstrumentLimits.FIXED_INCOME_SYMBOL_MAX_LENGTH`) for private fixed-income instruments registered with `fixedIncome` |
| `name` | up to 120 characters |
| `type` | `STOCK`, `ETF`, `FUND`, `REIT`, `CRYPTO`, `BOND`, `TREASURY`, `CASH` or `OTHER` |
| `market` | trading market: `B3`, `NYSE`, `NASDAQ` or `CRYPTO`, the ones the quote provider prices; `null` for private fixed-income instruments valued on a curve |
| `currency` | quote currency, ISO 4217 code; the market's, when the market quotes in a single one; `BRL` for Brazilian fixed-income specifications |
| `sector` | optional, up to 60 characters |
| `country` | optional, two-letter code |

**Identity.** For each user, a symbol names a single instrument: their private
one, if it exists, otherwise the catalog's. The unique index `(ownerId, symbol)`
is the only authority over this and is created with `NULLS NOT DISTINCT`, which
Prisma does not declare: without it each catalog row, with a null `ownerId`,
would be distinct from the others and the catalog could repeat a symbol. Of
simultaneous registrations of the same symbol, exactly one writes. The market
does not enter the identity, because the asset, position and transaction routes
address the instrument by symbol; the same ticker in two markets is TD-067.

**Market currency.** `B3` quotes in `BRL`, `NYSE` and `NASDAQ` in `USD`, and
`CRYPTO` in the currency registration chooses, because the pair requested from
the provider carries it. Registration or a correction in another currency
answers `422` (`CURRENCY_MISMATCH`), since the instrument would be valued in the
wrong currency; an instrument migrated without `market` or `currency` is not
restricted.

**Who writes.** Only an admin registers and corrects catalog instruments; a
write to the catalog by another user receives 403. Any authenticated user
registers a private instrument when opening the asset (`POST /v1/assets/create`
with `listing`), from what the quote provider lists under the symbol in the
chosen market and currency: name, class and sector never come from the client.
Only the owner corrects it. Registration refuses with `409` a symbol the catalog
already has (`ALREADY_EXISTS`), because the asset should come from the catalog,
and one the user has already registered (`PRIVATE_ALREADY_EXISTS`). Another
user's private instrument is invisible: listing it, opening it as an asset or
correcting it answers as a non-existent symbol, 404. The web adds an asset
through a single search: the instruments the user already sees, with the
*Private* badge on their own, and the provider's listings under the term as a
ticker, with the *New* badge.

**Private instrument and catalog.** A private instrument whose symbol an admin
later registers in the catalog stays with its owner and hides the catalog's from
them, with the same series and the same positions; the catalog does not absorb
private instruments.

**One position per instrument.** A portfolio has at most one position per
instrument, and several portfolios may hold a position in the same instrument.
Transactions reference the portfolio and the instrument.

### Fixed-income specification (`FixedIncomeSpec`)

A private Brazilian fixed-income security is created through `POST /v1/asset`
with `fixedIncome` (mutually exclusive with `listing`). It registers a private
`Instrument` (`ownerId = userId`, `market = null`, `currency = 'BRL'`, `type`
in `BOND`, `TREASURY`, or `CASH`, symbol up to 16 uppercase letters and digits)
paired 1:1 with a `FixedIncomeSpec` row in `fixed_income_specs` and opens a
position in the portfolio in one serializable transaction.

| Field | Rule |
| --- | --- |
| `indexer` | `FixedIncomeIndex`: `PREFIXED`, `CDI_PERCENT`, `CDI_PLUS`, `IPCA_PLUS` or `SELIC_PLUS` |
| `rate` | `DECIMAL(38,18)`, strictly positive (`rate > 0`, enforced by `fixed_income_specs_rate_check` and API validation): annual percentage rate for `PREFIXED` and spread for `CDI_PLUS` / `SELIC_PLUS` / `IPCA_PLUS`, or percentage of CDI (e.g. `110` for 110% of CDI) for `CDI_PERCENT` |
| `issueDate` | mandatory calendar day (`DATE`, `YYYY-MM-DD`); the curve accrues from `P(issueDate) = 1` |
| `applicationDate` | optional calendar day (`DATE`); when set, `applicationDate >= issueDate` (enforced by `fixed_income_specs_application_check`) and, if `maturityDate` is set, `applicationDate < maturityDate` (API validation). Used as fallback holding-period start for IR estimation when no open lots exist |
| `maturityDate` | optional calendar day (`DATE`); when set, `maturityDate > issueDate` (enforced by `fixed_income_specs_maturity_check`). Accrual stops at `maturityDate` |
| `liquidity` | optional descriptive string up to 60 characters (e.g. `D+0`, `At maturity`) |
| `isTaxExempt` | boolean, defaults to `false` (for LCI, LCA, CRI, CRA or incentivized debentures exempt from Brazilian income tax) |

The owner can update `name`, `type` (`BOND`, `TREASURY`, `CASH`) or any
`FixedIncomeSpec` attribute via `PATCH /v1/asset/:symbol` with `fixedIncome`
(mutually exclusive with `newSymbol`). Date invariants are validated against
the merged effective dates; attempting to update fixed-income terms on a
non-owned or non-fixed-income instrument answers `422`.

### Ticker migration history (`InstrumentAlias`)

`InstrumentAlias` (`instrument_aliases` table) records historical symbol
mappings (`oldSymbol` → `instrumentId`, with `effectiveAt` and optional
`userId`).

* When a user migrates an asset via `PATCH /v1/asset/:symbol` with `newSymbol`,
  the repository moves the portfolio's transactions, position and any
  `AssetAllocationTarget` rows to the destination instrument and records
  `(userId, oldSymbol, newInstrumentId)` in `instrument_aliases` inside the
  same serializable transaction.
* The unique index `(userId, oldSymbol, instrumentId)` is created with
  `NULLS NOT DISTINCT` (in SQL migration, because Prisma cannot declare it),
  ensuring each user — and the shared catalog (`userId = null`) — stores at
  most one alias per `(oldSymbol, instrumentId)`.
* Reads (`InstrumentRepository.getAliasesForInstrument` and transaction
  imports) resolve user-owned aliases ahead of catalog aliases, newest
  `effectiveAt` first. `GET /v1/portfolio/positions/:symbol` includes `aliases`
  when any exist for the instrument.
* On account deletion (`UserRepository.delete`), every alias where
  `userId = id` or `instrument.ownerId = id` is deleted in the same
  serializable transaction, preventing user-created aliases on catalog
  instruments from persisting after account removal.

**Data predating the catalog.** The migration created one instrument per
existing symbol, with `name` equal to the symbol, type `OTHER` and the remaining
fields empty. That is why `market` and `currency` are optional in the database
although mandatory on registration, and it falls to an admin to complete those
instruments before any calculation that depends on the currency. Symbols stored
before the allowlist (e.g. `BRK.B`) remain in the catalog and in the portfolios
that held them, but they cannot be opened in another portfolio or registered
again. The migration aborts without changing anything if a transaction exists
with no corresponding asset.

## Transaction

Every transaction belongs to a portfolio and references an instrument; the
position it moves is that of `(portfolioId, instrumentId)`.

| Field | Rule |
| --- | --- |
| `type` | one of the types in [Effect of each type](#effect-of-each-type) |
| `quantity`, `unitPrice` | positive decimals, stored separately; `unitPrice` may be zero in `BONUS`, `SPLIT` and `TRANSFER_OUT` (and omitted on `SPLIT`). For reverse splits (`SPLIT` with `quantity < 1`), optional `fractionProceeds` is normalized into `unitPrice` to carry auction proceeds of residual fractions; forward splits (`quantity ≥ 1`) forbid non-zero `unitPrice` and `fractionProceeds` |
| `fees`, `taxes` | non-negative decimals; zero when not given |
| `currency` | the operation's currency, ISO 4217 code |
| `executedAt` | when the operation happened, with time zone; mandatory and independent of `createdAt` |
| `broker` | optional, up to 60 characters |
| `notes` | optional, up to 500 characters |
| `importId`, `importKey`, `importedRow` | set only on an imported transaction: its import, the row's key, unique per portfolio, and the row as read (format, sheet, row number and cells); never in an API response, and kept when the transaction is edited |

**Income and bonus.** `DIVIDEND`, `JCP` and `INTEREST` record the income the
position pays: `quantity` is the number of units that generated it, `unitPrice`
the gross amount per unit, `taxes` the tax withheld and `fees` the charges, and
the net received is `quantity × unitPrice − fees − taxes`. Income does not
require units held on the date, because someone who sells after the entitlement
date still receives it. `BONUS` records the units received as a bonus, and
`unitPrice` is the cost attributed to each one, zero when there is none.

**One currency per position.** The transaction's currency need not be the
portfolio's base currency, but every transaction of a position uses the same
one, because average cost only adds amounts in the same currency. A transaction
in another currency is refused without writing anything.

**Data predating the transaction.** The migration renamed `amount` and `price`
to `quantity` and `unitPrice` and converted each `double` through the shortest
decimal representation that reproduces it, which is the value the API used to
return. Existing rows received `fees` and `taxes` of zero, `currency` equal to
the portfolio's base currency and `executedAt = createdAt`, and the positions
were rebuilt in decimal arithmetic. It aborts without changing anything if a
transaction exists with a type outside the list, with no portfolio, or with a
non-positive `amount` or `price` or one that `DECIMAL(38,18)` does not hold
without rounding; or if some ledger sells more than it holds, contains a type
the rebuild does not implement, or passes through a position outside
`DECIMAL(38,18)`.

### Transaction history

Every write to a position's ledger appends `transaction_events` rows in the
same serializable transaction as the write, so the history never disagrees with
the ledger:

| Write | Event | Stored |
| --- | --- | --- |
| A transaction added | `CREATED` | `transactionId` and `snapshot`, the values recorded |
| A transaction edited | `UPDATED` | `transactionId`, `snapshot` with the values after the edit, and `changes`, the `from` and `to` of each field that changed. An edit that changes no value records nothing |
| A transaction deleted | `DELETED` | `transactionId` and `snapshot`, the values it had |
| A file imported | `IMPORTED`, one per position the file recorded transactions in | `importId` and `transactionCount`, the transactions recorded in that position |
| An import undone | `IMPORT_UNDONE`, one per position it removed transactions from | `importId` and `transactionCount`, the transactions removed from that position |

A snapshot holds `type`, `quantity`, `unitPrice`, `fees`, `taxes`, `currency`,
`executedAt`, `broker` and `notes`. Decimals are stored as text with no
trailing zeros, so `10.50` over `10.5` is no change, and `executedAt` in UTC.
An import's transactions are not repeated one by one: its event names the
import, and the rows are in the ledger. `importKey` and `importedRow` never
enter the history. The check constraint `transaction_events_shape_check`
refuses a row whose columns do not match its type.

* **Order:** `sequence`, the order in which the events were written.
* **Immutable:** no code edits an event.
* **Kept:** the event of a deleted transaction, with its values, until the
  position is deleted.
* **Moved:** changing an asset's symbol moves its events with its transactions.
* **Deleted:** with the position, the portfolio or the account. An undo that
  deletes a position the import opened deletes that position's events too, and
  records no `IMPORT_UNDONE` there.
* **Start:** the history begins when migration
  `20261223010000_transaction_events` is applied. Transactions recorded before
  it have no `CREATED` event, and none is made up for them; the asset screen
  says so.

`GET /v1/transaction-events` (query `portfolioId`, `symbol`, `page`,
`pageSize`) lists one position's events, newest first, as
`{ items, page, pageSize, total, totalPages }`; an import event carries the
import's `id` and `fileName`. Another user's portfolio answers `404`, like
every portfolio-scoped route; a symbol with no events answers an empty page.

## Ledger and position

The position is a function of the portfolio's transactions on that instrument,
and of those alone: the same sequence of transactions always produces the same
`quantity`, the same `averageCost` and the same `investedValue`. Creating,
editing or deleting a transaction rebuilds the position and writes both in a
single database transaction.

The ledger's order is `executedAt`, then the write order, the `sequence` the
database assigns to each transaction. A transaction not yet stored comes after
the stored ones with the same `executedAt`. The rebuild sorts the ledger it
receives, so the order in which the transactions reach it does not change the
result.

**Data predating the position.** The migration that renamed `assets` to
`positions` rebuilt each position's `quantity`, `averageCost` and `balance` from
its transactions, in `createdAt`, `id` order, and replaced the stored value when
it diverged. It aborts without changing anything if some position's ledger sells
more than it holds. The migration that created `sequence` numbered the existing
transactions in `createdAt`, `id` order, the same one the ledger followed until
then, and no position changed. The migration that created `investedValue`
renamed `balance` and wrote `quantity × averageCost` into each position,
truncated at 18 places; it aborts without changing anything if any of those
products does not fit in `DECIMAL(38,18)`.

### Cost

* `investedValue = quantity × averageCost`, the cost of the units held, written
  into the position by the rebuild along with `quantity` and `averageCost`. The
  amount received in a sale does not enter it.
* **Weighted average cost.** A purchase adds to the quantity and to the total
  cost (`quantity × unitPrice + fees + taxes`). A sale reduces the quantity and
  removes `quantity × averageCost` from the total cost, without changing the
  average cost; the difference between the sale's net amount and that cost is
  realized profit.
* The method is the one used to assess capital gains on variable income in
  Brazil and is the only one compatible with a position that stores quantity and
  average cost, with no lots.
* A sale above the quantity held is refused without writing anything.

### Effect of each type

| Type | Quantity | Total cost |
| --- | --- | --- |
| `BUY` | adds | adds `quantity × unitPrice + fees + taxes` |
| `SELL` | subtracts | subtracts `quantity × averageCost`; generates realized profit |
| `DIVIDEND`, `JCP`, `INTEREST` | unchanged | unchanged; it is income |
| `SPLIT` | multiplies by split factor `quantity > 0`; reverse splits (`quantity < 1`) floor held units to whole units | adds `fees + taxes` and adjusts `averageCost`; on reverse splits with fractional auction proceeds (`fractionProceeds` / `unitPrice > 0`), allocates cost proportionally between retained whole units and sold fraction, realizing fraction P&L |
| `BONUS` | adds | adds `quantity × unitPrice + fees + taxes`, with `unitPrice` the attributed cost |
| `TRANSFER_IN` | adds | adds `quantity × unitPrice + fees + taxes` (`unitPrice > 0` origin cost required); TWR-neutral at day's market close |
| `TRANSFER_OUT` | subtracts | subtracts `quantity × averageCost`, with no realized profit (`unitPrice` may be zero); TWR-neutral at day's market close |
| `DEPOSIT`, `WITHDRAWAL`, `ADJUSTMENT` | see open decisions | see open decisions |

The API only accepts a type once its effect is defined here and implemented in
the position rebuild. Today it accepts 9 types (`RecordableTransactionTypes`):
`BUY`, `SELL`, `DIVIDEND`, `JCP`, `INTEREST`, `BONUS`, `SPLIT`, `TRANSFER_IN`
and `TRANSFER_OUT`; `DEPOSIT`, `WITHDRAWAL` and `ADJUSTMENT` remain in the
schema and are refused with `400`.

## Valuation

Valuation is not an entity. It is the computed result of a position against the
instrument's latest quote, at an instant:

| Result | Definition |
| --- | --- |
| `quote` | the provider's quote: `price`, `currency`, `timestamp` and `source` |
| `marketValue` | `quantity × price`, in the quote's currency |
| `profitLoss` | `marketValue − investedValue`; absent when the currency of the position's transactions is not the quote's, or the position has no transactions |
| `profitLossPercent` | `profitLoss ÷ investedValue`, as a fraction (`0.25` is 25%); absent when `profitLoss` is absent or `investedValue` is zero |

* `marketValue` and `profitLossPercent` are truncated toward zero at 18 places,
  and `profitLoss` is the exact difference.
* `investedValue` is in the currency of the position's transactions and
  `marketValue` in the quote's; in different currencies, comparing them would
  require a conversion (see
  [Values, currencies and dates](#values-currencies-and-dates)).
* An instrument with no quote and an unavailable provider arrive as `not-found`
  and `unavailable` on the asset, not as a request error.

None of this is stored as a source of truth, and the calculation stays in the
backend, in `backend/src/domain/PositionValuation.ts`: the frontend displays, it
does not calculate. `GET /v1/portfolio/positions` values a portfolio's
positions; the previous endpoint, `GET /v1/assets/valuations`, was removed
(TD-034).

### Portfolio overview

`GET /v1/portfolio/overview` consolidates a portfolio's positions in its
`baseCurrency`, in `backend/src/domain/PortfolioValuation.ts`:

| Indicator | Calculation |
| --- | --- |
| `heldPositionCount` | positions with units, always present: `0` separates the portfolio that holds nothing from the one that holds assets valued at zero |
| `totalValue` | the sum of `quantity × price × rate` of the quote's currency |
| `investedValue` | the sum of `investedValue × rate` of the transactions' currency |
| `profitLoss` | `totalValue − investedValue` |
| `profitLossPercent` | `profitLoss ÷ investedValue`, as a fraction |
| `dayChange` | `totalValue` minus the value at the previous close, the sum of `quantity × previousClose × rate` |
| `dayChangePercent` | `dayChange ÷` the value at the previous close, as a fraction |
| `quotedAt` | the earliest instant among the quotes of the positions with units and the rates of those quotes' currencies |

* The rate is the most recent exchange quote of the currency against the base,
  and 1 in the base itself. Every indicator uses the same rate, so neither the
  result nor the day's change reflects the exchange rate's movement (TD-022).
* An indicator is only returned when every position with units has what it uses:
  quote, currency rate and, in the day's change, `previousClose`. With something
  missing, it and whatever depends on it stay out of the response, with no
  error; a non-zero cost with no known currency leaves `investedValue` out.
* A position with no units enters neither the sum nor the query to the provider.
* A percentage with a zero base stays out. Totals and percentages are truncated
  toward zero at 18 places, and the differences are exact.
* A portfolio with no positions answers with totals of `0`, no percentages, and
  `heldPositionCount` `0`.
* `quotedAt` follows `totalValue`: it stays out when that does and when the
  portfolio has no position with units. A rate used by the cost alone, in the
  transactions' currency, does not enter. A quote the provider repeats after a
  failure (see Yahoo Finance) keeps the instant at which it was observed, so
  `quotedAt` may predate the query without the response indicating the failure.

### Portfolio positions

`GET /v1/portfolio/positions` lists a portfolio's positions in pages, with the
values in its `baseCurrency`, also in
`backend/src/domain/PortfolioValuation.ts`:

| Field | Calculation |
| --- | --- |
| `averageCost` | `averageCost × rate` of the transactions' currency |
| `marketPrice` | `price × rate` of the quote's currency |
| `marketValue` | `quantity × price × rate` of the quote's currency |
| `allocation` | `marketValue ÷ totalValue` of the overview, as a fraction |
| `profitLoss` | `marketValue − investedValue × rate` of the transactions' currency |
| `profitLossPercent` | `profitLoss ÷` the converted `investedValue`, as a fraction |

* The rate is the overview's, so no field reflects the exchange rate's movement
  (TD-022). A zero value needs no rate.
* A field whose input is missing stays out of the item, with no error: with no
  quote or no rate for the quote's currency, `marketPrice`, `marketValue`,
  `allocation` and the result go out; with no known currency or no rate for the
  transactions' currency, `averageCost` and the result go out.
* `allocation` is only emitted when the overview's `totalValue` exists and is
  not zero, so a position with units and no quote removes the allocation from
  every item.
* A position with no units is listed, with `marketValue` and `allocation` zero.
  The positions with units are quoted on every page, because the allocation
  depends on the total; the one with no units only when it is on the requested
  page or when the ordering is by a value.
* The default ordering is by `symbol`, ascending or descending, and does not
  depend on a quote, so a price change does not move a position between pages.
  By a value, the page is cut after valuing every position that matches the
  filters: a position without the value goes last in both directions, a tie
  follows the `symbol` order, and a price change may move a position between
  pages.
* `search` compares, case-insensitively, against `symbol` and `name`; `type`,
  against the instrument's class; and `status` separates the positions with
  units (`open`) from those without (`closed`). `total` and `totalPages` count
  the filtered positions only, and the allocation remains over the whole
  portfolio.
* `statusCounts` (`{ open, closed }`) counts the positions that match `search`
  and `type` by status, ignoring `status`, so a screen filtered to the open
  positions knows how many closed ones it leaves out. With
  `hideClosedPositions`, the web asks for `status=open` and says how many closed
  positions it hides; turning the setting off lists every position again.
* Values and fractions are truncated toward zero at 18 places, and the result is
  the exact difference.

`GET /v1/portfolio/positions/:symbol` describes one position with
`describePosition`, in the same file:

* The value fields are those of the item above, computed the same way. The
  allocation remains over the whole portfolio, so describing one position also
  quotes every position with units.
* `type`, `market`, `currency` and `sector` come from the catalog. `quote`
  carries the current quote in the currency it was quoted in, with no
  conversion, and stays out of the body when there is no quote.
* `dayChange` is `price − previousClose`, and `dayChangePercent` is
  `dayChange ÷ previousClose`, as a fraction, both truncated toward zero at 18
  places. With no `previousClose` both go out; with it at zero, only the
  percentage does.
* For a fixed-income instrument, the quote is computed on the ANBIMA DU/252
  accrual curve (`source: 'fixed-income-curve'`, see
  [Fixed income mark-to-curve](financial-rules.md#fixed-income-mark-to-curve)).
  `GET /v1/portfolio/positions` attaches `fixedIncomeCurveStatus` (`{ lastIndexDate,
  isPartial, isEstimated }`) to each fixed-income item, and
  `GET /v1/portfolio/positions/:symbol` includes both `fixedIncomeCurveStatus`
  and `fixedIncome` (the specification, `curveStatus` and, when units are held
  and priced, `taxEstimate`). When ticker migration aliases exist for the
  instrument, the detail also carries `aliases` (`[{ oldSymbol, effectiveAt }]`).

### Portfolio allocation

`GET /v1/portfolio/allocation` distributes a portfolio's value, in its
`baseCurrency`, by asset, type, sector and currency, also in
`backend/src/domain/PortfolioValuation.ts`:

| Distribution | Key of each group |
| --- | --- |
| `byAsset` | the instrument's `symbol` and `name`, in `symbol` order |
| `byType` | `Instrument.type` |
| `bySector` | `Instrument.sector`, `null` with no sector |
| `byCurrency` | the quote's currency, or `Instrument.currency` with no quote |

* Each group carries `marketValue` and `allocation`, the exact sum of the values
  its positions have in [Portfolio positions](#portfolio-positions), and
  `totalValue` is the overview's. The truncation difference is not redistributed
  among the groups.
* Only positions with units enter. A group with a position lacking `marketValue`
  or `allocation` goes without the field, with no error; with no `totalValue`,
  or with it zero, no group has `allocation`.
* Each position is truncated before the sum, so every distribution adds the same
  values, below the total by less than one unit of the scale per position: with
  n positions, `0 ≤ totalValue − Σ marketValue < n × 10⁻¹⁸` and
  `0 ≤ 1 − Σ allocation < n × 10⁻¹⁸ × (1 + 1 ÷ totalValue)`.
* The groups follow the key order by code unit, with `null` last. The
  distribution is not paginated.
* A portfolio with no positions with units answers `totalValue` `0` and empty
  distributions.

### Target allocation

A portfolio may hold class targets (`AllocationTarget`, table
`allocation_targets`, one row per `(portfolioId, type)`) and per-asset targets
(`AssetAllocationTarget`, table `asset_allocation_targets`, one row per
`(portfolioId, instrumentId)`). Both store `share` and an optional `tolerance`
band in `DECIMAL(38,18)`. The comparisons and contribution splits live in
`backend/src/domain/AllocationTargets.ts`.

* **Class targets** are replaced as a whole by
  `PUT /v1/portfolio/allocation/targets`. Each `share` is a fraction in `(0, 1]`
  with up to 4 places (0.01 percentage point), optional `tolerance` follows the
  same range and 4-place scale (`allocation_targets_tolerance_check`), each
  class appears once, and the shares add up to exactly 1. An empty list removes
  the plan. A held class left out counts as a target of `0`.
* **Per-asset targets** are shares **of the asset's class**, not of the whole
  portfolio: an asset's class is its instrument's current `type`. They are
  replaced as a whole by `PUT /v1/portfolio/allocation/asset-targets` (up to
  100 assets, each `symbol` must already exist as a position in the portfolio,
  `404` otherwise). `share` and optional `tolerance` follow the same `(0, 1]` /
  4-place checks (`asset_allocation_targets_share_check`,
  `asset_allocation_targets_tolerance_check`). The shares of each class that
  has asset targets add up to exactly 1, or the request answers `400` with one
  `targets.<TYPE>` detail per class that does not; a class with no asset
  target has no per-asset plan. An empty list removes every plan. A held asset
  left out of a planned class counts as a target of `0`. Migration
  `20261222000000_asset_targets_within_class` rescaled the plans saved as
  shares of the whole portfolio into shares of each class, keeping their
  proportions (largest remainder at 0.0001; tolerance divided by the class's
  former sum, capped at 1).
* An asset that changes class (its instrument's `type` is edited) carries its
  target along, so both classes may stop adding up to 1. The plan is kept as
  saved and reported, not rewritten: `GET /v1/portfolio/allocation` flags each
  class in `assetTargetClasses` (`{ type, targetSum, addsUpToWhole }`), and the
  split by asset answers `422` until the user saves the targets again.
* With targets saved, `GET /v1/portfolio/allocation` adds `targets` (by class)
  and/or `assetTargets` (by asset, for the planned classes) with
  `assetTargetClasses`. Each item carries `target`, `marketValue` (`0` when not
  held), optional `tolerance` and, when `allocation` exists, `allocation` (its
  share of the portfolio), `gap`, `gapValue` and, when `tolerance` is set,
  `isOutsideBand` (`|gap| > tolerance`). For a class, `gap` is
  `target − allocation` and `gapValue` is
  `⌊target × totalValue − marketValue⌋₁₈`. For an asset they are measured
  within its class: `classAllocation` is its share of the class's value,
  `gap` is `target − classAllocation`, `gapValue` is
  `⌊target × classValue − marketValue⌋₁₈`, and, with class targets saved,
  `portfolioTarget` is `⌊classTarget × target⌋₁₈`, the share of the portfolio
  the two plans give it.
* `GET /v1/portfolio/allocation/contribution` accepts `scope=type` (default) or
  `scope=asset` and splits an amount in the base currency to the currency's
  minor unit: across classes below target (`byType`), or across classes and
  then across the assets of each planned class (`byType` and `byAsset`); see
  [Target allocation](financial-rules.md#target-allocation). It writes nothing
  and issues no trade orders.
* Deleting a portfolio deletes both `allocation_targets` and
  `asset_allocation_targets`. Deleting an asset deletes its
  `asset_allocation_targets`, and migrating a ticker moves them along.

### Portfolio goals

A portfolio may define one or more goals in `portfolio_goals`
(`PortfolioGoal`), evaluated by `backend/src/domain/PortfolioGoals.ts`:

| Field | Rule |
| --- | --- |
| `name` | 1–80 characters, trimmed |
| `kind` | `PortfolioGoalKind`: `NET_VALUE` (portfolio total market value) or `MONTHLY_INCOME` (trailing 12-month passive income ÷ 12) |
| `targetAmount` | `DECIMAL(38,18)`, strictly positive (`portfolio_goals_targetAmount_check`) |
| `currency` | ISO 4217 three-letter uppercase code (`portfolio_goals_currency_check`), independent of `portfolio.baseCurrency` |
| `targetDate` | optional calendar day (`DATE`, `YYYY-MM-DD`) |
| `expectedAnnualReturn` | optional `DECIMAL(38,18)` fraction in `[0, 10]` (0% to 1000% p.a., `portfolio_goals_expectedAnnualReturn_check`), used for compound `requiredMonthlyContribution` and goal simulations |

* **Multi-currency evaluation.** A `NET_VALUE` goal in a currency other than
  `portfolio.baseCurrency` converts the portfolio's `totalValue` via current
  exchange rates. A `MONTHLY_INCOME` goal reads trailing 12-month income in the
  goal's exact currency divided by 12 without currency conversion.
* **Simulation.** `POST /v1/portfolio/goals/simulate` projects months to target
  and growth from an existing `goalId` or ad-hoc amounts (`simulateGoalProjection`).
* Deleting a portfolio deletes its goals.

### Portfolio income

`GET /v1/portfolio/income` reads the portfolio's ledger up to now and sums its
`DIVIDEND`, `JCP` and `INTEREST` entries, net of fees and taxes, in
`backend/src/domain/PortfolioIncome.ts`. It needs no quote, so it answers even
while the market-data source is down.

| Field | Content |
| --- | --- |
| `trailingFrom` | the start of the one-year window, as in a position's indicators |
| `byCurrency[].currency` | the transactions' currency; the base currency comes first, the others in code order |
| `byCurrency[].total`, `trailingTotal` | net income in that currency, in all and from `trailingFrom` on |
| `byCurrency[].byType[]` | `type`, `total` and `trailingTotal` per income type with a payment |

Amounts in different currencies are never converted or added; see
[Dividends](financial-rules.md#dividends).

### Portfolio performance

`GET /v1/portfolio/performance` returns a portfolio's historical series, in its
`baseCurrency`, in `backend/src/domain/PortfolioPerformance.ts`. The other
valuation routes use the current quote; this one uses each day's close (see
[Stored quotes](#stored-quotes)).

| Window (`range`) | Starts at |
| --- | --- |
| `1W` | 7 days before the current day |
| `1M`, `3M`, `6M`, `1Y` | 1, 3, 6 or 12 months before the current day |
| `YTD` | the first day of the current year |
| `MAX` | the day of the ledger's first transaction; with no transaction, the window is empty |

* Every window ends at the start of the current day in UTC, exclusive, the first
  day that has no close yet, and starts at the start of a day. The same window
  requested twice on the same day answers with the same days, whatever the time
  zone of the caller.
* Each point carries `date`, `value`, `investedValue`, `netContribution` and
  `twr`. Each day's position is rebuilt from the ledger up to the end of that
  day, by the rules of [Ledger and position](#ledger-and-position), so a
  transaction recorded retroactively moves the whole series from its date
  onward.
* A day only becomes a point when every position held on it, and every
  transaction executed since the previous point, has a close and an exchange
  rate to the base currency. A partial day would answer with a portfolio smaller
  than it is, as if it had lost value, so it stays out of the series.
* `netContribution` is the cash since the previous point, or since the start of
  the window for the first: `BUY` adds quantity × price plus fees and taxes,
  `SELL` and income subtract the net amount, `BONUS` adds fees and taxes only,
  `SPLIT` adds fees and taxes (minus reverse-split `fractionProceeds`), and
  `TRANSFER_IN` / `TRANSFER_OUT` enter at the day's market close value (± charges)
  so custody transfers remain TWR-neutral. A transaction on a day without a point
  counts at the next one. With no cash balance (see
  [Open decisions](#open-decisions)), income leaves the portfolio like a sale's
  net amount, so it counts as the return of the point it falls in. `twr` is the
  time-weighted return accumulated since the first point, chaining
  `(value − netContribution) ÷ the previous point's value`, so that money that
  came in or out does not count as a gain. A gap in the series makes the
  following return span the gap.
* `summary`, absent with no point, carries `valueChange` from the first point to
  the last, `valueChangePercent` over the first value when it is not zero,
  `netContribution` after the first point, `investmentGain`, the change in value
  minus that money, and `twr`, the period's return. The change in value includes
  that money and is not a return.
* `statistics`, absent with fewer than two points, carries the drawdown of the
  time-weighted return and, when the series supports them, the annualized
  return, the money-weighted return and the annualized volatility, by the
  definitions of
  [Performance statistics](financial-rules.md#performance-statistics), in
  `backend/src/domain/PerformanceStatistics.ts`. A figure the series cannot
  support, such as a money-weighted return with more than one solution, is
  absent rather than estimated.
* `benchmark` is optional and accepts either an economic index in the explicit
  `series:` namespace (`series:CDI`, `series:SELIC`, `series:IPCA`), a visible
  catalog or private instrument ticker (up to 16 characters), or bare `CDI` /
  `SELIC` / `IPCA` when not shadowed by an instrument. The body gains
  `{ symbol, name, currency, series }`, each point with `close` and the return
  in the base currency since the portfolio's first point, on the portfolio's
  own points (see [Benchmarks](financial-rules.md#benchmarks)).
* `realReturn=true` deflates `twr` across the portfolio series, `summary` and
  optional `benchmark` by Brazilian IPCA, adding `realReturn`,
  `inflationAvailable`, `inflationAvailableThrough` and `inflationEstimated`.
* `symbol` is optional and restricts the ledger to the transactions of that
  symbol's position in the portfolio, so value, contribution and return of the
  whole series are that position's alone. A symbol with no position in the
  portfolio answers `404`.
* Equity market indexes like `^BVSP` are still outside the catalog symbol
  pattern (compare against replicating ETFs such as `BOVA11` or `IVV`), whereas
  official Brazilian macroeconomic benchmarks (`series:CDI`, `series:SELIC`,
  `series:IPCA`) are natively supported via BCB SGS.

## Quote source

The domain obtains prices through `MarketDataProvider`, in
`backend/src/domain/MarketDataProvider.ts`, without depending on any provider's
SDK or API. The implementations live in `backend/src/infra/market-data`, and
swapping them does not change the domain.

| Operation | Result |
| --- | --- |
| `getQuotes(instruments)` | the most recent price of each instrument, one entry per symbol requested |
| `getExchangeRates(currencies, baseCurrency)` | the price of one unit of each currency in `baseCurrency`, one entry per currency requested; a currency with no pair against the base, including the base itself, is `not-found` |
| `getHistoricalPrices(instrument, range, interval)` | the close of each `interval` (`5m`, `15m`, `30m`, `1h` or `1d`) from `range.from`, inclusive, to `range.to`, exclusive, in ascending `timestamp` order; `range-not-served` when the provider does not keep prices that old at that interval |
| `getHistoricalExchangeRate(currency, baseCurrency, range)` | the pair's daily close, one rate per traded day of `range`, on the terms `getExchangeRates` defines for the pair and `getHistoricalPrices` for the interval |

* Each price carries `price` as a decimal string, an explicit `currency`,
  `timestamp` as a UTC instant and `source`, the provider that observed it. The
  quote also carries `previousClose`, the previous close, when the provider has
  it.
* The instrument arrives with `symbol`, `market` and `currency` from the
  catalog; translating them into the provider's code is the implementation's
  job, and an instrument it does not translate is `not-found`.
* The provider's response is external input, and the implementation validates it
  before returning it.
* An instrument with no price at the provider (`not-found`) and a provider that
  does not answer (`unavailable`) are results, not exceptions.
* It is the backend that calls the provider: the web's CSP blocks a browser call
  to another domain, and the provider's credential does not leave the server.

### Yahoo Finance

`YahooFinanceProvider` queries the YH Finance API (`https://yfapi.net`) with the
`YAHOO_FINANCE_API_KEY` key in the `x-api-key` header alone, and refuses
redirects, so that the key does not follow to another destination. The variable
is optional: without it, the backend boots, warns in the log and every quote
answers `unavailable`, with no request.

| `market` | Provider code |
| --- | --- |
| `B3` | `{symbol}.SA` |
| `NYSE`, `NASDAQ` | `{symbol}` |
| `CRYPTO` | `{symbol}-{currency}` |

* An instrument with no `market` or `currency`, or with a symbol outside letters
  and digits, is `not-found` with no request, like the ones migrated before the
  catalog until they are completed.
* A quote with a currency that is not an exact ISO 4217 code, a non-positive
  price or one outside `DECIMAL(38,18)`, or with no time is not accepted: the
  symbol answers with the last quote received or `unavailable`, without
  affecting the others in the same request. Yahoo quotes some listings in a
  smaller unit, such as `GBp`, one hundredth of `GBP`.
* The price is rounded to the places of `priceHint`, reported by the provider,
  which discards the response's floating-point noise.
* Intervals below one hour reach the last 60 days, `1h` the last 730, and `1d`
  has no limit.
* An exchange rate is the pair `{currency}{baseCurrency}=X`, such as `USDBRL=X`,
  with the same cache, batching and pause as the quotes. A code outside three
  uppercase letters, or equal to the base currency, is `not-found` with no
  request, and a rate quoted in a currency other than the base is `unavailable`.
* `previousClose` comes from `regularMarketPreviousClose`, rounded like the
  price; an invalid value is discarded without refusing the quote.
* Quotes are cached in the process's memory for 60 seconds, including
  `not-found`, up to 10,000 symbols, discarding the oldest; a symbol dropped
  has no last quote to fall back on. A symbol already being queried joins the request in flight, and
  the rest go in batches of 10 per request.
* No more than 4 requests are in flight at once (`MAX_CONCURRENT_REQUESTS`,
  seen on this account, not documented): the others wait, those to the quote
  endpoint (quotes, rates and searches) ahead of histories and summaries, and
  one whose turn comes during a pause is not sent.
* Each request times out in 5 seconds. An error status, a timeout, a network
  failure or a response outside the format suspend the calls to the provider for
  30 seconds. A `429`, from any endpoint, suspends them for its `Retry-After`,
  in seconds or as a date, kept between 1 second and 1 hour, or for 30 seconds
  without one; a longer pause already running is kept. On the failure and
  during the pause, each symbol answers with the
  last quote received, with the `timestamp` at which it was observed and
  `isFallback`, or `unavailable` when there is no previous quote. The overview
  reports that in `marketData.isFallback`, and each answer that serves one
  writes `quote_provider_fallback_served`. The history does not use the quote
  cache.
* A history query identical to one in flight — same symbol, interval and window
  — joins the request in flight. A window the provider answered with no price,
  or with a 404, is answered the same way for one hour with no new request, up
  to 10,000 windows, discarding the oldest. A window with a price and a failure
  are not kept.
* The current quote is not stored; what the table keeps is the daily close (see
  [Stored quotes](#stored-quotes)).
* The listing search asks the quote endpoint for the ticker in each market —
  `{symbol}.SA`, `{symbol}` and `{symbol}-{currency}` for `BRL`, `USD` and
  `EUR` — or, for a ticker searched in a currency, only where it is quoted in it
  (`{symbol}.SA` and `{symbol}-BRL` in `BRL`). The tickers searched together go
  in requests of 10 provider symbols. It accepts only the item whose exchange
  and currency confirm the
  requested market: `SAO` is `B3`; `NYQ`, `ASE` and `PCX` are `NYSE`; `NMS`,
  `NGM` and `NCM` are `NASDAQ`; `CCC` is `CRYPTO`. The class comes from
  `quoteType` (`EQUITY` is `STOCK`, `ETF` is `ETF`, `MUTUALFUND` is `FUND`,
  `CRYPTOCURRENCY` is `CRYPTO`), and a B3 stock with `FII` or `imobiliári` in
  the name is a `REIT`. The name is `longName`, else `shortName`, with the
  spaces collapsed and cut at 120 characters.
* What the provider answers for each provider symbol is cached for one hour, up
  to 5,000 of them, discarding the oldest, so a search asks only for those not
  kept; during a failure, it answers with the last answer kept, and a ticker
  missing one is `unavailable`. A search failure pauses the provider as a quote
  failure does.
* The sector comes from
  `/v11/finance/quoteSummary/{symbol}?modules=assetProfile`, requested only when
  registering a `STOCK` or a `REIT`. A failure or a response outside the format
  leave the sector empty, record `quote_provider_request_failed` and do not
  pause the quotes, except a `429`, which pauses them.
* The fundamentals come from the same path, with only the modules of the
  requested indicators: `summaryDetail` (`trailingPE`;
  `trailingAnnualDividendYield`, or `yield` for a fund) and `financialData`
  (`returnOnEquity`, `profitMargins`, `debtToEquity`, `revenueGrowth`,
  `earningsGrowth`, `freeCashflow` in the `financialCurrency` currency). Each
  number is read as `{ raw }` or as a plain number; `{}` or an unreadable value
  leave that indicator alone without a value, and a cash flow with no ISO 4217
  currency stays out. `debtToEquity` comes as a percentage and is returned as a
  multiple. The response is cached for one hour, per symbol and modules,
  including the 404, up to 5,000 of them, discarding the oldest; a failure or a response outside the format answer
  `unavailable`, record `quote_provider_request_failed`, do not pause the quotes
  (a `429` does) and are not cached. The field names follow the known `quoteSummary` format,
  with no check against the real provider (TD-079).

The timeout, cache, pause and batch values are assumed, not measured, the
concurrency cap was seen on this account only, and the provider's plan quota and
price were not verified (TD-020). The exchange map and
the REIT rule are also assumed (TD-074).

### Stored quotes

`MarketQuote` keeps the close of each trading day of an instrument, in the
`market_quotes` table. The series is filled by on-demand backfill from
`getHistoricalPrices`: no portfolio read stores a quote, and the current quote
still comes from the provider on every request, with the provider's cache.

| Field | Rule |
| --- | --- |
| `instrumentId` | the instrument, from the catalog or private; the series follows the instrument, not the symbol |
| `timestamp` | the start of the trading day in UTC, not the instant of the close |
| `price` | a decimal on the scale of the monetary columns, as the provider returned it |
| `currency` | the quote's currency, ISO 4217 code |
| `source` | the provider that observed the price, such as `yahoo-finance` |

* An instrument has at most one row per day and source, and the unique index
  `(instrumentId, timestamp, source)` is the only authority over this: storing a
  day already stored keeps the price first observed, and two simultaneous writes
  of the same day produce a single row.
* A close correction published by the provider does not replace the stored value
  (TD-027), and nothing discards an old row (TD-026).
* The stored price is the one the adapter has already validated (see
  [Yahoo Finance](#yahoo-finance)); the write does not revalidate.
* The table covers every instrument, and the performance series' benchmark is
  the instrument the symbol names for the user, with the same series. The
  exchange pair has a table of its own.

The series is queried by interval, from `from` inclusive to `to` exclusive, in
ascending day order. What the requested interval does not find stored is
requested from the provider at the daily interval and stored before the
response:

* Only the missing edges are requested: the stretch before the oldest close and
  the one after the newest. A day with no close between the extremes is a day on
  which the market did not trade, and it is not requested again.
* The current day in UTC is never requested, because it has no close yet;
  requesting it would spend a provider request on every read of the series.
* A provider that does not answer, or that does not keep prices that old at that
  interval, leaves the series with what is stored: an incomplete history is not
  a failed request.
* The query returns every source, so a day observed by two sources is two
  entries. Consuming the series without distinguishing the source is TD-028.

`ExchangeRate` keeps a currency pair's daily close, in the `exchange_rates`
table, by the same rules: one row per pair, day and source, `timestamp` at the
start of the day in UTC, `rate` on the scale of the monetary columns, and the
same edge backfill, from `getHistoricalExchangeRate`. The pair comes from
whoever stores it, not from the price: a rate is quoted in the base currency, so
the currency the price carries is the base. It is this series that brings a
position in a foreign currency into the base currency in
[Portfolio performance](#portfolio-performance); the current exchange rate of
the other routes still comes from the provider on every request, with no
storage.

### Economic series

Official Brazilian macroeconomic series (`EconomicIndex`: `CDI`, `SELIC`,
`IPCA`) are obtained through the `EconomicDataProvider` port
(`backend/src/domain/EconomicDataProvider.ts`), implemented by `BcbSgsProvider`
against the public Banco Central do Brasil SGS API (series `12`, `11` and
`433`), and cached in Postgres by `GetEconomicSeriesService`.

* `EconomicSeriesPoint` (`economic_series_points` table) keeps each observed
  rate by `(series, date, source)` with `date` as `DATE` and `value` as
  `DECIMAL(38,18)`. Duplicate `(series, date, source)` writes are skipped so
  first-observed points stay immutable.
* `EconomicSeriesSync` (`economic_series_sync` table, primary key `series`)
  keeps `source`, `fetchedThrough` (`DATE`), `checkedAt` and `updatedAt`. It
  acts as a negative cache (6-hour TTL) updated atomically via PostgreSQL
  `INSERT ... ON CONFLICT DO UPDATE` (`GREATEST`) so missing dates already
  queried from BCB (for example, unscheduled market closures or
  not-yet-published IPCA months) are not re-fetched on every request;
  `fetchedThrough` advances monotonically only across the contiguous prefix of
  ranges that succeeded, never skipping over an earlier failed range.

## Personal finance entities

Personal finance lives in its own tables, owned directly by `User` and never
coupled to investment writes. Full lifecycle rules and endpoints are in
[`financial-management.md`](financial-management.md); the schema contracts of
the entities expanded alongside investments are summarized here:

* **`CreditCard` (`credit_cards`)**: `name` (up to 40 characters, no card
  number shape), `lastFourDigits` (4 digits), `brand` (`CardBrand`: `VISA`,
  `MASTERCARD`, `ELO`, `AMEX`, `HIPERCARD`), `closingDay` and `dueDay` (1–31,
  distinct), optional `creditLimit` (`DECIMAL(38,18) > 0` when set,
  `credit_cards_creditLimit_check`), `currency` (ISO 4217 uppercase, default
  `'BRL'`, `credit_cards_currency_check`), and soft-delete `deletedAt`. Reads
  derive `committedLimit` (sum of open bill outstanding amounts in the card's
  currency), `availableLimit` (`max(0, creditLimit − committedLimit)` or `null`)
  and `limitUsageRatio` (`committedLimit ÷ creditLimit` or `null`).
* **`IncomeEntry` (`income_entries`)**: tracks expected one-time or recurring
  personal income (`IncomeCategory`: `SALARY`, `FREELANCE`, `BUSINESS`,
  `RENTAL`, `INVESTMENT_WITHDRAWAL`, `GIFT`, `REFUND`, `OTHER`). Enforces
  `amount > 0`, `0 ≤ receivedAmount ≤ amount`, ISO 4217 `currency`,
  `expectedDate` (`DATE`), nullable `receivedOn` (`DATE`), `cancelledAt` and
  unique `(recurringIncomeId, occurrenceDate)`. Derives `kind` (`ONE_TIME` |
  `RECURRING`), `outstandingAmount` and `IncomeStatus` (`EXPECTED`, `OVERDUE`,
  `RECEIVED`, `CANCELLED`).
* **`IncomeReceipt` (`income_receipts`)**: child ledger of partial or full
  receipts for an `IncomeEntry` (`amount > 0`, `receivedOn`, optional `notes`,
  nullable `voidedAt`). Recording or voiding a receipt recomputes the parent's
  `receivedAmount` and `receivedOn` from active receipts and appends a
  `FinanceEvent` (`recordType: 'INCOME_ENTRY'`, `RECEIPT_RECORDED` or
  `RECEIPT_VOIDED`) inside the same serializable transaction.
* **`RecurringIncome` (`recurring_incomes`)**: weekly, monthly or yearly income
  rule (`amount > 0`, `isVariable`, ISO 4217 `currency`, `startDate`, optional
  `endDate ≥ startDate`, `generatedThrough`, `cancelledAt`). Occurrences are
  generated idempotently up to a 12-month rolling horizon (`occurrenceHorizonOf`)
  and audited with `FinanceEvent` (`recordType: 'RECURRING_INCOME'`).
* **`CategoryBudget` (`category_budgets`)**: monthly spending limit per
  `(userId, category, currency, month)` (`amount > 0`, ISO 4217 `currency`,
  `month` matching `YYYY-MM`), with `rollover` (default `false`) and
  `rolloverNegative` (default `true`). Evaluation derives `rolloverAmount`,
  `effectiveLimit`, `spent`, `paid`, `remaining`, `usagePercent` and
  `BudgetStatus` (`OK`, `WARNING`, `REACHED`, `EXCEEDED`).

## Values, currencies and dates

* Quantities and monetary values are exact decimals, never floating point:
  `DECIMAL(38,18)`, up to 20 integer digits and 18 places, in a transaction, a
  position and a stored quote. The API receives and returns them as a decimal
  string, and a value the column would round is refused, not rounded.
* The average cost is truncated at 18 places on each `BUY`, and `investedValue`
  once, at the end of the rebuild. A ledger that passes through a position
  outside `DECIMAL(38,18)`, `investedValue` included, is refused, even if the
  final position fits.
* Every monetary value has an explicit currency. `Instrument.currency` is the
  quote currency, `Transaction.currency` the operation's and
  `Portfolio.baseCurrency` the consolidation one.
* Values in different currencies only add through a conversion with an explicit
  exchange quote; with no quote, the total is not computed. The exchange quote
  comes from the quote provider, at the most recent rate (see
  [Portfolio overview](#portfolio-overview)).
* Instants are stored in UTC. `executedAt` is when the operation happened, given
  by whoever records it; `createdAt` and `updatedAt` are when the record was
  written and changed. The web records only the execution day, chosen in the
  browser's time zone, and sends the first instant that falls on that day in
  both the browser's zone and UTC, the later of the two midnights, so that the
  table and the performance series show the same day. Transactions of the same
  day follow in the ledger the order in which they were recorded (`sequence`); a
  transaction stored earlier with a time later than that instant comes after one
  recorded later with the day alone.

## Terms

| Term | Means | Does not mean |
| --- | --- | --- |
| asset | `Instrument` | someone's position in it |
| position | `Position` | the instrument, nor its market value |
| transaction | `Transaction`, the ledger's event | a database transaction, which is always called that |
| cost, invested value | `investedValue` | market value |
| market value | `marketValue`, computed | a stored value |

## Correspondence with the previous model

| Previous model | Domain model |
| --- | --- |
| `Asset` (a symbol's position in a portfolio) | `Position`, with the symbol extracted into `Instrument` |
| `Asset.symbol` unique across the whole database | `Instrument` unique; a position unique per portfolio and instrument |
| `Portfolio.userId` unique | several portfolios per user, each with a base currency |
| `Transaction.assetSymbol` | `portfolioId` and `instrumentId` |
| `amount`, `price` | `quantity`, `unitPrice` |
| `createdAt` as the operation's date | `executedAt`; in the migration, existing rows receive `executedAt = createdAt`, the only date they know |
| `balance` (accumulated `±amount × price`) | `investedValue`, the cost of the units held; in the migration, `quantity × averageCost` of each position. The current value is `marketValue` |
| `amount`, `price` and the position in `Float` | `DECIMAL(38,18)`, as a decimal string in the API |
| `type` as text, `BUY` or `SELL` | the `TransactionType` enum, with the types in [Effect of each type](#effect-of-each-type) |
| implicit currency | `Transaction.currency`; in the migration, the portfolio's base currency |

## Open decisions

* **Cash.** Decided on 2026-12-22: cash stays optional. A purchase never
  requires a prior `DEPOSIT`, and a portfolio with no cash record keeps working
  as it does today, with contributions and withdrawals as a record of flow.
  Still open: how a portfolio that does keep cash records `DEPOSIT` and
  `WITHDRAWAL`, and whether its purchases and sales then move that balance.
  Until that is decided, the API keeps refusing both types.
* **`ADJUSTMENT`.** What may be adjusted and with what effect on quantity and
  cost.
