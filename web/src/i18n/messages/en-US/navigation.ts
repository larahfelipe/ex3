import type { LocaleMessages, Messages } from '../catalog';

export default {
  appDescription: 'EX3: investments and personal finances',
  skipToContent: 'Skip to content',
  main: 'Main navigation',
  brand: '{title}, overview',
  overview: 'Overview',
  assets: 'Assets',
  portfolios: 'Portfolios',
  finances: 'Finances',
  netWorth: 'Net worth',
  account: 'My account',
  signOut: 'Sign out',
  collapse: 'Collapse navigation',
  expand: 'Expand navigation',
  overdueCount:
    '{count, plural, one {, # overdue bill} other {, # overdue bills}}',
  pages: {
    overview: 'Overview',
    consolidated: 'Consolidated view',
    assets: 'Assets',
    assetImport: 'Import transactions',
    portfolios: 'Portfolios',
    netWorth: 'Net worth',
    account: 'My account',
    finances: 'Finances',
    bills: 'Bills',
    cards: 'Credit cards',
    income: 'Income & cash flow',
    budgets: 'Budgets',
    installments: 'Installment plans',
    recurring: 'Recurring expenses',
    calendar: 'Bill calendar',
    reports: 'Financial reports',
    signIn: 'Sign in',
    signUp: 'Create account',
    notFound: 'Page not found'
  }
} as const satisfies LocaleMessages<Messages['navigation']>;
