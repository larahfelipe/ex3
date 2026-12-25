# Responsiveness

Layout behaviour of the frontend (`web/src`) at each validation width, used as
the criterion for TASKS 15.2 to 15.4 and for every later task that touches the
UI. Each row describes what the code does today, with the place that guarantees
it.

## Reference

| Item | Value |
| --- | --- |
| Scale | Default Tailwind CSS 4 breakpoints, with no `@theme` override |
| Validation widths | 320, 375, 768, 1024, 1440 px |
| Scope | `web/src` — `(public)` and `(protected)` routes, primitives in `components/ui` |
| Capture commit | `4363487` |
| Capture date | 2026-09-19 |

| Variant | Minimum width | Use in the project |
| --- | --- | --- |
| `max-sm` | up to 639 px | 16 occurrences — bottom bar, full-width button, `sr-only` label |
| `sm` | 640 px | 66 occurrences — the app's only structural cut |
| `md` | 768 px | no direct use; only the `@md` container variant |
| `lg` | 1024 px | two-column public layout, the dashboard's three-column grid and the asset detail's two grids |
| `xl` | 1280 px | unused since TASK 15.2 |
| `@md` | 448 px container | allocation chart orientation, in `allocation-chart.tsx`; the finance column charts' phone layout and column gaps, in `finance-charts.tsx` |

The product's real cut is a single one, at 640 px: below it navigation is a
bottom bar and everything stacks; above it navigation is a fixed 10 rem rail and
the content takes the rest. The `lg` and `xl` variants refine grids that are
already stacked, never the navigation.

## Layout rules

| # | Rule | Verification |
| --- | --- | --- |
| R1 | No horizontal document scrolling at any width from 320 px up | 1.4.10 · content in relative units; overflow confined to its own container; a grid that stacks below a breakpoint sets `grid-cols-1`, or `min-w-0` on its items, so content that does not wrap cannot widen its single column |
| R2 | Overflow allowed only inside a declared region, named and keyboard reachable | 1.4.10, 2.1.1 · `components/ui/table.tsx`, a named and focusable region while it overflows |
| R3 | Touch target of at least 44 px on a coarse pointer | 2.5.8 · `min-h-11` and `max-sm:min-w-11` in `sidebar.tsx`; below `sm`, `--field-height` and `--control-height` (2.75 rem) in `globals.css` for every field, button and segmented control |
| R4 | Text never truncated without an accessible alternative to the full value | 1.4.4 · `title`/`sr-only`, or a cell with the exact value |
| R5 | The screen's primary action reachable without horizontal scrolling and without leaving the flow | 2.4.3 · `max-sm:w-full` on header and state buttons |
| R6 | Live height measured in `dvh`, not `vh`, wherever the browser bar or the virtual keyboard moves | `dialog.tsx`, `alert-dialog.tsx`, `(public)/layout.tsx`, with `interactiveWidget: 'resizes-content'` in the root `viewport` |
| R7 | No fixed width greater than 320 px on a flow element | sweep of `min-w-` and literal widths |

## Behaviour by width

### 320 px and 375 px — below `sm`

