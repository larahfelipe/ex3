# Financial rules

The mathematical definition of every number the API reports, with the point in
the code that implements it. What the entities mean is in
[`domain-model.md`](domain-model.md); here is how the values are computed from
them.

## Conventions

All arithmetic uses base-10 decimal (`Prisma.Decimal`), never binary floating
point. The monetary columns are `DECIMAL(38,18)`: 38 digits of precision, a
scale of 18 places.

* **Truncation.** Every exposed result is truncated **toward zero** at the
  column's scale (18 places). Nothing is ever rounded up: a displayed value is
  never greater than the computed one. The split of a contribution is the one
  exception, so its parts add up to the amount; see
  [Target allocation](#target-allocation).
* **Intermediate precision.** The ledger replay computes with
  `2 × 38 + 1 = 77` digits and the valuation with `4 × 38 = 152`, enough that no
  intermediate operation rounds before the final truncation. The replay carries
  the average cost at that precision from one entry to the next and cuts it to
  the column only where it is exposed or used, so truncation never compounds
  over the purchases. A division's last digit can still fall short of an exact
  quotient — 11.15 held as 11.1499…9 — so the replay rounds half up at 36
  places before it truncates at 18. That can exceed the exact value only by
  less than 10⁻³⁶.
* **Percentages are fractions.** `profitLossPercent = 0.1` means 10%.
  Formatting as a percentage is the frontend's job.
* **An absent field ≠ zero.** When the quote or the exchange rate is missing, or
  the divisor is zero, the field **does not come in the body** — the response is
  still `200`. A zero would assert that the value is zero; the absence asserts
  that it is not computable right now.
* **Input in the web.** The web never converts a quantity or a value to
  `number`: the form holds the decimal string the API receives, and what it
  computes counts units of `10^-scale` in a `bigint`
  (`web/src/lib/decimal.ts`). The places per instrument class
  (`UNIT_PRICE_DECIMALS`) only define how the price is typed; the API accepts 18
  places in any class, so nothing the web sends is refused for precision and
  nothing stored loses places when edited.
* **Currencies.** A ledger lives in a single currency. Portfolio totals are
  converted to the portfolio's `baseCurrency` at each currency's most recent
  quote, not at the quote of each transaction's day.

Notation: `q` quantity, `p` unit price, `f` fees, `t` taxes, `P` market price,
`c` average cost, `x` exchange rate to the base currency. `⌊v⌋₁₈` truncates
toward zero at 18 places; `⟨v⟩` is `⌊v⌋₁₈` after rounding half up at 36 places.

## Average cost (`averageCost`)

The average cost per unit, rebuilt from the whole ledger on every write — never
incremented over the previous value. Entries are ordered by `executedAt` and, on
a tie, by the write order (`sequence`).

Initial state `q₀ = 0`, `c₀ = 0`. Each `cᵢ` is kept at the replay's precision;
the average cost exposed and stored is `⟨cᵢ⟩`. For each entry `i`:

```text
BUY, BONUS, TRANSFER_IN
             qᵢ = qᵢ₋₁ + q
             total cost = qᵢ₋₁ · cᵢ₋₁ + q · p + f + t
             cᵢ = total cost ÷ qᵢ
SELL         qᵢ = qᵢ₋₁ − q,  refused if q > qᵢ₋₁
             realized += ⌊q · p − f − t − q · ⟨cᵢ₋₁⟩⌋₁₈
             cᵢ = cᵢ₋₁, and 0 when qᵢ = 0
TRANSFER_OUT qᵢ = qᵢ₋₁ − q,  refused if q > qᵢ₋₁
             cᵢ = cᵢ₋₁, and 0 when qᵢ = 0               (no realized P&L)
SPLIT        if qᵢ₋₁ = 0: unchanged; else total cost = qᵢ₋₁ · cᵢ₋₁ + f + t
  forward (q ≥ 1):
             qᵢ = ⌊qᵢ₋₁ · q⌋₁₈                          (refused if 0)
             cᵢ = total cost ÷ qᵢ
  reverse (q < 1), raw = qᵢ₋₁ · q, whole = ⌊raw⌋₀, frac = raw − whole, proceeds = p:
             if whole = 0:
               qᵢ = 0, cᵢ = 0, realized += ⟨proceeds − total cost⟩
             else if frac > 0 and proceeds > 0:
               retainedCost = total cost · whole ÷ raw
               fractionCost = total cost − retainedCost
               realized += ⟨proceeds − fractionCost⟩
               qᵢ = whole, cᵢ = retainedCost ÷ whole
             else:
               qᵢ = whole, cᵢ = total cost ÷ whole
DIVIDEND, JCP, INTEREST
             qᵢ = qᵢ₋₁,  cᵢ = cᵢ₋₁
```

A sale does **not** change the average cost: realizing a result does not change
the cost of what remains in the portfolio. Zeroing the position zeroes the cost,
so that a later repurchase does not inherit the previous position's cost.
`BONUS` enters with the cost attributed to each unit — a bonus with `p = 0`
dilutes the average cost, which is the correct effect.

**Corporate actions and custody transfers.**

* `TRANSFER_IN` requires a strictly positive origin cost (`p > 0`) and enters
  the weighted average cost identically to a purchase; in performance tracking
  it is evaluated at the day's market close so bringing an existing position
  under custody does not fabricate a return.
* `TRANSFER_OUT` removes units at the current average cost (`p` may be `0`)
  without realizing profit or loss, and is likewise valued at the day's market
  close in performance tracking.
* `SPLIT` takes the split factor in `q` (`> 0`). A forward split (`q ≥ 1`)
  forbids non-zero `unitPrice` and `fractionProceeds`, multiplies units and
  recomputes average cost over `totalCost + fees + taxes`. A reverse split
  (`q < 1`) floors the resulting quantity to whole units (`ROUND_DOWN`); when
  residual fractions are auctioned, optional `fractionProceeds` (normalized
  into `unitPrice`) allocates total cost proportionally between retained whole
  units (`whole ÷ raw`) and the auctioned fraction (`1 − whole ÷ raw`) and
  realizes `proceeds − fractionCost`. Without proceeds, the entire cost basis
  remains on the retained whole units.
* **Ticker migration and alias resolution.** Migrating a position with
  `PATCH /v1/asset/:symbol` (`newSymbol`) preserves the full ledger, position
  and asset targets on the successor instrument and records an
  `InstrumentAlias` (`oldSymbol → instrumentId`). During subsequent transaction
  imports (`TransactionImportRepository`), rows referencing `oldSymbol` resolve
  through user aliases (then catalog aliases, newest `effectiveAt` first) to
  the successor instrument rather than creating a duplicate asset.

An intermediate position that does not fit in `DECIMAL(38,18)` is refused with
`422`, with nothing written: the ledger does not pass through a state the column
cannot represent.

`backend/src/domain/PositionLedger.ts`

## Cost (`investedValue`)

```text
investedValue = ⌊q · ⟨c⟩⌋₁₈
```

What the position cost, in the ledger's currency, truncated at the column's
scale. It is the denominator of the percentage result and the `investedValue` of
the overview, converted to the base currency.

## Valuation

A position's market value, in the quote's currency:

```text
marketValue = ⌊q · P⌋₁₈
```

In the portfolio's base currency, each part is converted at its currency's most
recent quote:

```text
marketValueBase   = ⌊q · P · x_quote⌋₁₈
investedValueBase = ⌊investedValue · x_ledger⌋₁₈
totalValue = Σ marketValueBase, over the positions with units
```

`totalValue` only exists if **every** position with units has a quote and an
exchange rate; a partial one would report a smaller portfolio as if it had lost
value. `quotedAt` is the **earliest** instant among the quotes and exchange
rates used: it describes the age of the total, not of the last query.

The overview's `marketData` says what the totals rest on, so an incomplete or
old valuation is explained rather than shown as complete:

| Field | Meaning |
| --- | --- |
| `valuedPositionCount` | positions with units that have a quote and the rate from its currency |
| `missingQuotes` | `{ symbol, reason }` of each position with units without a quote |
| `missingRates` | `{ currency, reason }` of each currency, of a quote or of a cost that is not zero, without a rate to the base currency |
| `isFallback` | some quote or rate used is the last one received, answered because the source failed |
| `isStale` | `quotedAt` is more than 4 days old (`STALE_QUOTE_AFTER_DAYS`), longer than a weekend |

`reason` is `not-found` when the source does not know the symbol or the pair,
which retrying does not change, and `unavailable` when the source failed or has
no key, which it may. A quote is the last traded price, timestamped by the
market, and the source is not real time.

`backend/src/domain/PositionValuation.ts`,
`backend/src/domain/PortfolioValuation.ts` (`describeMarketData`)

## Fixed income mark-to-curve

Private Brazilian fixed-income securities (`FixedIncomeSpec`) have no exchange
quote; their unit price and daily close series are computed on an ANBIMA DU/252
accrual curve (`source: 'fixed-income-curve'`), starting at unit price `1` on
`issueDate`.

### Brazilian business-day calendar

`backend/src/domain/BrazilianCalendar.ts` implements the ANBIMA DU/252 holiday
calendar and resolves the current Brazilian market calendar day
(`brazilianToday`, `America/Sao_Paulo`):

* Fixed-income mark-to-curve valuation, holding-day calculations, fixed-income
  price history clamping and BCB economic series expected-latest checks all use
  the `America/Sao_Paulo` calendar day (`brazilianToday`), so late-evening
  requests in Brazil (21:00–23:59 BRT) never roll forward to the next UTC day.
* Weekends (Saturday and Sunday) are non-business days.
* Fixed national holidays: 1 January, 21 April, 1 May, 7 September, 12 October,
  2 November, 15 November, 25 December, and 20 November (*Consciência Negra*)
  from 2024 onward.
* Easter-derived movable national holidays, computed via the
  Meeus-Jones-Butcher Gregorian Computus: Carnaval Monday (`Easter − 48d`),
  Carnaval Tuesday (`Easter − 47d`), *Sexta-feira Santa* (`Easter − 2d`) and
  Corpus Christi (`Easter + 60d`).
* Monthly IPCA compounding uses the shared helper `ipcaDailyBusinessDayFactor`:
  `f_IPCA(m, year, month) = (1 + m ÷ 100)^(1 ÷ DU_month)`, where `DU_month` is
  `businessDaysInMonth(year, month)` (at least `1`).

### Curve accrual

Given `spec` (`indexer`, `rate > 0`, `issueDate`, optional `maturityDate`), the
curve advances day by day from `issueDate` through `end = min(asOf, maturityDate)`
(returning an empty series if `end < issueDate`), starting at `P(issueDate) = 1`.
On each Brazilian business day `D` strictly after `issueDate`, with
`f_annual(r) = (1 + r ÷ 100)^(1 ÷ 252)`:

```text
PREFIXED     P(D) = P(D−1) · f_annual(rate)
CDI_PERCENT  P(D) = P(D−1) · (1 + (r_CDI(D_prev) ÷ 100) · (rate ÷ 100))
CDI_PLUS     P(D) = P(D−1) · (1 + r_CDI(D_prev) ÷ 100) · f_annual(rate)
SELIC_PLUS   P(D) = P(D−1) · (1 + r_SELIC(D_prev) ÷ 100) · f_annual(rate)
IPCA_PLUS    P(D) = P(D−1) · f_annual(rate) · ipcaDailyBusinessDayFactor(m_IPCA, year(D), month(D))
```

* **ANBIMA D−1 convention (`CDI_PERCENT`, `CDI_PLUS`, `SELIC_PLUS`):** on
  business day `D`, accrual uses the daily rate published for
  `D_prev = previousBrazilianBusinessDay(D)` (when `D_prev ≥ issueDate`). If
  the rate for `D_prev` is missing, the index leg is skipped for that day and
  `curveStatus.isPartial` becomes `true`.
* **IPCA estimation (`IPCA_PLUS`):** if the exact month's IPCA is not yet
  published, the curve falls back to the latest published IPCA strictly before
  that month and sets `curveStatus.isEstimated = true`. If no prior IPCA point
  exists, factor `1` is used and `curveStatus.isPartial = true`. Economic series
  reads fetch IPCA starting 3 months before `issueDate` to ensure a fallback
  exists for the opening month.
* **`curveStatus`** (`{ lastIndexDate, isPartial, isEstimated }`): returned as
  `fixedIncomeCurveStatus` on `GET /v1/portfolio/positions` and on
  `GET /v1/portfolio/positions/:symbol` (also inside `fixedIncome.curveStatus`).
  `previousClose` on the synthetic quote is the preceding calendar day's curve
  price.

### Regressive Brazilian IR estimation

For held fixed-income positions, `GET /v1/portfolio/positions/:symbol` reports
an estimated redemption income tax (`fixedIncome.taxEstimate`: `taxRate`,
`estimatedTax`, `netMarketValue`, `holdingDays`):

| Calendar holding days (`d`) | Regressive IR bracket (`regressiveTaxRateOf`) |
| --- | --- |
| `d ≤ 180` | `22.5%` (`0.225`) |
| `181 ≤ d ≤ 360` | `20%` (`0.2`) |
| `361 ≤ d ≤ 720` | `17.5%` (`0.175`) |
| `d > 720` | `15%` (`0.15`) |

* **Tax-exempt instruments (`isTaxExempt = true`):** `taxRate = '0'`,
  `estimatedTax = '0'` and `netMarketValue = ⌊marketValue⌋₁₈`, while still
  reporting `holdingDays`.
* **FIFO lot derivation (`buildFifoOpenLots`):** open lots are reconstructed
  read-only from the position's ledger in `(executedAt, sequence)` order. Each
  `BUY`, `BONUS` and `TRANSFER_IN` opens a lot `{ quantity, costPerUnit, acquiredAt }`
  (with `costPerUnit = (q·p + f + t) ÷ q`, `acquiredAt = executedAt`); `SELL`
  and `TRANSFER_OUT` consume open lots FIFO; `SPLIT` adjusts open-lot
  quantities and per-unit costs proportionally.
* **Per-lot calculation (`estimateFixedIncomeTaxByLots`):** market value is
  apportioned by quantity share (`lotMarket = marketValue · lotQty ÷ totalQty`),
  and tax applies only to lots with positive gain (`lotMarket − lotQty · costPerUnit > 0`)
  at each lot's bracket rate. `estimatedTax` is truncated to 18 places,
  `netMarketValue = ⌊marketValue − estimatedTax⌋₁₈`, `holdingDays` is the
  quantity-weighted average holding period rounded to the nearest integer, and
  `taxRate` is the exact bracket for a single lot or the effective rate
  (`rawTotalTax ÷ totalPositiveGain`, falling back to quantity-weighted bracket
  rate when no lot has positive gain).
* **Fallback when no open lots exist:** falls back to single-period estimation
  from `applicationDate ?? issueDate` (`estimateFixedIncomeTax`).
* **Base currency conversion:** when `portfolio.baseCurrency` differs from the
  fixed-income quote currency (`BRL`), the estimate is computed in the native
  currency first and `estimatedTax` is converted to `baseCurrency` at the
  exchange rate so FX swings do not distort the taxable gain.

`backend/src/domain/FixedIncomeCurve.ts`, `backend/src/domain/BrazilianCalendar.ts`

## P&L

```text
profitLoss        = marketValue − investedValue
profitLossPercent = profitLoss ÷ investedValue          (absent if investedValue = 0)
```

On a position, the result is only given when the ledger's currency is the same
as the quote's — costs in different currencies do not add without an exchange
rate. On the portfolio, both are already in the base currency, and the result is
the difference of the two totals. A known effect: because both parts use today's
rate, the result does **not** separate what came from the asset's price from
what came from the exchange rate.

The day's change:

```text
dayChange        = totalValue − previousValue
dayChangePercent = dayChange ÷ previousValue            (absent if previousValue = 0)
```

`previousValue` is the portfolio valued at each asset's previous close, and it
only exists when every position with units has a previous close.

## Allocation

```text
allocation(position) = marketValueBase ÷ totalValue     (absent if totalValue is absent or 0)
allocation(group)    = Σ allocation of the group's positions
marketValue(group)   = Σ marketValueBase of the group's positions
```

The groups (`byAsset`, `byType`, `bySector`, `byCurrency`) add exactly the
positions' parts, without recomputing from the total: the four distributions
close at the same value. A group in which some position lacks the value leaves
the field out. Only positions with units enter. For `n` positions, the sum falls
below `totalValue` by less than `n · 10⁻¹⁸`, and below 1 by less than
`n · 10⁻¹⁸ · (1 + 1 ÷ totalValue)` — a truncation residue, not a rounding error.

`allocatePortfolio`, in `backend/src/domain/PortfolioValuation.ts`

**Concentration.** The Overview's asset view names the largest position's share
and, with more than three positions, the three largest together. The web adds
the API's own `allocation` strings in `bigint` units of `10⁻¹⁸`
(`concentrationOf`, `web/src/lib/decimal.ts`), so the figure is exact and never
recomputed from values; with a single position or a position without a share,
nothing is said.

## Target allocation

A portfolio can store both class targets (`AllocationTarget`, by
`Instrument.type`) and per-asset targets (`AssetAllocationTarget`, by
instrument, up to 100 assets). Class targets are shares of the portfolio and
form one plan. Asset targets are shares **of the asset's class** and form one
plan per class: each class with asset targets is planned on its own, and a
class without any has no per-asset plan. In each plan, every `share` is in
`[0.0001, 1]` with up to 4 places, adding up to exactly `1`. Any held class,
or held asset of a planned class, left out of its plan counts as a target of
`0`. Each target may also carry an optional `tolerance` band in
`[0.0001, 1]` with up to 4 places, in points of the same whole (the portfolio
for a class, the class for an asset).

```text
gap(class)            = target − allocation                     (exact; absent if allocation is absent)
gapValue(class)       = ⌊target × totalValue − marketValue⌋₁₈
classAllocation(asset) = ⌊marketValue ÷ classValue⌋₁₈
gap(asset)            = target − classAllocation
gapValue(asset)       = ⌊target × classValue − marketValue⌋₁₈
portfolioTarget(asset) = ⌊classTarget × target⌋₁₈               (only with class targets saved)
isOutsideBand(item)   = |gap(item)| > tolerance                 (present only when tolerance is set)
```

`classValue` is the market value of the asset's class. A positive gap is
below target and a negative one above it, in fractions the web shows as
percentage points. Both are absent while a position of the group has no value,
or while the whole they are measured against is absent or zero.

Example: Ações hold 60% of the portfolio and Fundos imobiliários 40%; within
Ações, one asset should hold 50% and another 50%. The first asset's target of
the portfolio is `0.6 × 0.5 = 30%`, and changing the class target to 50%
moves it to 25% without editing the asset targets.

An asset whose instrument changes `type` keeps its target, so its old and new
classes may stop adding up to 1. `assetTargetClasses` reports each planned
class's `targetSum` and `addsUpToWhole`, the web flags the classes that do not,
and the split by asset answers `422` until the targets are saved again.

**Splitting a contribution.** `GET /v1/portfolio/allocation/contribution` accepts
`scope=type` (default, using class targets and returning `byType`) or
`scope=asset`, which splits in two levels: first across the classes by the
class targets (`byType`), then the part of each planned class across its assets
by their targets of the class (`byAsset`). A class without asset targets keeps
its part whole, shown in `byType` only. `scope=asset` therefore needs class
targets (`422` `TARGETS_REQUIRED` otherwise), asset targets (`422`), and every
planned class adding up to 1 (`422`). For an amount `C` in the base currency,
an item (class or asset) with target `tᵢ` and value `vᵢ`, and `T = totalValue`
(for the assets of a class, `T` is the class's value and `C` the class's
part):

```text
shortfallᵢ       = max(0, tᵢ × (T + C) − vᵢ)
exactᵢ           = C × shortfallᵢ ÷ Σ shortfall
contributionᵢ    = ⌊exactᵢ⌋ at the currency's minor unit, plus one minor unit
                   for each item with the largest remainders, until Σ = C
allocationAfterᵢ = ⌊(vᵢ + contributionᵢ) ÷ (T + C)⌋₁₈
```

An asset also carries `classAllocationAfter`, its share of its class after the
split, and `allocationAfter`, its share of the portfolio after it.

The leftover minor units are the one exception to truncation: the parts must
add up to the amount the user typed, so each is its truncation or one minor
unit above it, by largest remainder, and a tie goes to the first item in code
order.

The targets add up to 1 and the values to at most `T`, so `Σ shortfall ≥ C`:
no item receives more than it lacks, beyond the one minor unit a remainder
may add, and an item whose value already reaches its target of the total after
the amount (`tᵢ × (T + C) ≤ vᵢ`) receives nothing. With `T = 0` the
amount is split by the targets alone. An amount with more places than the
currency's minor units answers `400`, and a portfolio without targets for the
chosen `scope` answers `422`. While any position has no value, the split goes
out without `totalValue`, `totalValueAfter` and the per-item amounts, rather
than splitting over part of the portfolio.

The split is computed from the latest quotes and recorded nowhere: it is a
calculation for the user to act on, not a recorded contribution or trade order.

`compareWithTargets`, `compareWithAssetTargets`, `splitContribution` and
`splitContributionByAsset`, in `backend/src/domain/AllocationTargets.ts`

## Portfolio goals

Each `PortfolioGoal` targets either `NET_VALUE` or `MONTHLY_INCOME` in a chosen
ISO 4217 `currency`, with optional `targetDate` and optional
`expectedAnnualReturn` (`r_a ∈ [0, 10]`, i.e. 0% to 1000% p.a.).

* **`currentAmount`:**
  * `NET_VALUE`: equals `totalValue` when `goal.currency = portfolio.baseCurrency`;
    otherwise `⌊totalValue ÷ rate(goal.currency → baseCurrency)⌋₁₈` using the
    current exchange rate (absent when `totalValue` or the rate is unavailable).
  * `MONTHLY_INCOME`: `⌊trailingIncome(goal.currency) ÷ 12⌋₁₈`, reading
    trailing 12-month recorded income in the goal's exact currency with no FX
    conversion (`0` when no income was recorded in that currency).
* **Progress:** `remainingAmount = max(0, target − current)`,
  `progress = ⌊current ÷ target⌋₁₈`, `isAchieved = current ≥ target`.
* **`monthsRemaining` (when `targetDate` is set):**
  `max(0, (year(targetDate) − year(today)) · 12 + (month(targetDate) − month(today)) + (day(targetDate) > day(today) ? 1 : 0))`.
* **`requiredMonthlyContribution`** (emitted when `monthsRemaining > 0` and
  `remainingAmount > 0`), with effective monthly rate
  `r_m = (1 + r_a)^(1 ÷ 12) − 1` (or `0` when `r_a` is absent or `0`):

```text
if r_m = 0:   required = ⌊(target − current) ÷ n⌋₁₈
if r_m > 0:   G = (1 + r_m)^n
              gapAtMaturity = max(0, target − current · G)
              required = 0                                      if gapAtMaturity = 0
                       = ⌊gapAtMaturity · r_m ÷ (G − 1)⌋₁₈      otherwise
```

* **Backend simulation (`simulateGoalProjection`, `POST /v1/portfolio/goals/simulate`):**
  starts at `balance₀ = currentAmount` (from an owned `goalId` or explicit
  input) and iterates month by month up to `maxMonths = 1200` (100 years):
  `balance_k = balance_{k−1} · (1 + r_m) + monthlyContribution`. Stops at the
  first month `k` with `balance_k ≥ targetAmount` (`achievable: true`,
  `monthsToGoal: k`), or returns `achievable: false`, `monthsToGoal: null`
  after `maxMonths` (or immediately when `monthlyContribution ≤ 0` and neither
  return nor positive balance can grow it). Also reports `projectedAmount`,
  `totalContributed`, `totalGrowth` and `expectedAnnualReturn`.

`evaluatePortfolioGoals` and `simulateGoalProjection`, in
`backend/src/domain/PortfolioGoals.ts`

## Consolidated multi-portfolio view

`GET /v1/portfolios/consolidated` aggregates every portfolio owned by the user
into a single target currency (`currency` query, or the deterministic default
base currency).

* **Portfolios left out (`includeInConsolidated`):** a portfolio whose setting
  is `false` enters none of the values below, the default base currency
  included, and goes to `excludedPortfolios` (`[{ id, name }]`, by name) so the
  screen can say what the sum leaves out. When every portfolio is left out,
  the view answers as an account with no portfolios.
* **Hiding closed positions (`hideClosedPositions`) changes no calculation:**
  a position with no units already contributes zero value and zero
  allocation, and its realized history stays in the transactions and in the
  performance.

* **Default base currency (`resolveDefaultBaseCurrency`):** selects the most
  frequent `baseCurrency` across the user's portfolios, breaking ties
  alphabetically by ISO code (`currencyA < currencyB`), and falls back to
  `'BRL'` when the user has no portfolios.
* **Multi-currency conversion and merging:** all held positions across all
  portfolios are quoted and converted into the target currency in a single
  batch. `allocation.byAsset` merges identical symbols held across multiple
  portfolios by summing `marketValue` and `allocation` (truncated to 18 places).
  `byPortfolio` returns each portfolio's `heldPositionCount`, totals and
  `allocation = ⌊slice.totalValue ÷ consolidated.totalValue⌋₁₈`.
* **Concentration metrics (`concentration`):** computed over consolidated
  `byAsset` (omitting share metrics when any held asset lacks an allocation):
  * `positionCount`: count of distinct held symbols across all portfolios.
  * `largestPosition`: `{ symbol, name, allocation }` of the highest-weight
    asset (ties broken by symbol ascending).
  * `topFiveShare`: `⌊Σ top 5 allocations⌋₁₈`.
  * `hhi`: Herfindahl-Hirschman Index `⌊Σ allocationᵢ²⌋₁₈` (from `1 ÷ N` for
    equal weights up to `1` for a single asset).

`consolidatePortfolios` and `resolveDefaultBaseCurrency`, in
`backend/src/domain/ConsolidatedPortfolio.ts`

## Performance

The daily series of the portfolio's value in the base currency. The window ends
at the start of the current day in UTC, exclusive, and starts at:

| `range` | Start |
| --- | --- |
| `1W`, `1M`, `3M`, `6M`, `1Y` | the same instant, 7 days / 1, 3, 6, 12 months earlier |
| `YTD` | 1 January of the current year, in UTC |
| `MAX` | the day of the ledger's first transaction |

A day becomes a point of the series only when every position held on it, and
every transaction executed since the previous point, has a close and an
exchange rate. Each day's position is rebuilt from the ledger up to that day's
close, so a transaction entered retroactively moves the whole series before it.

Each entry's cash flow, in the base currency at the point's rate:

```text
BUY                        +(q · p + f + t) · x_entry                        contribution
BONUS                      +(f + t) · x_entry
SPLIT (forward, q ≥ 1)     +(f + t) · x_entry
SPLIT (reverse, q < 1)     +(f + t − p) · x_entry                            p = fractionProceeds
SELL                       −(q · p − f − t) · x_entry                        withdrawal
DIVIDEND, JCP, INTEREST    −(q · p − f − t) · x_entry                        distribution
TRANSFER_IN                +(q · close · x_quote + (f + t) · x_entry)        TWR-neutral at close
TRANSFER_OUT               −(q · close · x_quote − (f + t) · x_entry)        TWR-neutral at close
netContributionᵢ = Σ of the flows executed after point i−1's close, up to point i's
```

Evaluating `TRANSFER_IN` and `TRANSFER_OUT` at the day's market close keeps
custody transfers neutral to `twr`: transferring an asset in or out changes
portfolio value and `netContribution` by the same market amount. Similarly,
reverse-split `fractionProceeds` leave the portfolio as cash so the auctioned
fraction does not appear as a market loss. Fixed-income positions supply daily
closes from their mark-to-curve series rather than `MarketQuote`.

The first point counts from the start of the window. A transaction on a day
without a point — a weekend, or a day some held position has no close — still
counts once, at the next point, and never as a gain.

The time-weighted return, chained from the first point:

```text
growth₁ = 1
growthᵢ = growthᵢ₋₁ · (valueᵢ − netContributionᵢ) ÷ valueᵢ₋₁      (valueᵢ₋₁ ≠ 0)
twrᵢ    = growthᵢ − 1
```

Subtracting the day's contribution before dividing is what keeps money put in or
taken out from counting as a gain. An interval with no points makes the
following return span the whole interval. `twr` is a fraction: `0.1` is 10%.

The period's `summary`, from the first point to the last:

```text
valueChange        = value_last − value_first
valueChangePercent = valueChange ÷ value_first                       (absent if value_first = 0)
netContribution    = Σ netContributionᵢ, i > 1
investmentGain     = ⌊valueChange − netContribution⌋₁₈
twr                = twr_last
```

`valueChange` is not a return: it includes the money put in or taken out,
`netContribution`, and the movement of prices and exchange rates. The web shows
it as the change in value, next to that money, and keeps `twr` for the return.
`investmentGain` is what the investments themselves produced in money: since
distributions count as money out and fees as money in, it includes the income
paid out and is net of fees. The web shows it as the "investment result" when
`netContribution ≠ 0`.

The response also carries `statistics`, defined in
[Performance statistics](#performance-statistics).

`trackPortfolioPerformance`, in `backend/src/domain/PortfolioPerformance.ts`

## Dividends

`DIVIDEND`, `JCP` and `INTEREST` are recorded in the ledger like any
transaction: `q` is the number of units that generated the income, `p` the gross
amount per unit, and the net received is `q · p − f − t`. Income does not
require units held on the date, because someone who sells after the entitlement
date still receives it. Two rules:

1. **They do not change the position.** Quantity and average cost stay as they
   were — income is not cost, and it cannot dilute or inflate the cost of
   whoever received it.
2. **They count as a distribution in the performance.** They enter the day's
   `netContribution` with the net amount negated, like a withdrawal — there is
   no cash balance in the portfolio, so income leaves it as a sale's net amount
   does. Because the asset's price drops on the ex date, that day's `twr` is
   `(value + income) ÷ the previous value`: the income does not appear as a
   loss.

A position's income is summed in
`GET /v1/portfolio/positions/:symbol/indicators` (see Position indicators,
below). The portfolio's is summed in `GET /v1/portfolio/income`
(`summarizeIncome`, in `backend/src/domain/PortfolioIncome.ts`):

* Each payment counts net, `q · p − f − t`, under the currency it was recorded
  in. **Currencies are not added together**: converting them would take a rate
  the ledger does not settle — the day's of each payment or today's — and
  either choice would make a past amount move with the exchange rate. Each
  currency has its own totals, the base currency first.
* `total` is everything recorded up to now; `trailingTotal`, what was executed
  from `trailingFrom` on, the same one-year window as a position's
  `trailingIncome`, inclusive of its first instant.
* `byType` splits both totals by `DIVIDEND`, `JCP` and `INTEREST`, leaving out a
  type with no payment.
* Only what was recorded counts: there is no forecast, no announced but unpaid
  income and no portfolio-wide `yield`, which would need one cost in one
  currency.

## Position indicators

`GET /v1/portfolio/positions/:symbol/indicators` describes a position through
two groups, each absent when there is nothing to compute it from.

**Price (`prices`)**, from the instrument's daily closes, in the currency it is
quoted in. Read from 14 days before the start of the one-year window up to the
start of the current day in UTC, exclusive; the 14 days find the close that
prices a first day that fell on a weekend or a holiday (an assumed limit, not
measured: no market in the catalog goes two weeks without a trading session).
Absent when there is no close in the last year.

```text
close, closedOn      = the most recent close and its day
yearLow, yearHigh    = the lowest and highest close of the last year (closes, not intraday prices)
change(window)       = close ÷ opening − 1
opening              = the last close on or before the window's first day
openedOn(window)     = the opening's day, present only with change
closes               = one close per day, from the 1Y opening, or from the first close, to the most recent
```

The windows are `1M`, `3M`, `6M`, `YTD` and `1Y`, with the starts in
Performance, above. A window's change goes without `change` when the history
does not reach its first day, when the most recent close is not later than it,
or when the opening is zero.

A day observed by more than one source has more than one close (TD-028); every
price indicator reads only the most recent of each day, by instant order, the
same one the opening already read. `closes` is the series the asset detail's
price chart draws: it starts at the longest window's opening, so it contains
each window's, and the web cuts a window out from its `openedOn`, with no
calculation.

**Return (`returns`)**, from the position's ledger executed up to the instant of
the request, in the ledger's currency. Absent when there is no transaction.

```text
realizedProfitLoss = Σ over the sales of (q · p − f − t − q · c)  c = average cost before the sale
income             = Σ over the income entries of (q · p − f − t)
trailingIncome     = the same, only for those executed in the last year
yieldOnCost        = trailingIncome ÷ investedValue               (absent if investedValue = 0)
since              = the ledger's earliest executedAt
```

Each sale's result is truncated at 18 places before the sum, and the average
cost is the one from `rebuildPosition`'s replay, the same the position stores. A
stored ledger always rebuilds, because every write rebuilt it; a refusal here is
a broken invariant and answers `500`. There is no total return: adding the
position's unrealized result would require the quote in the ledger's currency,
the same restriction as P&L, above.

`describePositionIndicators`, in `backend/src/domain/PositionIndicators.ts`, and
`realizeProfitLoss`, in `backend/src/domain/PositionLedger.ts`

## Fundamentals

`GET /v1/portfolio/positions/:symbol/fundamentals` describes a position's
instrument through the fundamental indicators its class supports. None is
computed here: each value is what the market data source reports, and the
response says which source it is, in `source`, because another source may
compute the same indicator differently (window, adjustment, currency). The web
states that in the section's footer.

| Class | Indicators, in display order |
| --- | --- |
| `STOCK` | P/E, dividend yield (12M), ROE, profit margin, debt/equity, revenue growth, earnings growth, free cash flow (12M) |
| `REIT` | dividend yield (12M), debt/equity, revenue growth |
| `ETF`, `FUND` | dividend yield (12M) |
| `CRYPTO`, `BOND`, `TREASURY`, `CASH`, `OTHER` | none: `not-applicable`, with no query to the provider |

* REIT: property depreciation distorts earnings, so P/E, ROE, margin and
  earnings growth read the class poorly (the usual multiple is over FFO, which
  the source does not report).
* ETF and fund: the multiples would be those of the fund's portfolio, not of the
  fund itself; only the yield belongs to the fund.
* Generic "growth" is represented by revenue and earnings growth, which say what
  is growing.

```text
priceToEarnings = price ÷ earnings per share over the last 12 months (multiple)
dividendYield   = income paid over the last 12 months ÷ price (fraction)
returnOnEquity  = net income over the last 12 months ÷ shareholders' equity (fraction)
profitMargin    = net income ÷ revenue, last 12 months (fraction)
debtToEquity    = total debt ÷ shareholders' equity, last quarter (multiple)
revenueGrowth   = last quarter's revenue ÷ that of the same quarter a year earlier − 1 (fraction)
earningsGrowth  = last quarter's earnings ÷ those of the same quarter a year earlier − 1 (fraction)
freeCashFlow    = cash generated over the last 12 months after investments and interest (value, in the statements' currency)
```

Fractions come as `0.12` for 12%, multiples as `1.5` for 1.5 times, and the web
shows them as a percentage and as `1.50×`; the growth figures carry sign and
colour. Free cash flow comes with `currency`, the statements' currency, which
may differ from the quote currency, and is shown abbreviated (`R$9B`). Each
`figures[i]` without a `value` is an indicator the source does not report for
the instrument, displayed as "Not reported"; P/E with negative earnings usually
lands here.

| `outcome` | Meaning | Web |
| --- | --- | --- |
| `reported` | the source answered; `figures` carries one item per indicator of the class | the grid, with an `InfoTip` per indicator |
| `not-applicable` | the class supports no indicator | "Company fundamentals do not apply to this asset's class" |
| `not-found` | the source does not know the instrument, or it has no market to be translated | "The market data source has no fundamentals for this asset" |
| `unavailable` | the source failed or has no key | an error with a retry |

`fundamentalMetricsOf` and `describeFundamentals`, in
`backend/src/domain/Fundamentals.ts`

## Benchmarks

An optional comparison series in `GET /v1/portfolio/performance` accepts either
an official Brazilian economic index or an arbitrary catalog/private ticker:

* **Namespace and resolution order:**
  1. Explicit economic index in the `series:` namespace — `series:CDI`,
     `series:SELIC`, `series:IPCA` — always resolves to the BCB SGS series,
     preventing collisions with catalog or private instruments that happen to
     share an index symbol.
  2. Visible catalog or private instrument ticker (up to 16 characters,
     normalized uppercase).
  3. Bare `CDI`, `SELIC` or `IPCA` falls back to the economic series only if no
     visible instrument matches that symbol. Otherwise answers `404`.
* **Economic benchmark series (`buildEconomicIndexCloses`):** indexed from base
  `100` in `BRL`:
  * `CDI` and `SELIC`: compound each published daily rate
    `level ← level · (1 + rate ÷ 100)` starting after the first observed point
    in the window, carrying the latest level across non-business days.
  * `IPCA`: compounds on Brazilian business days via the shared
    `ipcaDailyBusinessDayFactor` helper, falling back to the latest published
    IPCA month strictly before any unpublished month (queried from 3 months
    before the window start).

```text
valueBase(point) = close(point) · rate(point)                    rate = 1 in the base currency
twr(point)       = valueBase(point) ÷ valueBase(portfolio's first point) − 1
```

It is measured on the portfolio's own points, so both series start on the same
day and span the same window, and in the portfolio's base currency, at the rate
of each day, so an exchange-rate move counts in both alike. `close` and `rate`
are each the latest on or before the point, at most 7 days earlier
(`BENCHMARK_CARRY_DAYS`), because the benchmark's market may be closed on a day
the portfolio's trade; both are read from 7 days before the window for that. A
later point without them is left out; without them on the first point, or with a
zero value there, the series is empty. `close` is the quoted close (or index
level for economic series), in the benchmark's `currency`.

For ticker benchmarks it is a pure price return: it does not reinvest the
benchmark's income, while the portfolio's `twr` counts the income it was paid.
The web says so beside the comparison.

### IPCA-deflated real return

Passing `realReturn=true` to `GET /v1/portfolio/performance` deflates every
point's `twr` (and the optional benchmark's `twr` and `summary.twr`) by
Brazilian IPCA (`applyRealReturnDeflation`):

```text
inflationFactor(day) = ipcaLevel(day) ÷ ipcaLevel(firstPoint)
realTwr(day)         = ⌊(1 + nominalTwr(day)) ÷ inflationFactor(day) − 1⌋₁₈
```

* `ipcaLevel` is built by the same `buildIpcaIndexSeries` business-day pro-rata
  compounding used for `IPCA_PLUS` fixed income and `series:IPCA` benchmarks,
  fetching IPCA from 3 months before `firstPoint` so unpublished trailing
  months fall back to the last published IPCA month.
* The response adds `realReturn: true`, `inflationAvailable` (boolean),
  `inflationAvailableThrough` (`YYYY-MM` of the latest published IPCA month
  applied, or `null`) and `inflationEstimated` (`true` when any month in the
  window used fallback estimation).
* When the deflation is applied, `statistics` is recomputed from the deflated
  series, so the drawdown, volatility and annualized return are real, and
  `moneyWeighted` is left out: deflating it would need each flow restated in
  the money of one date, which this endpoint does not do. When IPCA is not
  available (`inflationAvailable: false`) the nominal `statistics` are kept,
  with the nominal series.

`benchmarkReturnsOf`, in `backend/src/domain/PortfolioPerformance.ts`, and
`economicBenchmarkOf` / `applyRealReturnDeflation`, in
`backend/src/domain/EconomicBenchmarks.ts`

## Net worth

`GET /v1/net-worth` computes a read-only net worth snapshot combining
consolidated investment assets with open personal finance liabilities, without
coupling writes between the two domains (`calculateNetWorth` in
`backend/src/domain/NetWorth.ts`):

* **Assets:** delegates to `GetConsolidatedPortfolioService`, inheriting its
  explicit `currency` query or deterministic default base currency, and its
  `excludedPortfolios`: a portfolio left out of the consolidation is left out
  of the net worth too. When the
  user holds no units across all portfolios, `assets.total = '0'`; if quotes or
  FX rates are missing for any held position, `assets.total = null`.
* **Liabilities:** reads all open (`cancelledAt = null`, `settledOn = null`)
  one-time bills and installment bills, plus open recurring expenses due
  through `endOfMonth(today)` (matching personal finance `outstanding` scope so
  future recurring projections beyond the current month are excluded). Each
  open bill's `amount − settledAmount` is converted to the target currency at
  current exchange rates; bills whose currency has no available rate increment
  `liabilities.unpricedCount` and record their currency in
  `liabilities.unpricedCurrencies`.
* **Totals and completeness:**
  ```text
  netWorth   = assets.total − liabilities.total          (null when assets.total is null)
  isComplete = assets.total ≠ null ∧ missingQuoteCount = 0 ∧ unpricedCount = 0
  ```
* `liabilities` also breaks down `overdue`, `creditCards` and `byKind`
  (`oneTime`, `installments`, `recurring`), each as `{ amount, count }`.

## Performance statistics

`GET /v1/portfolio/performance` returns `statistics` computed from the same
series as the chart (`performanceStatisticsOf`, in
`backend/src/domain/PerformanceStatistics.ts`). It is absent when the series has
fewer than two points or they fall on the same day. Arithmetic runs at 40
significant digits; outputs are truncated to 18 decimal places, except the
solved money-weighted return, which is rounded half-even to 18 places so that
an approximation such as `0.2099…9` reads `0.21`.

Each point's wealth index is `Wᵢ = 1 + twrᵢ`.

**Drawdown** (always present):

```text
peakᵢ    = max(W₁ … Wᵢ)
max      = min over i of (Wᵢ ÷ peakᵢ − 1)           ≤ 0
current  = W_last ÷ peak_last − 1                  ≤ 0
```

When `max < 0`, `peakOn` is the date of the peak before the deepest point,
`troughOn` the date of that point, and `recoveredOn` the first later date with
`W ≥` that peak, absent while it has not recovered. Because it is computed on
the time-weighted return, a withdrawal is never a drop and a contribution never
a recovery.

The annual figures below count only from the first point with a nonzero value,
`since`, so days before the first money went in do not dilute them. `days` is
the number of calendar days from `since` to the last point.

**Annualized time-weighted return** (only when `days ≥ 365`):

```text
annualized = (W_last ÷ W_since)^(365 ÷ days) − 1
```

Shorter spans are not annualized, following the GIPS rule that a return for
less than a year is not stated as an annual rate.

**Money-weighted return** (`moneyWeighted`, internal rate of return). With
`V₀` the value at `since`, `V_K` the last value, and `CFⱼ` each point's nonzero
`netContribution` at calendar day `kⱼ` after `since`, it is the daily growth
`g > 0` that solves

```text
V₀ · g^K + Σⱼ CFⱼ · g^(K − kⱼ) = V_K
periodReturn = g^K − 1
annualized   = g^365 − 1                           (only when K ≥ 365)
```

Flows count at the end of their point's day, as in the time-weighted return.
The root is searched for in a period growth `g^K` from 0.01 to 100 (a period
return from −99% to +9 900%), on a 48-step logarithmic grid followed by the
Illinois method, until consecutive estimates of `g` differ by at most 10⁻³⁰.

The equation can have several roots or none. The value is returned only when
the root found is provably the only one: the balance carried at that rate,
`B₀ = V₀`, `Bⱼ = Bⱼ₋₁ · g^(kⱼ − kⱼ₋₁) + CFⱼ`, is never negative and is positive
over at least one day. Then the terminal balance minus `V_K` has the sign of
`g − g*` for every other `g`, so no other root exists. Otherwise
`moneyWeighted` is absent rather than one of several rates. It is computed only
for the nominal series; see [IPCA-deflated real return](#ipca-deflated-real-return).

**Volatility** (only with at least 20 returns):

```text
rᵢ          = Wᵢ ÷ Wᵢ₋₁ − 1                         for points whose previous value ≠ 0 and Wᵢ₋₁ > 0
s           = sample standard deviation of the rᵢ (n − 1)
perYear     = n · 365 ÷ (calendar days spanned by the n returns)
annualized  = s · √perYear
```

`observations` is `n`. Scaling by the observed number of returns per year,
instead of a fixed 252, keeps the result right when holidays or missing closes
remove days from the series.

Not computed: Sharpe or Sortino ratios (they need a risk-free series chosen
per currency), beta and correlation (they need a benchmark with the same
points), and value at risk.

## What these definitions do not do

* **No automated trade orders or sell suggestions.** Contribution splitting
  computes target amounts by asset class (`scope=type`) or by class and then
  asset (`scope=asset`) without placing orders or recommending sales; see
  [Target allocation](#target-allocation).
* **Recorded income is not converted.** `GET /v1/portfolio/income` (and
  `MONTHLY_INCOME` goals) keeps each currency apart; see
  [Dividends](#dividends).
* **No selectable per-lot cost basis for variable income.** Weighted average
  cost governs positions and realized P&L across the ledger; FIFO lot
  reconstruction is derived read-only exclusively for Brazilian fixed-income
  regressive IR estimation.
* **The realized result does not enter P&L.** `profitLoss` is always the
  unrealized result of what is still held; each position's realized result
  appears only in its indicators, and the portfolio does not add it up.
* **There is no separate exchange-rate effect.** See P&L, above.
* **No full tax return or DARF assessment.** Variable-income `taxes` are the
  amounts entered on transactions, added to cost. Brazilian fixed-income
  regressive IR is provided as an estimate only (excluding short-term IOF under
  30 days and come-cotas).
* **There is no intraday price in the series.** Performance uses daily closes
  (or daily fixed-income curve values); the overview and positions use the
  provider's latest quote, with a 60s cache.
