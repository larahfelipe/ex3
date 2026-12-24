import type { LocaleMessages, Messages } from '../catalog';

export default {
  description:
    'The main portfolio opens by default; the active one is the one the overview and the assets show now',
  newPortfolio: 'New portfolio',
  arrange: 'Arrange',
  consolidatedView: 'Consolidated view',
  listTitle: 'Your portfolios',
  loadFailed: "Couldn't load your portfolios",
  loading: 'Loading your portfolios',
  emptyTitle: 'No portfolios yet',
  empty:
    'Create one to add assets, record transactions and follow its value in its own currency.',
  createFirst: 'Create a portfolio',
  emptyPage: 'No portfolios on page {page, number}',
  goToPage: 'Go to page {page, number}',
  active: 'Active',
  main: 'Main',
  makeMain: 'Make main',
  actions: 'Actions',
  actionsFor: 'Actions for {name}',
  baseCurrency: 'Base currency {currency}',
  use: 'Use',
  useNamed: 'Use {name}',
  activeHint: 'In use on the overview and the assets',
  settingsSummary: 'Settings of {name}',
  portfolioSettings: 'Portfolio settings',
  portfolioSettingsFor: 'Open the settings of {name}',
  closedHidden: 'Closed hidden',
  outsideConsolidation: 'Outside consolidation',
  soleNote:
    "An account keeps at least one portfolio, so the only one can't be deleted.",
  pages: 'Portfolio pages',
  activated: '{name} is now the active portfolio',
  storageBlocked:
    'Your browser blocked saving the active portfolio. Allow site data for this app and try again.',
  deletion: {
    title: 'Delete {name}?',
    description:
      'Every asset and transaction in {name} is deleted along with it.',
    permanent: "This is permanent and can't be undone.",
    mainSuccessor: '{name} becomes your main portfolio.',
    mainSuccessorShown:
      '{name} becomes your main portfolio, and the app shows it next.',
    activeFallback: 'Afterwards, the app shows your main portfolio, {name}.',
    activeFallbackUnlisted: 'Afterwards, the app shows your main portfolio.',
    confirm: 'Delete portfolio',
    failed: "Couldn't delete the portfolio"
  },
  form: {
    editTitle: '{name} settings',
    newTitle: 'New portfolio',
    description:
      'Set how the portfolio presents itself, which currency values it and how it shows in lists and totals.',
    sections: {
      identity: 'Identity',
      valuation: 'Valuation',
      preferences: 'Preferences'
    },
    name: 'Name',
    descriptionLabel: 'Description',
    descriptionPlaceholder: "E.g. retirement, emergency fund, kids' education",
    descriptionHint:
      "Shows on the portfolio's card and in the portfolio switcher. Up to {max, number} characters.",
    descriptionCount: '{count, number}/{max, number}',
    color: 'Color',
    colorHint:
      'Selected: {color}. Marks the portfolio in the list and the consolidated view.',
    baseCurrency: 'Base currency',
    baseCurrencyLockedHint:
      'Positions and transactions are valued in this currency. It can change only while the portfolio has no transactions.',
    benchmark: 'Default comparison',
    benchmarkHint:
      'The performance chart of the portfolio and its assets compares with this index until you choose another.',
    isMain: 'Main portfolio',
    isMainHint:
      'Opens by default and comes first in every list. Only one portfolio is main at a time.',
    isMainLocked:
      'This is your main portfolio. To change it, make another portfolio main.',
    hideClosedPositions: 'Hide closed positions',
    hideClosedPositionsHint:
      'Assets sold in full leave the assets list and the overview. They stay in the history and the calculations, and you can show them at any time.',
    includeInConsolidated: 'Include in the consolidated view',
    includeInConsolidatedHint:
      'When off, the portfolio stays out of the consolidated view and the net worth. Its data does not change.',
    create: 'Create portfolio'
  },
  colors: {
    none: 'No color',
    orange: 'Orange',
    sky: 'Sky',
    emerald: 'Emerald',
    violet: 'Violet',
    amber: 'Amber',
    rose: 'Rose',
    teal: 'Teal',
    indigo: 'Indigo',
    lime: 'Lime',
    fuchsia: 'Fuchsia'
  },
  snapshot: {
    profitLoss: 'Return',
    dayChange: 'Today',
    openPositions: 'Positions',
    openPositionsCount: '{count, number}'
  },
  exclusion: {
    note: '{count, plural, one {The portfolio {names} is left out of this total by its settings.} other {The portfolios {names} are left out of this total by their settings.}} <link>See portfolios</link>',
    allExcludedTitle: 'No portfolio in the consolidation',
    allExcluded:
      'All your portfolios are set to stay out of the consolidated view and the net worth. Include at least one in its settings.',
    openPortfolios: 'Go to portfolios'
  },
  totalValue: {
    label: 'Total value',
    loadFailed: "Couldn't load",
    retry: 'Try loading the value of {name} again',
    noHoldings: 'No positions',
    marketDataUnavailable: 'Quotes unavailable',
    degraded: 'Stale or fallback prices'
  },
  order: {
    title: 'Arrange portfolios',
    description:
      'Set the order of your portfolios in this list, the switcher, the consolidated view and the net worth.',
    listLabel: 'Portfolio order',
    up: 'Move up',
    down: 'Move down',
    moveUp: 'Move {name} up',
    moveDown: 'Move {name} down',
    moved: '{name} is now {position, number} of {total, number}',
    mainPinned:
      'The main portfolio always comes first. To change it, make another portfolio main.',
    save: 'Save order',
    saveFailed: "Couldn't save the order",
    changed:
      'Your portfolios changed while you were arranging them. Check the current order and save again.'
  },
  notifications: {
    created: 'Portfolio created',
    updated: 'Portfolio updated',
    deleted: 'Portfolio deleted',
    preferenceFailed: "Couldn't save the preference, so it's back as it was",
    madeMain: '{name} is now your main portfolio',
    makeMainFailed: "Couldn't make the portfolio your main one",
    newMain: '{name} is now your main portfolio.',
    orderSaved: 'Portfolio order saved'
  }
} as const satisfies LocaleMessages<Messages['portfolios']>;
