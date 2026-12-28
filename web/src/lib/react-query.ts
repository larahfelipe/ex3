import { environmentManager, QueryClient } from '@tanstack/react-query';

import type {
  BudgetsParams,
  CashFlowParams,
  ExpenseFilters,
  FinanceCalendarParams,
  FinanceReportParams,
  FinanceSummaryParams,
  GetCreditCardStatementsParams,
  IncomeFilters,
  InstallmentPlanFilters,
  PaymentFilters,
  RecurringExpenseFilters,
  RecurringIncomeFilters
} from '@/app/api/v1/finances';
import type {
  ContributionScope,
  PerformanceParams,
  PositionListingParams
} from '@/app/api/v1/portfolio';
import type {
  GetPortfoliosRequestParams,
  Portfolio
} from '@/app/api/v1/portfolios';
import type { TransactionEventFilters } from '@/app/api/v1/transaction-events';
import type { TransactionFilters } from '@/app/api/v1/transactions';
import { ApiProxyError } from '@/lib/axios';
import type { Maybe, PageParams } from '@/types';

const QUERY_RETRY_LIMIT = 2;

const STALE_TIME_MS = 60_000;

const CLIENT_ERROR_FLOOR = 400;
const SERVER_ERROR_FLOOR = 500;
const THROTTLED_STATUS = 429;

export const isRequestRejected = (error: Error) =>
  error instanceof ApiProxyError &&
  error.status >= CLIENT_ERROR_FLOOR &&
  error.status < SERVER_ERROR_FLOOR;

export const isReloadable = (error: Error) =>
  !isRequestRejected(error) ||
  (error instanceof ApiProxyError && error.status === THROTTLED_STATUS);

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        staleTime: STALE_TIME_MS,
        retry: (failureCount, error) =>
          !isRequestRejected(error) && failureCount < QUERY_RETRY_LIMIT
      }
    }
  });

let browserQueryClient: Maybe<QueryClient> = null;

/**
 * One client per server render, one for the browser's lifetime. On the server
 * a query is never collected, so a shared client would keep every visitor's
 * query keys for as long as the process runs, and hand one visitor's cache to
 * the next.
 */
export const getQueryClient = () => {
  if (environmentManager.isServer()) return createQueryClient();

  browserQueryClient ??= createQueryClient();

  return browserQueryClient;
};

type PortfolioId = Maybe<Portfolio['id']>;

const accountPortfolios = () => ['portfolios'] as const;

const visibleInstruments = () => ['instruments'] as const;

const portfolioScope = (portfolioId: PortfolioId) =>
  ['portfolio', portfolioId] as const;

const financeScope = () => ['finances'] as const;

const invitationScope = () => ['invitations'] as const;