| Region | Behaviour |
| --- | --- |
| Navigation | Bar fixed at the bottom, minimum height `--navigation-bar` (3.75 rem) plus `env(safe-area-inset-bottom)` (enabled via `viewportFit: 'cover'`), translucent blurred surface, five 44 px targets spread across it — overview, assets, portfolios, finances and net worth — with compact 10 px / tight-tracked labels below 360 px so every label stays untruncated even at 320 px; automatically hidden while a mobile virtual keyboard shrinks the layout viewport (`pointer: coarse`, width `< 40 rem`, height `<= 28 rem`). The top bar comes before it in tab and reading order |
| Top bar | `NavigationHeader`, sticky at the top (`z-30`, translucent blurred background, `env(safe-area-inset-top)` aware), minimum height `--navigation-header` (3.5 rem): the wordmark on the left linking to the overview, and four 44 px targets on the right (`gap-0.5`) — *Command palette* search, *Privacy mode* toggle, *Notifications* bell (popover bounded to `calc(100vw - 1rem)` with vertical scroll), and the *Account* menu, the holder's initials, which holds the account page, the theme, the language and *Sign out*, so signing out is never one stray tap away |
| Toasts | Top centre, 16 px from the sides, starting 8 px under the sticky top bar (`env(safe-area-inset-top)` + `--navigation-header` + `0.5 rem`), with enlarged 32 px close and 40 px action targets below `sm`. From `sm` up, `bottom-right` with independent `{ bottom: '1rem', right: '1rem' }` offset. The `Toaster` switches by `(width < 40rem)`, matching `max-sm` |
| Page shell | `<main>` with `min-h-dvh` shell and `pb-[calc(var(--navigation-bar)+env(safe-area-inset-bottom,0px))]`; the container in `(protected)/layout.tsx` gives 16 px horizontal and 16 px vertical padding (`px-4 py-4`) below `sm`, expanding to `sm:px-6 sm:py-6`, `lg:px-8 lg:py-8`, and `xl:px-10` |
| Page headers & toolbars | `PageHeader` stacks title/description above actions below `sm` (`flex-col sm:flex-row`) with `text-xl sm:text-2xl` display titles, and sets `sm:flex-1 sm:basis-56` on the text block so long descriptions wrap cleanly beside compact controls on tablet/desktop. Overview pairs full-width `PortfolioSwitcher` (`max-sm:flex-1 sm:max-w-64`) above a balanced 50/50 row for *Consolidated* and *Add asset*. `SectionHeader` uses `leading-snug` and `min-w-0 flex-1 sm:basis-44` so compact actions (e.g. *Refresh*, month stepper) stay inline even at 320 px. On *Net worth* and *Consolidated*, the display currency and *Refresh* share one row below `sm`: the select takes the width the label leaves, down to 5 rem, and the label wraps before the two could meet |
| Dashboard | A single stack below `xl`: portfolio value (full-width total above secondary metrics), performance chart (aligned metric/benchmark/real-return controls), allocation, positions summary, recorded income, portfolio goals, recent transactions |
| Allocation | Container below `@lg` (512 px): ring (`size-40 @lg:size-48`) above legend in a column; past `@lg`, ring and legend sit side by side. The 4-view `SegmentedControl` has `overflow-x-auto` safety, numeric cells use `whitespace-nowrap tabular-nums`, and target/split action buttons span evenly (`max-sm:flex-1`). Target editors stack row inputs into a 2-column grid below `sm` and pin the live 100% total strip above `DialogFooter` |
| Positions | Search, class filter and "Hide closed positions" switch (`grid-cols-1` below 420 px, `grid-cols-2` from 420–639 px), and sort toolbar stay neatly aligned without truncation; table shows the asset with its quantity and share, the value with its result, and the actions menu, so every amount sits in one column and the row fits at 320 px |
| Dashboard tables | Primary columns only: positions summary hides the standalone result column below `sm`, with quantity and share under the symbol and `<ProfitLoss />` under the value, matching `PositionsTable`; the allocation legend moves the value under the percentage in a card narrower than 18 rem, the consolidated class table does the same below `sm`, the by-portfolio tables of the consolidated view and the net worth put the share under the portfolio's name and the result under its value, and the net worth liabilities count each kind's bills under its name; recorded income hides the all-time column below `sm` and stacks it beneath the 12-month total; transactions collapse to two columns below `sm` while surfacing quantity × unit price inline beneath the type and date |
| Bills, cards & income tables | Bills, credit card statements, income entries, recurring incomes, and payment history progressively collapse secondary columns (`max-lg:hidden`, `max-md:hidden`, `max-sm:hidden`), surfacing metadata, overdue distance, and status inline under the description; mobile row secondary actions collapse into a compact `DropdownMenu` so col 1 stays readable at 320 px. `CardLabel` enforces `max-w-full min-w-0` and `CardTile` grids set `grid-cols-1` so cards never overflow or overlap action icons |
| Residual scrolling | Whatever still overflows (e.g. the 9-column cash-flow projection, which pins a sticky `Month` column) stays inside the named keyboard-reachable region in `components/ui/table.tsx` — never the document |
| Asset detail | Single column below `xl` (price movement `3fr/2fr` split delays to `xl:`; 5 return tiles use `flex-wrap` with `min-w-[5.25rem] flex-1`); fixed-income metrics use `grid-cols-2 md:grid-cols-3 xl:grid-cols-4` and market/fundamentals use `grid-cols-2 md:grid-cols-4`. On `/assets/import`, the sticky confirmation bar clears the mobile bottom bar (`bottom-[calc(var(--navigation-bar)+env(safe-area-inset-bottom,0px)+0.75rem)] z-20 sm:bottom-4`) |
| Change histories | The asset's and the finance records' timelines keep a 24 px icon column at every width. An event's day sits beside its title and drops under it when the two do not fit, and a long file name, note or changed value breaks anywhere (`wrap-anywhere`) instead of widening the card. The asset's history was seen at 320, 390, 768 and 1440 px |
| Forms & dialogs | Single-column forms below `sm`; bottom-sheet dialogs cap height to `calc(100dvh - max(1rem, env(safe-area-inset-top)) - 0.5rem)`, left-align headers (`pr-10 sm:pr-8` on titles), and pad footers with `env(safe-area-inset-bottom)`. From `sm` up, dialogs enforce `sm:w-[calc(100vw-2rem)]` so `2xl`/`3xl` modals always keep a 16 px margin. `CommandPalette` anchors near the top on mobile (`max-sm:top-[max(1rem,env(safe-area-inset-top))]`) so typing never shifts the input; `SearchableSelect` and `BenchmarkPicker` skip search auto-focus on coarse pointers |
| Finance overview & calendar | The month's figures share one card, `grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4`, with what is still owed this month across the first two columns; the alert strips split at `sm`. Below `sm` the figures are `text-lg` with a 20 px gap, so a half-width one holds an amount up to R$ 9.999.999,99 at 360 px, measured in Chromium; below 360 px they stack. The hero amount of every screen steps down to 36 px below 375 px, so that it holds up to R$ 88.888.888,88 of either sign inside its card at 320 px, also measured. The bill calendar delays its 2-column split to `xl:` and drives day-cell labels via `@container` (`@max-[40rem]:hidden`), using narrow weekday initials and centered day badges below `sm` plus smooth scroll to day bills on explicit day tap |
| Finance tabs | The nine tabs scroll smoothly inside a scrollbar-hidden rail bleeding edge-to-edge below `sm`, automatically center the active tab (`scrollIntoView({ inline: 'center' })` + `scroll-px-8`), and display subtle left/right gradient edge fades whenever more tabs exist off-screen |
| Finance charts | Each column chart answers to its own width: under 448 px the scale sits above the plot and columns take full width; dense (>12 months) labels switch at `1.25 rem` per column to prevent collisions; `ChartTable` cells keep `whitespace-nowrap tabular-nums` |
| Controls | Fields, select triggers, buttons, and segmented controls keep 44 px height below `sm` and on coarse-pointer tablets (`@media (pointer: coarse)`), with `xs` buttons at 44 px and `xxs` / `Switch` / `InfoTip` using pseudo-element hit-area expansion (`>= 44 px` touch target). Select triggers use `text-sm` to avoid premature truncation without causing iOS input zoom; `Input` switches from `text-base` to `sm:text-sm` in lockstep with `--field-height` |
| Virtual keyboard | `interactiveWidget: 'resizes-content'` shrinks the layout viewport so dialogs and focused fields stay visible above the keyboard, while the mobile bottom bar hides at compact keyboard heights (`max-height: 28rem` on coarse pointers) |
| Authentication | Form column only below `lg` with tighter mobile padding (`px-4 py-6 sm:px-10 sm:py-8`), `text-2xl sm:text-3xl` heading, stacked step buttons below `360 px`, and theme-matched `BotChallenge` |

