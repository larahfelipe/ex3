import type { LocaleMessages, Messages } from '../catalog';

export default {
  instrumentTypes: {
    STOCK: 'Stocks',
    ETF: 'ETFs',
    FUND: 'Funds',
    REIT: 'REITs',
    CRYPTO: 'Crypto',
    BOND: 'Fixed income',
    TREASURY: 'Government bonds',
    CASH: 'Cash',
    OTHER: 'Other'
  },
  metrics: {
    asset: 'Asset',
    quantity: 'Quantity',
    marketValue: 'Market value',
    allocation: 'Allocation',
    profitLoss: 'Profit/Loss',
    totalValue: 'Total value',
    dayChange: 'Day change',
    invested: 'Invested',
    value: 'Value',
    share: 'Share',
    pricesAsOf: 'Prices as of <quoted>{time}</quoted>'
  },
  overview: {
    description: '{name}\u00a0· Base currency {currency}',
    addAsset: 'Add asset',
    portfolio: 'Portfolio',
    portfolioOption: '{name}\u00a0· {currency}',
    allPortfolios: 'All portfolios',
    consolidatedLink: 'Consolidated',
    gettingStarted: {
      title: 'Get started',
      description:
        'This portfolio has no transactions yet. Adding an asset and recording what you bought fills this page with its value, performance and allocation.',
      complete:
        "Transaction recorded. The overview now shows the portfolio's value, performance and allocation.",
      done: 'done',
      dismiss: 'Hide guide',
      dismissFailed: "Couldn't hide the guide. Try again.",
      loadFailed: "Couldn't check this portfolio's assets",
      portfolio: {
        title: 'Check the portfolio',
        description:
          '{name} shows its figures in {currency}, its base currency, converting assets quoted in other currencies. You can rename it or change its currency on the Portfolios page.',
        action: 'Manage portfolios'
      },
      addAsset: {
        title: 'Add an asset',
        description:
          "Search for its ticker, such as PETR4 or VOO, and pick the listing you hold. Results show each listing's market and currency when the source provides them.",
        action: 'Add asset'
      },
      recordTransaction: {
        title: 'Record what you bought',
        description:
          'Enter the purchase with its date, quantity and price. Positions, costs and results are calculated from the transactions you record.',
        action: 'Record a transaction for {symbol}',
        recorded: 'Transaction recorded',
        otherAssets: 'Other assets'
      },
      follow: {
        title: 'Follow the portfolio here',
        description:
          "This page then shows the value at market prices, the return over time and how the money is allocated. Each figure's info button explains how it is calculated."
      }
    },
    loading: 'Loading your portfolio',
    loadFailed: "Couldn't load your portfolio",
    noPortfolioTitle: 'No portfolios yet',
    noPortfolio:
      'Create a portfolio to add assets and follow their value, performance and allocation.',
    createPortfolio: 'Create a portfolio',
    value: {
      title: 'Portfolio value',
      loadFailed: "Couldn't load the portfolio value",
      loading: 'Loading the portfolio value',
      empty:
        'No position is open right now, so there is nothing to value. The results of sold positions stay in the performance.',
      pricesTip: 'About these prices',
      pricesExplanation:
        "Prices come from a market-data source and may be delayed; they aren't real time. The time shown is that of the oldest price or exchange rate in the total.",
      definitions: {
        totalValue:
          'What the units you hold are worth at their latest prices, converted to {currency} at the latest exchange rates. It is shown only when every position has a price and a rate.',
        dayChange:
          "How the value of the units you hold now moved since each asset's previous close, at the same exchange rates. Buying or selling today doesn't count as a change.",
        invested:
          'What the units you hold cost: their average cost, including fees and taxes, converted to {currency} at the latest exchange rates. A sale lowers it by the cost of the units sold.',
        profitLoss:
          "Total value minus invested: the unrealized result of what you still hold. Results of sales and recorded income aren't part of it. Both use the latest exchange rates, so it doesn't separate price moves from currency moves."
      },
      marketData: {
        incomplete:
          "Only {valued, number} of {held, plural, one {# position} other {# positions}} could be valued in {currency}, so the totals can't be calculated.",
        costUnconverted:
          "Every position could be valued in {currency}, but the invested value and the profit/loss can't be calculated without the exchange rates below.",
        missingQuotes: {
          unavailable:
            "The price source didn't answer for <symbols></symbols>. This is usually temporary: refresh in a few minutes.",
          'not-found':
            'The price source has no price for <symbols></symbols>. Check {count, plural, one {the symbol} other {the symbols}} on the asset page.'
        },
        missingRates: {
          unavailable:
            "The source didn't answer for the {currencies} to {currency} exchange {count, plural, one {rate} other {rates}}. This is usually temporary: refresh in a few minutes.",
          'not-found':
            'The source has no {currencies} to {currency} exchange {count, plural, one {rate} other {rates}}.'
        },
        fallback:
          "The price source didn't answer, so some prices are the last ones received.",
        stale: 'The latest prices are more than four days old.'
      }
    },
    positions: {
      title: 'Positions',
      loadFailed: "Couldn't load the positions",
      loading: 'Loading the positions',
      empty:
        'No assets in this portfolio yet. Each one you add appears here with its value, its share of the portfolio and its result.',
      manage: 'Manage assets',
      table: 'Positions summary',
      caption: 'Positions valued in {currency}',
      pages: 'Position pages'
    },
    recentTransactions: {
      title: 'Recent transactions',
      viewAll: 'View assets',
      loadFailed: "Couldn't load the recent transactions",
      loading: 'Loading the recent transactions',
      empty:
        'No transactions recorded yet. Record the first one with "Add transaction" on the asset\'s page; purchases, sales and income appear here, the latest first.'
    },
    income: {
      title: 'Recorded income',
      loadFailed: "Couldn't load the recorded income",
      loading: 'Loading the recorded income',
      empty:
        'No income recorded yet. Record dividends, JCP and interest as transactions of the asset that paid them to follow them here.',
      trailingTotal: 'Last 12 months',
      trailingExplanation:
        "Income dated from {since} on: the same window as each asset's 12-month income.",
      total: 'All time',
      type: 'Type',
      table: 'Recorded income in {currency} by type',
      caption: 'Income in {currency} by type, net of fees and taxes',
      inCurrency: 'In {name} ({currency})',
      note: '{currencyCount, plural, one {Net of fees and taxes, as recorded in the transactions: what was paid, not a forecast.} other {Net of fees and taxes, as recorded in the transactions: what was paid, not a forecast. Each currency is shown apart, without conversion.}}'
    }
  },
  positions: {
    title: 'Positions',
    loading: 'Loading the positions',
    loadFailed: "Couldn't load the positions",
    emptyTitle: 'No assets in this portfolio',
    empty:
      'Add one to record its transactions and follow its value, cost and result here.',
    addAsset: 'Add asset',
    noResults: 'No position matches the search and filters',
    allClosedTitle: 'Every position is closed',
    allClosed:
      '{count, plural, one {The closed position is hidden. It stays in the history and the calculations.} other {The # closed positions are hidden. They stay in the history and the calculations.}}',
    closedHidden:
      '{count, plural, one {# closed position hidden. It stays in the history and the calculations.} other {# closed positions hidden. They stay in the history and the calculations.}}',
    showClosed: 'Show closed positions',
    hideClosed: 'Hide closed positions',
    emptyPage: 'There are no positions on page {page, number}',
    goToPage: 'Go to page {page, number}',
    filter: 'Filter positions',
    search: 'Search positions',
    searchPlaceholder: 'Search by ticker or name',
    type: 'Class',
    allTypes: 'All classes',
    clear: 'Clear',
    sort: 'Sort positions',
    sortBy: 'Sort by',
    ascending: 'Ascending order',
    descending: 'Descending order',
    sortFields: {
      symbol: 'Ticker',
      quantity: 'Quantity',
      averageCost: 'Average cost',
      marketPrice: 'Price',
      marketValue: 'Value',
      allocation: 'Allocation',
      profitLoss: 'Profit/Loss',
      profitLossPercent: 'Profit/Loss %'
    },
    columns: {
      symbol: 'Asset',
      quantity: 'Qty.',
      averageCost: 'Average cost',
      marketPrice: 'Price',
      marketValue: 'Value',
      allocation: 'Allocation',
      profitLoss: 'Profit/Loss'
    },
    actions: 'Options',
    table: 'Positions table',
    caption:
      'Positions valued in {currency}, sorted by {field} in {order, select, asc {ascending} other {descending}} order',
    averageCostOf: 'Average cost <price></price>',
    held: '<quantity></quantity> held',
    actionsFor: 'Options for {symbol}',
    viewDetails: 'View details',
    newTransaction: 'New transaction',
    delete: 'Delete',
    rowsPerPage: 'Rows per page',
    pages: 'Position pages',
    count:
      '{count, plural, =0 {no positions} one {# position} other {# positions}}'
  },
  assets: {
    add: {
      title: 'Add asset',
      description:
        'Search by ticker to add any listed instrument, or by name among the ones you already track.',
      fixedIncomeDescription:
        'Register Brazilian fixed income securities (CDB, LCI, LCA, Treasury) marked to curve using official Central Bank series.',
      search: 'Ticker or name',
      searchPlaceholder: 'PETR4, AAPL, BTC…',
      searchPattern:
        "The search accepts only letters, digits, spaces and . & ' - ^ /",
      searching: 'Searching…',
      found:
        '{count, plural, =0 {No instruments found} one {# instrument found} other {# instruments found}}',
      noListing:
        'Nothing is listed as “{search}”. Check the ticker, such as PETR4, AAPL or BTC.',
      noTracked:
        'No instrument you track matches “{search}”. To add a new one, search by ticker, such as PETR4.',
      marketUnavailable:
        "The market couldn't be searched right now, so instruments you don't track yet are missing. <retry>Try again</retry>",
      results: 'Instruments found',
      privateBadge: 'Private',
      newBadge: 'New',
      newListingNote:
        'New instruments are added with the name, class and sector the market reports, and only you see them.',
      choiceRequired: 'Choose one of the instruments found',
      alreadyHeld: '{symbol} is already in this portfolio',
      searchFailed: "Couldn't search the instruments",
      failed: "Couldn't add the asset",
      submit: 'Add',
      submitNamed: 'Add {symbol}',
      modes: {
        legend: 'Asset registration mode',
        market: 'Listed market',
        fixedIncome: 'Brazilian fixed income'
      },
      fixedIncome: {
        sections: {
          identification: 'Identification',
          remuneration: 'Yield and taxation',
          optionalDetails: 'Maturity, application and liquidity'
        },
        symbol: 'Internal code',
        symbolHint: 'Up to 16 letters or digits (e.g. CDB01, TSEL2029)',
        symbolPlaceholder: 'CDB01',
        type: 'Class',
        name: 'Security name',
        namePlaceholder: 'CDB Bank X 110% CDI 2028',
        indexer: 'Indexer',
        rate: 'Rate / percentage',
        indexers: {
          CDI_PERCENT: '% of CDI',
          CDI_PLUS: 'CDI + annual spread',
          IPCA_PLUS: 'IPCA + annual rate',
          SELIC_PLUS: 'Selic + annual spread',
          PREFIXED: 'Fixed annual rate'
        },
        rateHints: {
          CDI_PERCENT: 'e.g. 100 for 100% of CDI',
          CDI_PLUS: 'Annual spread in % (e.g. 1.5)',
          IPCA_PLUS: 'Real annual yield in % (e.g. 6.2)',
          SELIC_PLUS: 'Annual spread in % (e.g. 0.15)',
          PREFIXED: 'Fixed annual rate in % (e.g. 12.5)'
        },
        issueDate: 'Issue date',
        applicationDate: 'Application date',
        applicationDateHint:
          'When buy transactions are recorded, purchase dates drive tax lots; this date serves as an initial fallback.',
        maturityDate: 'Maturity date',
        liquidity: 'Liquidity',
        liquidityPlaceholder: 'Daily, T+1, At maturity…',
        taxExempt: 'Tax exempt',
        taxExemptHint: 'Enable for LCI, LCA, CRI, CRA or incentivized bonds.',
        unitHint:
          'Currency fixed to BRL. Valued daily on the curve starting from R$ 1.00 at issue using official Central Bank of Brazil series.',
        invalidSymbol: 'Enter a code with 1 to 16 letters or digits',
        nameRequired: 'Enter a name for the security',
        nameTooLong: 'Use at most {max, number} characters',
        liquidityTooLong: 'Use at most {max, number} characters',
        invalidRate: 'Enter a rate greater than zero',
        issueDateRequired: 'Enter the issue date',
        maturityBeforeIssue: 'Maturity date must be after the issue date',
        applicationBeforeIssue:
          'Application date cannot be before the issue date',
        applicationAfterMaturity:
          'Application date must be before the maturity date'
      }
    },
    deletion: {
      title: 'Delete {symbol}?',
      description:
        "Every {symbol} transaction in {portfolio} is deleted along with it, and this can't be undone.",
      confirm: 'Delete asset',
      failed: "Couldn't delete the asset"
    },
    notifications: {
      added: 'Asset added',
      addedTo: '{symbol} is now in {portfolio}',
      addTransaction: 'Add transaction',
      deleted: 'Asset deleted',
      migrated: 'Ticker migrated',
      migratedDetail: '{from} updated to {to}',
      updated: 'Fixed income parameters updated'
    }
  },
  asset: {
    addTransaction: 'Add transaction',
    back: 'Back to assets',
    loading: 'Loading this asset',
    loadFailed: "Couldn't load this asset",
    notHeld: "{symbol} isn't in your portfolio",
    viewAssets: 'View your assets',
    previousTickers: 'Previously: {symbols}',
    fixedIncome: {
      title: 'Fixed income (mark-to-curve)',
      editTrigger: 'Edit parameters',
      editTitle: 'Edit parameters for {symbol}',
      editDescription:
        'Update the contract terms used for mark-to-curve valuation and estimated income tax.',
      editFailed: "Couldn't update the parameters",
      remuneration: 'Remuneration',
      rateCdiPercent: '{rate}% of CDI',
      rateAnnual: '{indexer}\u00a0· {rate}% p.a.',
      rateFormats: {
        CDI_PERCENT: '{rate}% of CDI',
        CDI_PLUS: 'CDI + {rate}% p.a.',
        IPCA_PLUS: 'IPCA + {rate}% p.a.',
        SELIC_PLUS: 'Selic + {rate}% p.a.',
        PREFIXED: 'Fixed {rate}% p.a.'
      },
      curveDateAsOf: 'Mark-to-curve as of <quoted>{date}</quoted>',
      curveStatus: {
        partialWithDate:
          'Partial curve valuation: index available through {date}.',
        partialUnavailable:
          'Partial curve valuation: economic index unavailable for the period.',
        estimatedWithMonth:
          'IPCA estimated from the latest published index ({month}).',
        estimated: 'IPCA estimated from the latest published index.',
        partialBadge: 'Partial',
        estimatedBadge: 'Estimated'
      },
      issueDate: 'Issue date',
      applicationDate: 'Application date',
      maturityDate: 'Maturity',
      liquidity: 'Liquidity',
      taxation: 'Taxation',
      taxExempt: 'Income-tax exempt',
      taxRegressive: 'Regressive income tax (22.5% to 15%)',
      taxRegressiveRate: 'Regressive income tax\u00a0· {rate}',
      holdingDays: 'Holding period',
      daysCount: '{count, plural, one {# day} other {# days}}',
      estimatedTax: 'Estimated tax on gain',
      netValue: 'Estimated net value'
    },
    migrate: {
      trigger: 'Migrate ticker',
      title: 'Migrate ticker for {symbol}',
      description:
        'Updates the ticker while keeping all transaction history and average cost. Future imports referencing {symbol} will continue to match automatically.',
      newSymbol: 'New ticker',
      placeholder: 'NEW3',
      confirm: 'Confirm migration',
      required: 'Enter the new ticker',
      sameAsCurrent: 'The new ticker must differ from {symbol}',
      invalid: 'Enter a valid new ticker different from the current one',
      failed: "Couldn't migrate the ticker"
    },
    market: {
      title: 'Market',
      price: 'Price',
      dayChange: 'Day change',
      previousClose: 'Previous close',
      priceAsOf: 'Price as of <quoted>{time}</quoted>',
      type: 'Class',
      market: 'Market',
      currency: 'Currency',
      sector: 'Sector',
      historyLoadFailed: "Couldn't load the price history",
      historyLoading: 'Loading the price history',
      priceChange: 'Price change',
      yearRange: '52-week range',
      yearRangePosition: 'Latest close at {percent} of the 52-week range',
      yearLow: 'Low',
      yearHigh: 'High',
      chartLabel: 'Daily closes',
      closeOn: '{price} on {day}',
      closesBetween:
        'Daily closes from {firstPrice} on {firstDay} to {lastPrice} on {lastDay}',
      changesSince:
        'Changes against the last close, <price></price>, on <closed>{day}</closed>'
    },
    position: {
      title: 'Position',
      marketValue: 'Market value',
      unrealizedProfitLoss: 'Unrealized profit/loss',
      quantity: 'Quantity',
      averageCost: 'Average cost',
      marketPrice: 'Market price',
      allocation: 'Allocation'
    },
    returns: {
      title: 'Returns',
      loadFailed: "Couldn't load the returns",
      loading: 'Loading the returns',
      empty: 'Returns start with the first transaction',
      realizedProfitLoss: 'Realized profit/loss',
      incomeReceived:
        '{kind, select, interest {Interest received} other {Income received}}',
      trailingIncome:
        '{kind, select, interest {Interest (12M)} other {Income (12M)}}',
      yieldOnCost: 'Yield on cost (12M)',
      yieldOnCostExplanation:
        'Income received over the last 12 months divided by the cost of the position.',
      since: 'First transaction'
    },
    fundamentals: {
      title: 'Fundamentals',
      loadFailed: "Couldn't load the fundamentals",
      loading: 'Loading the fundamentals',
      notApplicable: "Company fundamentals don't apply to this asset's class",
      notFound: 'The market data source has no fundamentals for this asset',
      unavailable:
        "The market data source couldn't be reached for the fundamentals",
      notReported: 'Not reported',
      source:
        "As reported by {source}; other sources may calculate them differently. Only the indicators that apply to this asset's class appear.",
      metrics: {
        priceToEarnings: {
          label: 'P/E',
          explanation:
            'Price divided by the trailing 12-month earnings per share: what the market pays for each unit of yearly profit. A lower multiple can mean a cheaper stock or lower expected growth, so compare within the same sector. Sources leave it out while earnings are negative.'
        },
        dividendYield: {
          label: 'Dividend yield (12M)',
          explanation:
            'Dividends or distributions paid over the last 12 months divided by the current price. Past payments do not guarantee future ones.'
        },
        returnOnEquity: {
          label: 'ROE',
          explanation:
            "Trailing 12-month net income divided by shareholders' equity: the profit earned on the shareholders' capital. Higher is better, unless heavy debt props it up."
        },
        profitMargin: {
          label: 'Profit margin',
          explanation:
            'Net income as a share of trailing 12-month revenue: how much of each sale is left as profit. Margins vary widely across sectors.'
        },
        debtToEquity: {
          label: 'Debt/Equity',
          explanation:
            "Total debt divided by shareholders' equity in the last reported quarter. Above 1× the company owes more than the shareholders put in; the prudent level depends on the sector."
        },
        revenueGrowth: {
          label: 'Revenue growth',
          explanation:
            'Revenue in the last reported quarter compared with the same quarter a year earlier.'
        },
        earningsGrowth: {
          label: 'Earnings growth',
          explanation:
            'Earnings in the last reported quarter compared with the same quarter a year earlier. It swings widely when the earlier quarter earned little.'
        },
        freeCashFlow: {
          label: 'Free cash flow (12M)',
          explanation:
            "Cash the business generated over the last 12 months after investments and interest, in the financial statements' currency. Positive means it funds itself."
        }
      }
    },
    transactions: {
      title: 'Transactions',
      loadFailed: "Couldn't load the transactions",
      loading: 'Loading the transactions',
      empty:
        'No transactions for this asset yet. Record a purchase with "Add transaction" to open the position; sales and income are recorded the same way.',
      emptyPage: 'There are no transactions on page {page, number}',
      goToPage: 'Go to page {page, number}',
      pages: 'Transaction pages'
    },
    history: {
      title: 'Change history',
      description:
        "Each transaction added, edited, deleted or imported for this asset, newest first. Transactions recorded before this history began don't appear.",
      loadFailed: "Couldn't load the change history",
      loading: 'Loading the change history',
      empty:
        "No changes recorded for this asset yet. Adding, editing, deleting or importing a transaction records the change here; transactions recorded before this history began don't appear.",
      emptyPage: 'There are no changes on page {page, number}',
      goToPage: 'Go to page {page, number}',
      pages: 'Change history pages',
      events: {
        CREATED: 'Transaction added',
        UPDATED: 'Transaction edited',
        DELETED: 'Transaction deleted',
        IMPORTED: 'File imported',
        IMPORT_UNDONE: 'Import undone'
      },
      snapshot: '<type></type> on <day></day>',
      imported:
        '{count, plural, one {# transaction} other {# transactions}} imported from <file></file>',
      importUndone:
        '{count, plural, one {# transaction} other {# transactions}} from <file></file> removed',
      none: 'none'
    }
  },
  allocation: {
    title: 'Allocation',
    loadFailed: "Couldn't load the allocation",
    loading: 'Loading the allocation',
    empty:
      'No position is open, so there is nothing to allocate. The split by asset, class, sector and currency appears once the portfolio holds an asset.',
    groupBy: 'Group allocation by',
    views: {
      type: 'Class',
      asset: 'Asset',
      sector: 'Sector',
      currency: 'Currency'
    },
    captions: {
      type: 'Allocation by class',
      asset: 'Allocation by asset',
      sector: 'Allocation by sector',
      currency: 'Allocation by currency'
    },
    noSector: 'No sector',
    noCurrency: 'Unknown currency',
    concentration: {
      largest: 'The largest position, {symbol}, is {share} of the portfolio.',
      largestAndTop:
        'The largest position, {symbol}, is {share} of the portfolio; the {count, number} largest together are {topShare}.'
    },
    unpriced:
      'Shares appear once every position has a price; the portfolio value says which ones are missing.',
    unknownSector:
      'Sectors are reported for companies only, so ETFs, funds, crypto and similar assets have none.',
    targets: {
      shareNow: 'Now <share></share>',
      targetOf: 'Target <share></share>',
      toleranceBand: '(±{points})',
      gap: 'Gap',
      points: '{points} pp',
      gapNote:
        "Gap is the target minus the current share, in percentage points, with the amount that would close it at today's value: positive below target, negative above it. A class you hold outside the plan has a target of 0%.",
      gapNoteByAsset:
        "Each asset's target is a slice of its class. Gap is that target minus the asset's current share of the class, in percentage points, with the amount that would close it at today's value: positive below target, negative above it. An asset you hold in a planned class but outside the plan has a target of 0%.",
      shareOfPortfolio: '<share></share> of the portfolio',
      shareNowOfClass: 'Now <share></share> of {type}',
      targetOfClass: 'Target <share></share> of {type}',
      portfolioTarget: '≈ <share></share> of the portfolio',
      noTarget: 'No target',
      classShare: '{share} of the portfolio',
      classShareWithTarget: '{share} of the portfolio\u00a0· target {target}',
      classUnplanned: 'No asset targets',
      classIncomplete: 'Targets add up to {total}',
      incompleteNote:
        "The asset targets of {classes} don't add up to 100%, so splitting a contribution by asset is unavailable. This happens when an asset changes class: adjust the asset targets.",
      assetSplitNeedsClassTargets:
        'To split a contribution by asset, set class targets too: the amount goes across the classes first, then across the assets of each.',
      set: 'Set targets',
      edit: 'Edit targets',
      setAsset: 'Set asset targets',
      editAsset: 'Edit asset targets',
      outsideBand: 'Outside band',
      split: 'Split a contribution',
      notifications: {
        saved: 'Target allocation saved',
        cleared: 'Target allocation removed'
      },
      form: {
        title: 'Target allocation',
        description:
          'The share of the portfolio each asset class should hold, in percent. The targets must add up to 100%; clear every class to remove them.',
        fieldLabel: '{type}<hidden> target, in percent</hidden>',
        percentSign: '%',
        classColumn: 'Class',
        targetColumn: 'Target (%)',
        toleranceColumn: 'Band (±, opt.)',
        clearAll: 'Clear all',
        toleranceAria: 'Tolerance for {type} in percentage points',
        tolerancePlaceholder: '±',
        current: 'Now {share}',
        notHeld: 'Not held',
        status: {
          whole: 'Adds up to {whole}',
          short: '{total} so far, {remaining} left to allocate',
          over: '{total} so far, {over} more than {whole}',
          cleared: 'No targets: saving removes them'
        },
        failed: "Couldn't save the targets",
        save: 'Save targets'
      },
      assetForm: {
        title: 'Asset targets',
        description:
          'The target share of each asset within its class, in percent, with an optional tolerance band (± pp). In each class with targets they must add up to 100%; leave a class empty to leave it unplanned.',
        assetColumn: 'Asset',
        targetColumn: 'Target (%)',
        toleranceColumn: 'Band (±, opt.)',
        currentOfClass: 'Now {share} of {type}',
        notHeld: 'Not held',
        targetAria: 'Target for {symbol} in percent of {type}',
        splitEvenly: 'Split evenly',
        splitEvenlyAria: 'Split 100% evenly across the assets of {type}',
        clearClass: 'Clear',
        clearClassAria: 'Clear the targets of {type}',
        classStatus: {
          unplanned: 'No targets in this class'
        },
        status: {
          empty: 'Fill in the targets of at least one class',
          whole:
            '{count, plural, one {The class with targets adds up to {whole}} other {The # classes with targets add up to {whole} each}}',
          pending: 'Not yet adding up to {whole}: {classes}'
        },
        toleranceAria: 'Tolerance for {symbol} in percentage points',
        tolerancePlaceholder: '±',
        invalidPercent: 'Enter valid percentages between 0 and 100',
        invalidTolerance: 'Enter valid tolerances between 0 and 100',
        failed: "Couldn't save the asset targets",
        save: 'Save asset targets'
      }
    },
    contribution: {
      title: 'Split a contribution',
      description:
        'Enter an amount to add to the portfolio. It goes to the items below target, in proportion to what each lacks once the amount is in.',
      amount: 'Amount',
      submit: 'Split',
      loading: 'Splitting the amount',
      failed: "Couldn't split the amount",
      caption: 'Split of {amount} by class',
      captionByAsset: 'Split of {amount} by asset',
      class: 'Class',
      asset: 'Asset',
      scopeLabel: 'Contribution split scope',
      scopes: {
        type: 'By class',
        asset: 'By asset'
      },
      share: 'Amount',
      after: 'Share after',
      targetOf: 'Target {share}',
      targetOfClass: 'Target {share} of {type}',
      classWithoutAssetTargets:
        'No asset targets in this class: the amount stays with the class.',
      totalAfter: 'Portfolio value after the contribution: {value}',
      unpriced:
        'The split appears once every position has a price; the portfolio value says which ones are missing.',
      basis:
        'Worked out from the latest prices and rounded to the cent. It names an amount per class, not which assets to buy.',
      basisByAsset:
        "The amount goes across the classes first, by the class targets, then across each class's assets, by the asset targets; each asset's share after is within its class. Worked out from the latest prices and rounded to the cent, without accounting for board lots or tradable fractions."
    }
  },
  refresh: {
    done: 'Portfolio reloaded',
    doneDescription:
      'Prices are the latest the market-data source has published, so they may not have changed.',
    degraded:
      'Portfolio reloaded, but its market data is still incomplete or out of date',
    degradedDescription:
      'The portfolio value shows what is missing and what you can do.',
    failed:
      "Part of the portfolio couldn't be reloaded. The affected sections show what is out of date."
  },
  performance: {
    title: 'Performance',
    loadFailed: "Couldn't load the performance",
    loading: 'Loading the performance',
    emptyPeriod:
      'Nothing to show for this period: no position was held in it, or its prices are missing. Choose another period above.',
    empty:
      'No performance to show yet. The line starts on the first day a held asset has a market price and a rate, so it stays empty before then, or while the price source has none for it.',
    period: 'Period',
    ranges: {
      '1W': '1W',
      '1M': '1M',
      '3M': '3M',
      '6M': '6M',
      '1Y': '1Y',
      YTD: 'YTD',
      MAX: 'Max'
    },
    periods: {
      '1W': 'over the last week',
      '1M': 'over the last month',
      '3M': 'over the last three months',
      '6M': 'over the last six months',
      '1Y': 'over the last year',
      YTD: 'this year',
      MAX: 'since the first transaction'
    },
    metric: 'View',
    metrics: {
      value: 'Value',
      return: 'Return'
    },
    compareWith: 'Compare with',
    realReturn: 'Real return (IPCA)',
    realReturnNote:
      'Return deflated by the official Brazilian IPCA index (Central Bank) over the displayed period.',
    realReturnNoteThrough:
      'Return deflated by the official Brazilian IPCA index (Central Bank), published through {month}.',
    realReturnEstimatedThrough:
      'Return deflated by IPCA. IPCA estimated (last published: {month}).',
    realReturnEstimated:
      'Return deflated by IPCA. IPCA estimated from the latest published index.',
    realReturnUnavailable:
      "Couldn't load the IPCA series for this period; showing nominal return.",
    benchmarkSearch: 'Search ticker or index…',
    benchmarkSearchLabel: 'Search catalog benchmark',
    benchmarkEconomicGroup: 'Economic series',
    benchmarkMarketGroup: 'Popular indices and ETFs',
    benchmarkCatalogGroup: 'Catalog assets',
    benchmarkSearching: 'Searching catalog…',
    benchmarkNoMatches: 'No asset found for “{query}”',
    benchmarkClear: 'Remove comparison',
    benchmarkUseCustom: 'Compare with {symbol}',
    benchmarks: {
      none: 'No comparison',
      CDI: 'CDI (BCB)',
      IPCA: 'IPCA (BCB)',
      SELIC: 'Selic (BCB)',
      BOVA11: 'Ibovespa (BOVA11)',
      VOO: 'S&P 500 (VOO)',
      '^BVSP': 'Bovespa Index (^BVSP)',
      '^GSPC': 'S&P 500 Index (^GSPC)',
      IVVB11: 'S&P 500 in BRL (IVVB11)'
    },
    portfolioSeries: 'Portfolio',
    valueChart: 'Value on each trading day',
    returnChart: 'Return on each trading day',
    pointValue: '{day}: {value}, with {invested} invested',
    pointReturn: '{day}: {return}',
    pointReturnAgainst: '{day}: {return}; {benchmark}: {benchmarkReturn}',
    investedOn: '{amount} invested',
    noBenchmarkReturn: 'no price',
    valueChangeTip: 'About this change',
    valueChangeExplanation:
      'The change in value includes the money that went into and out of the portfolio. To see only what the investments earned, use the return view.',
    netContributionNote: 'Includes {amount} in net contributions',
    investmentGainNote: 'Investment result: {amount}',
    investmentGainTip: 'About this result',
    investmentGainExplanation:
      'The investment result is the change in value minus the net contributions. Income paid out of the portfolio, such as dividends, counts as part of it, and fees count against it.',
    benchmarkCaveat:
      "{benchmark}'s return counts only the change in its price, converted to {currency}, from the period's first day; dividends aren't included.",
    benchmarkWithoutCloses:
      "{benchmark} can't be compared in this period: the market-data source has no prices or exchange rates for it, or didn't respond. Refreshing later may help.",
    benchmarkNotFound: "{benchmark} isn't available to compare with right now.",
    portfolioBenchmarkNotFound:
      "This portfolio's default comparison, {benchmark}, isn't available right now.",
    useAsDefault: 'Use as default',
    useAsDefaultFor: 'Use as default for {portfolio}',
    portfolioDefault: 'Portfolio default',
    portfolioBenchmarkSaved:
      '{portfolio} now compares with {benchmark} by default',
    portfolioBenchmarkCleared: '{portfolio} now opens with no comparison',
    gapsExplanation:
      'A day on which a held asset has no closing price or exchange rate, such as a holiday in one of its markets, is left out rather than valued in part.',
    returnTip: 'About this return',
    returnExplanation:
      "Time-weighted return: contributions and withdrawals don't count as gains or losses, so it can differ from the profit/loss.",
    portfolioCaption:
      "The portfolio's value and return on each trading day {period}",
    assetCaption: "{symbol}'s value and return on each trading day {period}",
    statistics: {
      title: 'Risk and return',
      moneyWeighted: 'Money-weighted return',
      moneyWeightedInfo:
        "The single daily rate that, applied to the money invested, with each contribution and withdrawal counted from its own day, leads to the final value (internal rate of return). Counted from {since}, the first day with money invested. It isn't shown when the contributions and withdrawals allow more than one such rate.",
      perYear: '{rate} a year',
      annualizedTwr: 'Annualized return',
      annualizedTwrInfo:
        'Time-weighted return over the {days, number} days since {since}, expressed as a rate per 365-day year. Shown only for spans of at least a year.',
      maxDrawdown: 'Largest drop',
      maxDrawdownInfo:
        "The largest fall of the time-weighted return from an earlier high within the period. Contributions and withdrawals don't count as drops.",
      drawdownRecovered: '{peak} to {trough}, recovered on {day}',
      drawdownNotRecovered: '{peak} to {trough}, not recovered yet',
      currentDrawdown: 'Below the high',
      currentDrawdownInfo:
        "How far the period's last day is below the highest time-weighted return reached in the period.",
      volatility: 'Annualized volatility',
      volatilityInfo:
        'Sample standard deviation of the {observations, number} changes between trading days in the period, multiplied by the square root of the number of changes per year observed in it. Shown only with at least 20 changes.',
      moneyWeightedNominalOnly:
        'The money-weighted return is shown only without the IPCA adjustment.'
    },
    showTable: 'Performance as a table',
    table: 'Performance table',
    columns: {
      day: 'Day',
      value: 'Value',
      invested: 'Invested',
      netContribution: 'Net contribution',
      return: 'Return',
      benchmark: '{symbol} return'
    }
  },
  consolidated: {
    description:
      'All of your portfolios combined into a single currency, unifying repeated assets and recorded income',
    backToPortfolios: 'Back to portfolios',
    currencyLabel: 'Consolidation currency',
    summaryTitle: 'Consolidated summary',
    loadFailed: "Couldn't load the consolidated view",
    loading: 'Loading consolidated view',
    incompleteQuotes:
      'Valued {valued, number} of {held, plural, one {# position} other {# positions}} in {currency}; some prices or exchange rates are unavailable.',
    concentrationTitle: 'Consolidated concentration',
    concentrationEmpty:
      'No priced positions available to calculate concentration metrics.',
    largestPosition: 'Largest position',
    topFiveShare: 'Top 5 positions share',
    hhi: 'HHI index',
    hhiInfo:
      'Herfindahl-Hirschman Index on a 0 to 1 scale (sum of squared weights). Below 0.15 indicates diversification; 0.15 to 0.25 moderate concentration; above 0.25 high concentration.',
    hhiLevels: {
      low: 'Diversified',
      moderate: 'Moderate',
      high: 'High'
    },
    byPortfolioTitle: 'Share by portfolio',
    portfolioCol: 'Portfolio',
    portfolioMeta:
      '{currency}\u00a0· {count, plural, =0 {no positions} one {# position} other {# positions}}',
    byTypeTitle: 'Consolidated allocation by class',
    mergedAssetsTitle: 'Unified assets',
    incomeTitle: 'Consolidated recorded income',
    incomeNote:
      'Net of fees and taxes as recorded in transactions, shown separately per currency without conversion.',
    incomeEmpty:
      'No income recorded across your portfolios yet. Record dividends, JCP or interest to track them here.',
    refresh: 'Refresh'
  },
  goals: {
    title: 'Portfolio goals',
    loadFailed: "Couldn't load the goals",
    loading: 'Loading goals',
    add: 'New goal',
    empty:
      'Set net value or monthly income goals to track your progress and simulate required contributions.',
    targetDateLabel: 'by {date}',
    assumptionLabel: 'Assumption: {rate} p.a.',
    progressLabel: 'Progress for {name}',
    simulate: 'Simulate contributions',
    simulateNamed: 'Simulate contributions for {name}',
    editNamed: 'Edit {name}',
    deleteNamed: 'Remove {name}',
    achievedBadge: 'Goal reached',
    paceHint: 'Estimated pace: <amount></amount>/mo to reach by target date',
    remainingHint: '<amount></amount> remaining to reach this goal',
    unpricedHint:
      'Current progress will appear once every portfolio position has a price.',
    kinds: {
      NET_VALUE: 'Net value',
      MONTHLY_INCOME: 'Monthly income (12M)'
    },
    notifications: {
      created: 'Goal created',
      updated: 'Goal updated',
      deleted: 'Goal removed'
    },
    deletion: {
      title: 'Remove goal “{name}”?',
      description: "This removes goal tracking and can't be undone.",
      confirm: 'Remove goal',
      failed: "Couldn't remove the goal"
    },
    form: {
      newTitle: 'New portfolio goal',
      editTitle: 'Edit goal',
      description:
        'Track progress toward total portfolio value or 12-month average monthly income.',
      name: 'Goal name',
      namePlaceholder: 'Emergency fund, Financial independence…',
      kind: 'Goal type',
      currency: 'Currency',
      targetAmount: 'Target amount',
      targetDate: 'Target date',
      expectedAnnualReturn: 'Expected annual return (%)',
      expectedAnnualReturnHint:
        'Leave blank to assume 0% p.a. (no compound growth).',
      expectedAnnualReturnInvalid:
        'Enter a return between 0% and 1,000% per year',
      nameRequired: 'Enter a goal name',
      nameTooLong: 'Name must have at most {max, number} characters',
      amountRequired: 'Enter a positive target amount',
      failed: "Couldn't save the goal"
    },
    simulator: {
      title: 'Contribution simulator\u00a0· {name}',
      description:
        'Estimate how long it could take to reach this goal with steady monthly contributions.',
      monthlyContribution: 'Monthly contribution',
      annualReturn: 'Expected annual return (%)',
      annualReturnHint: 'Default: 0% p.a. (no compound growth).',
      submit: 'Simulate',
      monthlyRequired: 'Enter a monthly contribution greater than zero',
      annualReturnInvalid: 'Enter a return between 0% and 1,000% per year',
      failed: "Couldn't run the simulation",
      prompt:
        'Enter a monthly contribution and expected annual return to run the projection.',
      goalSummary: 'Current <current></current> of <target></target>',
      assumption: 'Assumption used: {rate} p.a.',
      projectedAmount: 'Projected value',
      totalContributed: 'Total contributed',
      totalGrowth: 'Compound growth',
      unreachable:
        "This goal couldn't be reached within the maximum horizon under the entered parameters.",
      achieved: 'You have already reached or exceeded this goal.',
      horizonYearsOnly:
        'Estimated timeline: {years, plural, =0 {under 1 year} one {# year} other {# years}}',
      horizon:
        'Estimated timeline: {years, plural, =0 {} one {# year and } other {# years and }}{months, plural, one {# month} other {# months}}'
    }
  }
} as const satisfies LocaleMessages<Messages['investments']>;
