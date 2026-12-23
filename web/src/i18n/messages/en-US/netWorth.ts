import type { LocaleMessages, Messages } from '../catalog';

export default {
  title: 'Net worth',
  description:
    'Combine all of your investment portfolios minus open financial liabilities in a single currency.',
  currencyLabel: 'Display currency',
  refresh: 'Refresh',
  loading: 'Loading net worth',
  loadFailed: "Couldn't load net worth",
  incompleteWarning:
    'Totals may be incomplete: {missingQuotes, plural, =0 {no missing quotes} one {# missing quote or exchange rate} other {# missing quotes or exchange rates}} and {unpricedLiabilities, plural, =0 {no unconverted liabilities} one {# liability without exchange rate} other {# liabilities without exchange rate}}.',
  unpricedCurrenciesNote: 'Exchange rate unavailable for {currencies}.',
  proportionLabel: 'Assets vs liabilities share',
  assetsShare: 'Assets {share}',
  liabilitiesShare: 'Liabilities {share}',
  metrics: {
    netWorth: 'Net worth',
    netWorthInfo:
      'Consolidated investment value minus unpaid balances across one-time bills, installment plans and recurring bills through the current month.',
    assets: 'Assets (Investments)',
    assetsInfo:
      'Sum of all portfolios converted to the selected currency using the latest market prices and exchange rates.',
    liabilities: 'Open liabilities',
    liabilitiesInfo:
      'Unpaid balance across open bills. Recurring expenses include occurrences through the current month only.'
  },
  assets: {
    title: 'Investments by portfolio',
    description:
      '{portfolios, plural, =0 {No portfolios} one {# portfolio} other {# portfolios}}\u00a0· {positions, plural, =0 {no open positions} one {# open position} other {# open positions}}',
    viewConsolidated: 'View consolidated',
    empty: 'You do not hold any open investment positions yet.',
    managePortfolios: 'Manage portfolios',
    columns: {
      portfolio: 'Portfolio',
      share: 'Share',
      value: 'Value',
      profitLoss: 'Profit/Loss'
    }
  },
  liabilities: {
    title: 'Open liabilities',
    description:
      '{count, plural, =0 {No open bills} one {# open bill} other {# open bills}}',
    viewBills: 'View bills',
    empty: 'No open liabilities recorded in your personal finances.',
    overdue: 'Overdue',
    overdueCount:
      '{count, plural, =0 {None overdue} one {# overdue bill} other {# overdue bills}}',
    creditCards: 'On credit cards',
    creditCardsCount:
      '{count, plural, =0 {No open bills} one {# bill on cards} other {# bills on cards}}',
    columns: {
      kind: 'Kind',
      bills: 'Bills',
      amount: 'Outstanding'
    },
    billCount: '{count, plural, =0 {No bills} one {# bill} other {# bills}}',
    kinds: {
      oneTime: 'One-time bills',
      installments: 'Installment plans',
      recurring: 'Recurring (through current month)'
    }
  }
} as const satisfies LocaleMessages<Messages['netWorth']>;