### 768 px — above `sm`, below `lg`

| Region | Behaviour |
| --- | --- |
| Navigation | Rail sticky on the left, `--navigation-rail` (5 rem), label visible on one line across the rail's 72 px (4 px of rail padding, none on the item), which holds the longest, "Notificações" at 71 px, brand visible as a link to the Overview, *Notifications* first in its footer with its popover opening to the right; `<main>` beside it, in the layout's flex row. *Sign out* is the last item of the footer when the window is tall enough to hold it without scrolling the rail (`navigation-tall` in `globals.css`): 49 rem for the icon rail, which needs 767 px, and 38 rem for the expanded one, which needs 590 px. In a shorter window, and below `sm`, it is in the account menu |
| Toasts | Bottom right, 24 px from the edges, as on every width from `sm` up |
| Usable width | 640 px of content, with 24 px of side padding (`sm:px-6`) |
| Dashboard | Still a single stack — the grid only splits at 1280 px |
| Allocation | Container above 448 px: past `@md`, ring and legend side by side |
| Positions | Filters in a row; the eight columns return and the table may overflow, inside the named scrollable region |
| Finance tabs | In Portuguese the tabs take 597 px, so beside the expanded menu they scroll in their own row below 853 px of screen, 725 px with the menu collapsed; the list is at least the row's width (`w-max min-w-full`), so its baseline runs under every tab |
| Finance charts | Past 448 px of chart, as here, the scale returns to the left of the plot, `R$ 0` at its foot, and columns sit 8 px apart, 4 px past 12 months until 576 px — the layout from before the phone one, which desktop widths keep |
| Dialogs | Centred, rounded corners, `max-w-lg` (32 rem) unless the dialog widens it (`sm:max-w-xl`, `2xl` or `3xl` for the longer forms and details), height capped at `calc(100dvh - 2rem)` to leave the frame, with the same pinned header and footer around a scrolling body, the header ruled off once the body scrolls; a record's summary panel and facts take two columns; the close button is a 32 px target |
| Authentication | The form column only, centred: the art joins with the grid, at 1024 px |

