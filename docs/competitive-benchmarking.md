# Competitive benchmarking

What three investment trackers document about the patterns ex3 cares about, and
what ex3 took from each. Read on 2026-10-29 from the vendors' own pages; a claim
below is only what the page says, not something verified inside the product.
The finances module's expense categories are benchmarked apart, in
[Expense categories](#expense-categories), and the portfolio settings and the
hiding of closed positions in
[Portfolio settings and closed positions](#portfolio-settings-and-closed-positions).

| Source | Page |
| --- | --- |
| Sharesight | <https://www.sharesight.com/investment-portfolio-performance/>, <https://help.sharesight.com/show_portfolio/> |
| Snowball Analytics | <https://help.snowball-analytics.com/features/> |
| getquin | <https://www.getquin.com/portfolio-tracker> (marketing copy) |

## What the references document

* **Return split into its sources (Sharesight).** The portfolio summary shows
  capital gain, income and currency gain apart, each in money and percent, and
  their sum as total return; each section has a short inline explanation with a
  link to the method. Capital gain is "either in unrealised profit or both
  realised and unrealised profit", a setting.
* **Benchmark as an index (Sharesight).** "Performance Index" rebases the
  portfolio and the benchmark to 10,000 points; any listed security can be the
  benchmark.
* **Received apart from forecast (Snowball).** Dividend history "is taken from
  the imported transactions"; forecasts and calendar entries are marked
  "Estimated", and the page warns that they can change.
* **Targets before rebalancing (Snowball).** Rebalancing suggestions start from
  "target allocations" the user sets for categories and holdings.
* **Overexposure (getquin).** An "X-ray" of stocks and ETFs to "identify
  potential overexposure", and splits by geography, industry and asset class.
* **Freshness.** None of the pages says how often prices refresh or what is
  shown when one is missing: Sharesight says only that the price is "the current
  price or the closing price of the selected end date".

## What ex3 does with them

| Pattern | In ex3 | Why |
| --- | --- | --- |
| Inline definitions | Every Overview figure has an info button with its definition, its exchange rate and what it leaves out; the chart's says how a missing close is treated | Plan priority 1; the references link to long articles, ex3 says it in place |
| Freshness and gaps stated | The quote time, the fallback and stale warnings, the missing symbols and rates, and a refresh that says when it did not recover | Where the references are silent, ex3 differentiates |
| Income apart from price | "Recorded income" sums what the ledger records, net of fees and taxes, per currency, labelled "not a forecast"; profit/loss says income is not in it | Snowball's received/estimated line, without the estimate |
| Capital, income and currency gain in one total | **Not adopted.** P/L stays unrealized and at today's rate, income stays apart, and there is no currency effect | A total return needs realized results, income and a currency split computed in one currency on one rule; adding today's pieces would mix bases ([`financial-rules.md`](financial-rules.md#what-these-definitions-do-not-do)) |
| Concentration | A line under the allocation names the largest position and what the three largest hold together | getquin's overexposure, from the shares the API already computes; ETF look-through needs holdings data ex3 does not have |
| Benchmark | The return view compares the portfolio's TWR with `BOVA11` or `VOO` over the same days | Already in place; rebasing to an index is the same comparison drawn differently |
| Target allocation and rebalancing | The allocation's class view compares each class with the target the user set, as a gap in percentage points and in money. Asset targets are set within each class (each class's assets add up to 100%), so the class plan decides how much goes to a class and the asset plan only splits it; a contribution is split across the classes below target and, by asset, then within each class. Nothing names an asset to sell ([`financial-rules.md`](financial-rules.md#target-allocation)) | Snowball's targets-first rebalancing, from the user's own plan; with no plan nothing is suggested, and an unpriced position removes the gaps instead of guessing them |
| Broker import, aggregation, community | **Out of scope** | Not part of ex3's product; the finances module is kept apart from the portfolio by design |

## Expense categories

What budgeting apps and a Brazilian household-finance guide document about
expense categories, read on 2026-11-11 from their own pages. As above, a claim
is only what the page says.

| Source | Page |
| --- | --- |
| Serasa | <https://www.serasa.com.br/minhas-contas/blog/como-organizar-as-contas-de-casa-economizar/> |
| YNAB | <https://www.ynab.com/blog/how-many-ynab-categories>, <https://www.ynab.com/3-budget-category-setups-for-beginners> |
| Copilot Money | <https://help.copilot.money/en/articles/10684301-category-tips-tricks>, <https://help.copilot.money/en/articles/9829368-other-category> |
| Mobills | <https://ajuda.mobills.com.br/artigo/360052868553-o-que-sao-categorias> |
| Monarch Money | <https://help.monarch.com/hc/en-us/articles/360048883851> refused the request (HTTP 403); only a search snippet was seen |

### What the references document

* **Groups by purpose (Serasa).** Household bills by what they pay for:
  housing (rent, condominium, financing), fixed bills (water, electricity, gas,
  internet, phone), food, transport, education, health (health plan,
  medication, appointments), services and subscriptions (streaming, paid apps,
  gym) and other (clothes, gifts, small repairs) — each with examples. A second
  list in the same article sorts by rhythm instead: fixed, variable, seasonal
  (school supplies, taxes, year-end gifts) and extra.
* **Few categories, earned (YNAB).** "Start with fewer categories and then let
  any new ones earn their way into your budget", tested by "Will adding this
  category actually change my behavior?". New budgets get groups by rhythm —
  Bills, Frequent, Non-Monthly, Goals, Quality of Life Goals — and the beginner
  template puts insurance with the car ("Auto Insurance") and medical costs
  with the rest of the non-monthly ones.
* **Need and want (Copilot).** Default categories at onboarding, which the
  pages do not list, and a mandatory "Other". Its tips group categories into
  "Need" (rent, transportation, subscriptions) and "Want" (clothing,
  restaurants, shops).
* **Free categories, manual tagging (Mobills).** The help names a few
  (food, leisure, housing, studies, transport, travel) and says the app does
  not categorize on its own, so every category is chosen by hand.
* **Monarch** pairs a purpose with its subcategories in the snippet seen:
  "Food & Dining" (groceries, restaurants, coffee shops), "Auto & Transport".

### What ex3 does with them

| Pattern | In ex3 | Why |
| --- | --- | --- |
| Purpose, not instrument | Eleven categories by what a bill pays for. Insurance, taxes and debt were instruments that cut across purposes — car insurance was both *Transportation* and *Insurance*, the vehicle tax both *Transportation* and *Taxes* — so they went: what belongs to a purpose stays there, and the rest is *Financial* (loans, card statements, income tax, life insurance, bank fees). *Personal care* joined *Health & wellness* | Serasa and Monarch group by purpose; two homes for one bill make the category reports disagree with the user |
| Examples in place | Each category shows its examples under its name in the picker, which also finds it by them | Serasa lists examples per group; ex3 has no automatic categorization (as Mobills), so the choice must be quick and unambiguous by hand |
| A small fixed list | Eleven categories plus the free-text subcategory, and "Other" always present | YNAB's "fewer categories" and Copilot's mandatory "Other"; detail goes in the subcategory rather than in more categories |
| Groups by rhythm (YNAB, Serasa's second list) | **Not adopted** as categories | Rhythm is already a bill's kind — one-time, installment or recurring — which the reports split on separately |
| Need and want (Copilot) | **Not adopted** | It is a judgement per bill, not a property of a category, and would need a second field |
| User-defined categories | **Not adopted** | A fixed enum keeps the reports comparable across users and periods; the subcategory covers what the list does not |

## Portfolio settings and closed positions

What investment trackers document about hiding sold-out positions, settings
kept per portfolio and leaving a portfolio out of a total, read on 2026-12-22
from their own pages. As above, a claim is only what the page says.

| Source | Page |
| --- | --- |
| Sharesight | <https://help.sharesight.com/open-positions-and-open-and-closed-positions/>, <https://help.sharesight.com/show_portfolio/>, <https://www.sharesight.com/blog/see-gains-on-sold-stocks-with-sold-securities-report> |
| Stockopedia | <https://www.stockopedia.com/learn/folios/managing-your-positions-463333> |
| Delta | <https://support.delta.app/en/articles/1718248-how-to-hide-coins-or-assets-you-no-longer-have>, <https://support.delta.app/en/articles/1455275-how-can-i-personalize-delta>, <https://support.delta.app/en/articles/1467773-how-to-hide-your-balances> |
| Stockevents | <https://stockevents.app/help/keep-unfollowed-stocks-as-closed-positions/>, <https://stockevents.app/en/help/understand-holdings-display-options-and-performance-calculation> |
| Gorila | <https://gorila.com.br/blog/lista-de-transacoes> (2018) |
| Snowball Analytics | <https://help.snowball-analytics.com/features/>, <https://help.snowball-analytics.com/tag/manage-portfolios/> |
| Ghostfolio | <https://raw.githubusercontent.com/ghostfolio/ghostfolio/main/README.md>; <https://ghostfol.io/en/features> rendered no text to the fetcher |
| Interactive Brokers, Morningstar | Refused the request (HTTP 403) |

### What the references document

* **Closed positions hidden by default (Stockopedia, Sharesight).** Stockopedia:
  "By default these positions will not be shown in your portfolio holdings
  table", with a checkbox in the portfolio settings and another below the
  table to show them. Sharesight's performance defaults to "Open Positions",
  where "Fully sold holdings are excluded from performance figures", and a
  filter includes them with their realised gains; a separate report lists
  everything sold over a date range.
* **Hiding that changes no figure (Delta).** "Hide 0 holdings" hides assets
  with a zero balance "without affecting any of your calculations"; "Hide small
  holdings" moves those under 0.2% of the total into a collapsible section,
  and they "still count toward your total portfolio worth". Both are global
  view options, not per portfolio.
* **Sold positions kept apart (Stockevents).** "Keep closed positions" shows
  qualifying zero-share positions in a "Closed" section below the open ones,
  with their realized performance; turning it off hides the rows without
  deleting transactions. An account setting.
* **Sold positions gone, returns kept (Gorila).** Once sold or matured, an
  asset can no longer be seen in the portfolio, and its return still counts in
  the performance — automatic, with no setting.
* **Settings per portfolio (Snowball).** Taxes, cash tracking and the currency
  of display are set per portfolio, portfolios combine into a composite one,
  and targets nest: categories hold categories and holdings.
* **Privacy (Delta, Ghostfolio).** Delta's "Hide Your Balances" shows
  percentages or stars in place of amounts; Ghostfolio lists a "Zen Mode"
  without describing it.
* **Leaving a portfolio out of a total.** None of the pages read describes it.

### What ex3 does with them

| Pattern | In ex3 | Why |
| --- | --- | --- |
| Hide closed positions | A per-portfolio setting, off by default, with a switch on the assets screen and the Overview's positions card that saves it in one click; both say how many positions it hides | Stockopedia's checkbox, per portfolio rather than global, because a trading portfolio and a long-term one want different lists; saying the count avoids Gorila's silent disappearance |
| Hiding changes no figure | Totals, allocation, performance and transactions ignore the setting | Delta's rule; a closed position is already worth zero, and its realized history must stay |
| Excluding sold positions from performance (Sharesight) | **Not adopted** | The TWR is computed over the portfolio's cash flows; dropping a sold position would change past returns |
| Description and colour per portfolio | A description up to 280 characters and one of ten colours, named in the picker so colour is never the only cue, carried to the switcher, the consolidated view and the net worth | Telling portfolios apart at a glance; none of the pages lists it, so ex3 differentiates |
| Leaving a portfolio out of a total | "Include in the consolidated view", on by default; the consolidated view and the net worth name the portfolios they leave out | Not documented by the references; a note keeps the sum honest about what it omits |
| A composite portfolio (Snowball) | **Already covered** | The consolidated view sums every included portfolio |
| Privacy (Delta) | **Already covered** | The global privacy mode ("Privacy", `Alt+P`) hides amounts across the app |
| Hide small positions (Delta) | **Not yet adopted** | A candidate for the same settings, with a threshold the user would need to choose |