export const queryKeys = {
  currentUser: () => ['user'] as const,
  invitations: invitationScope,
  invitationPage: (requestedPage: PageParams) =>
    [...invitationScope(), requestedPage] as const,
  visibleInstruments,
  instrumentSearch: (query: string | null) =>
    [...visibleInstruments(), 'search', query] as const,
  portfolios: accountPortfolios,
  portfolioPages: () => [...accountPortfolios(), 'page'] as const,
  portfolioPage: (requestedPage: GetPortfoliosRequestParams) =>
    [...accountPortfolios(), 'page', requestedPage] as const,
  portfolioDetails: (portfolioId: PortfolioId) =>
    [...accountPortfolios(), 'details', portfolioId] as const,
  everyPortfolio: () => [...accountPortfolios(), 'every'] as const,
  consolidatedPortfolio: (currency: Maybe<string>) =>
    [...accountPortfolios(), 'consolidated', currency] as const,
  netWorth: (currency: Maybe<string>, today: string) =>
    ['net-worth', currency, today] as const,
  portfolio: portfolioScope,
  portfolioGoals: (portfolioId: PortfolioId) =>
    [...portfolioScope(portfolioId), 'goals'] as const,
  portfolioOverview: (portfolioId: PortfolioId) =>
    [...portfolioScope(portfolioId), 'overview'] as const,
  positions: (portfolioId: PortfolioId, listing: PositionListingParams) =>
    [...portfolioScope(portfolioId), 'positions', listing] as const,
  position: (portfolioId: PortfolioId, symbol: string) =>
    [...portfolioScope(portfolioId), 'position', symbol] as const,
  positionIndicators: (portfolioId: PortfolioId, symbol: string) =>
    [...portfolioScope(portfolioId), 'position', symbol, 'indicators'] as const,
  positionFundamentals: (portfolioId: PortfolioId, symbol: string) =>
    [
      ...portfolioScope(portfolioId),
      'position',
      symbol,
      'fundamentals'
    ] as const,
  allocation: (portfolioId: PortfolioId) =>
    [...portfolioScope(portfolioId), 'allocation'] as const,
  allocationContribution: (
    portfolioId: PortfolioId,
    amount: string | null,
    scope: ContributionScope = 'type'
  ) =>
    [
      ...portfolioScope(portfolioId),
      'allocation',
      'contribution',
      amount,
      scope
    ] as const,
  income: (portfolioId: PortfolioId) =>
    [...portfolioScope(portfolioId), 'income'] as const,
  performance: (portfolioId: PortfolioId, params: PerformanceParams) =>
    [...portfolioScope(portfolioId), 'performance', params] as const,
  transactions: (portfolioId: PortfolioId, filters: TransactionFilters) =>
    [...portfolioScope(portfolioId), 'transactions', filters] as const,
  transactionEvents: (
    portfolioId: PortfolioId,
    filters: TransactionEventFilters
  ) => [...portfolioScope(portfolioId), 'transaction-events', filters] as const,
  transactionImports: (portfolioId: PortfolioId, requestedPage: PageParams) =>
    [
      ...portfolioScope(portfolioId),
      'transaction-imports',
      requestedPage
    ] as const,
  finances: financeScope,
  financeSummary: (params: FinanceSummaryParams) =>
    [...financeScope(), 'summary', params] as const,
  financeCalendar: (params: FinanceCalendarParams) =>
    [...financeScope(), 'calendar', params] as const,
  financeReport: (params: FinanceReportParams) =>
    [...financeScope(), 'report', params] as const,
  financeAlerts: (today: string) =>
    [...financeScope(), 'alerts', today] as const,
  financeNotifications: (today: string) =>
    [...financeScope(), 'notifications', today] as const,
  financeSettings: () => [...financeScope(), 'settings'] as const,
  creditCards: () => [...financeScope(), 'credit-cards'] as const,
  creditCardStatements: (
    cardId: string,
    params: GetCreditCardStatementsParams
  ) =>
    [...financeScope(), 'credit-cards', cardId, 'statements', params] as const,
  incomes: (filters: IncomeFilters, today: string) =>
    [...financeScope(), 'incomes', filters, today] as const,
  recurringIncomes: (filters: RecurringIncomeFilters, today: string) =>
    [...financeScope(), 'recurring-incomes', filters, today] as const,
  cashFlow: (params: CashFlowParams) =>
    [...financeScope(), 'cash-flow', params] as const,
  budgets: (params: BudgetsParams) =>
    [...financeScope(), 'budgets', params] as const,
  expenses: (filters: ExpenseFilters, today: string) =>
    [...financeScope(), 'expenses', filters, today] as const,
  expense: (expenseId: string, today: string) =>
    [...financeScope(), 'expense', expenseId, today] as const,
  payments: (filters: PaymentFilters) =>
    [...financeScope(), 'payments', filters] as const,
  installmentPlans: (filters: InstallmentPlanFilters) =>
    [...financeScope(), 'installment-plans', filters] as const,
  installmentPlan: (planId: string, today: string) =>
    [...financeScope(), 'installment-plan', planId, today] as const,
  recurringExpenses: (filters: RecurringExpenseFilters, today: string) =>
    [...financeScope(), 'recurring-expenses', filters, today] as const,
  recurringExpense: (seriesId: string, today: string) =>
    [...financeScope(), 'recurring-expense', seriesId, today] as const
};