### 1024 px — `lg`

| Region | Behaviour |
| --- | --- |
| Usable width | 752 px of content with the menu expanded and 880 px with it collapsed, with 32 px of side padding (`lg:px-8`) |
| Dashboard | Stacks allocation and positions full width at 1024 px so the allocation card renders ring and legend side by side (`@lg:flex-row`) without horizontal scroll; splits into a 12-column grid (`xl:col-span-5` / `xl:col-span-7`) from `xl` (1280 px) up |
| Consolidated & Net worth | Sibling top-level cards (no double-nested card containers), delaying 2-column table grids to `xl:grid-cols-2` so portfolio breakdowns stay readable at 1024 px |
| Asset detail | Price movement `3fr/2fr` split delays to `xl:` so the five return tiles never compress at 1024 px; fixed-income metrics arrange in a balanced 3-column grid (`md:grid-cols-3`) |
| Finance calendar | Delays its 2-column split to `xl:grid-cols-[minmax(0,1fr)_22rem]` so the 7-column calendar has the full 752 px width at 1024 px and renders day markers cleanly |
| Authentication | Screen split into two equal columns, form on the left and art on the right |
| Positions | The table normally fits with no horizontal overflow |

### 1440 px — `xl`

| Region | Behaviour |
| --- | --- |
| Usable width | 1152 px of content with the menu expanded and 1280 px with it collapsed, with 40 px of side padding (`xl:px-10`) |
| Dashboard | Same grid as 1024 px, leaving ~760 px for the summary table with the menu expanded |
| Account | The page keeps to 48 rem (`max-w-3xl`), so a password field is 726 px wide rather than 1110 px |
| Other regions | Same as 1024 px. The page container stops growing at 1536 px (`max-w-(--breakpoint-2xl)`) and centres itself to the right of the menu, which only happens above 1824 px with the menu expanded |

## Gaps known at capture time

Observed while writing this document, each addressed in the task indicated:

| Gap | Rule | Task |
| --- | --- | --- |
| ~~The dashboard only reflows at 1280 px~~ — solved in TASK 15.2: the grid now splits at `lg` | — | 15.2 |
| ~~The positions table solves column overflow with indiscriminate horizontal scrolling~~ — solved in TASK 15.3: below `sm` only asset, value and actions, with the asset detail as the alternative | R2, R4 | 15.3 |
| ~~The scroll container in `components/ui/table.tsx` is not keyboard reachable~~ — solved in TASK 15.3 · TD-051 | R2 | 15.3 |
| ~~Between 640 px and 1024 px the authentication art column appears stacked under the form~~ — solved in TASK 15.4: the art is `max-lg:hidden` and appears only with the grid | — | 15.4 |
| ~~The public layout uses `h-screen`, not `dvh`~~ — solved in TASK 15.4 | R6 | 15.4 |
| ~~No dialog takes the full screen below `sm`, and only the transaction one caps its height~~ — solved in TASK 15.4: the cap and the scrolling live in both primitives, and the root viewport shrinks with the keyboard | R5, R6 | 15.4 |
| ~~A dialog taller than the screen scrolls its footer, and the CTA with it, out of view, and its close button is a 32 px target below `sm`~~ — solved: below `sm` a dialog is a bottom sheet whose header and footer stay pinned around a scrolling `DialogBody`, and the close button is 44 px there | R3, R5, R6 | — |
| ~~The finance column charts scroll the page sideways below `sm`: each column's tooltip, laid out while hidden and anchored to its column, runs past the screen~~ — solved: the tooltip is placed against the plot and never wider than it, and below 448 px of chart the scale moves above the plot and the month labels shorten to fit their columns | R1, R4 | — |
| ~~The finance overview's Planned and paid and Upcoming bills cards scroll the page sideways below `xl`, and with it the bottom bar, whose last tab is cut off: their grid's implicit column, sized `auto`, grows to a bill description held on one line by `truncate`~~ — solved: the grid sets `grid-cols-1`, as do the commitment cards' grid and `DialogBody`, whose tables also widened the whole body, and the description wraps onto two lines | R1, R2 | — |
| ~~Where the finance tabs scroll, from 640 px beside the expanded menu, their baseline stops at the row's visible edge~~ — solved: the list is at least as wide as the row and as wide as its tabs | — | — |
| ~~Below 640 px the finance overview stacks its seven KPI cards one per row, about 1,000 px before the first chart~~ — solved: two columns from 360 px; the 390 px page is 302 px shorter | R1 | — |

## Expanded routes — 2026-12-03

Responsive layout rules applied to the added routes and cards so document
`scrollWidth` matches the viewport width down to 390 px and 320 px:

- **Overview (`(overview)/page.tsx`, `portfolio-goals-card.tsx`).** Goal rows
  and headers use `min-w-0`, `flex-wrap` and stacked mobile layouts so long
  goal names, target amounts and pace summaries never push cards past 390 px;
  grid children set `min-w-0` and embedded tables stay inside scrollable table
  regions (`R1`, `R2`).
- **Consolidated view (`/portfolios/consolidated`).** Grid containers and cards
  (overview, concentration, per-portfolio breakdown, consolidated allocation,
  merged assets and income) set `min-w-0` and wrap tabular breakdowns inside
  `overflow-x-auto` / `Table` regions. The base currency selection persists in
  `?currency=` across reloads.
- **Net worth (`/net-worth`).** Asset and liability breakdown grids set
  `grid-cols-1` / `min-w-0` and stack card metrics cleanly below `sm` with no
  horizontal document overflow.
- **Finance views (`/finances/income`, `/finances/budgets`,
  `/finances/cards`).** The income status filter trigger enforces minimum width
  with a concise "All" / "Todos" label so it never truncates at 390 px or
  1440 px; the income entries table progressively collapses secondary columns
  (`category` below `lg`, `expectedDate` below `md`, `status` and `actions`
  below `sm`) so 390 px displays only description + metadata/badge and amount +
  actions with no horizontal scrolling, mirroring the bills table; statement
  month chips lead with any earlier statement still owed, then the current
  one and the upcoming ones in month order, past paid ones last, and keep
  credit limit utilization in the card header summary; cash-flow and receipt
  tables scroll within their own regions.

| ~~Below about 410 px the performance periods, and at 320 px the allocation views, wrap onto a second row, an oversized control with a gap under its first row's last option; the import filters scroll sideways~~ — solved: the controls span the row in one line on a phone, and the import filters are a select below `md` | R1, R3 | — |
| ~~The bills table is 377 px wide on a 390 px phone (324 px of card), so *Pay* sits half outside it: a card's name held on one line sets the first column's minimum at 198 px~~ — solved: the name no longer sets that minimum, and below `sm` *Pay* moves under the amount | R2 | — |
| ~~At 768 px the rail cuts "Notificações", "Visão geral" and "Minha conta" short: each label had 55 px~~ — solved: 72 px | R1 | — |
| ~~From `xl`, the finance overview's *Planned and paid* card stops short of *Upcoming bills* beside it, leaving a 62 px gap under it~~ — solved: `ChartCard`'s section fills its grid cell, and its chart's plot takes the height left over, so no empty band stays at the card's foot; *Upcoming months* beside *By category* grows the same way | — | — |
| ~~At 320 px the positions table runs 71 px past its card, the allocation legend 36 px and the net worth liabilities 27 px, and the consolidated class allocation cuts its value off: two amounts side by side, or a count column, need more than the card holds~~ — solved: below `sm` every amount sits in one column, with the quantity and share under the name, a class's value under its share and each kind's bill count under its name | R2 | — |
| ~~A ` · ` between the parts of a line can open the next line when the line wraps~~ — solved: `LIST_SEPARATOR` and the catalogs bind the dot to the part before it | — | — |
| ~~At 320 px the net worth *Refresh* wraps alone under the currency field, and on *Consolidated* the select runs 6 px under it~~ — solved: the field and the button share one row, the select takes what the label leaves, and the label wraps first | R1, R3 | — |
