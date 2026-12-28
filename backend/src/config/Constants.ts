import type {
  BudgetStatus,
  CardBrand,
  CardStatementStatus,
  EconomicIndex,
  ExpenseCategory,
  ExpenseKind,
  ExpenseStatus,
  ExpenseStatusFilter,
  FixedIncomeIndex,
  IncomeCategory,
  IncomeKind,
  IncomeStatus,
  IncomeStatusFilter,
  InstallmentPlanStatus,
  InstrumentType,
  PaymentMethod,
  PortfolioGoalKind,
  RecurrenceFrequency,
  RecurringExpenseStatus,
  RecurringIncomeStatus,
  TransactionType
} from '@/domain/models';

export const ErrorCategories = {
  VALIDATION: 'VALIDATION',
  AUTHENTICATION: 'AUTHENTICATION',
  AUTHORIZATION: 'AUTHORIZATION',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  DOMAIN: 'DOMAIN',
  INFRASTRUCTURE: 'INFRASTRUCTURE',
  INTERNAL: 'INTERNAL'
} as const;

export type ErrorCategory =
  (typeof ErrorCategories)[keyof typeof ErrorCategories];

type ErrorDefinition = {
  code: ErrorCategory;
  status: number;
  message: string;
};

export const Errors = {
  VALIDATION: {
    code: ErrorCategories.VALIDATION,
    status: 400,
    message: 'Invalid or corrupted request'
  },
  AUTHENTICATION: {
    code: ErrorCategories.AUTHENTICATION,
    status: 401,
    message: 'Authentication required'
  },
  AUTHORIZATION: {
    code: ErrorCategories.AUTHORIZATION,
    status: 403,
    message: 'Resource access denied'
  },
  NOT_FOUND: {
    code: ErrorCategories.NOT_FOUND,
    status: 404,
    message: 'Resource not found'
  },
  CONFLICT: {
    code: ErrorCategories.CONFLICT,
    status: 409,
    message: 'Resource already exists'
  },
  PAYLOAD_TOO_LARGE: {
    code: ErrorCategories.VALIDATION,
    status: 413,
    message: 'Request payload exceeds the maximum allowed size'
  },
  DOMAIN: {
    code: ErrorCategories.DOMAIN,
    status: 422,
    message: 'Request breaks a rule of the domain'
  },
  THROTTLED: {
    code: ErrorCategories.INFRASTRUCTURE,
    status: 429,
    message: 'Too many requests, please try again later'
  },
  UNAVAILABLE: {
    code: ErrorCategories.INFRASTRUCTURE,
    status: 503,
    message: 'Service dependencies are unavailable'
  },
  INTERNAL: {
    code: ErrorCategories.INTERNAL,
    status: 500,
    message: 'An unexpected error occurred'
  }
} as const satisfies Record<string, ErrorDefinition>;

const ONE_MINUTE_IN_MS = 60_000;
const FIFTEEN_MINUTES_IN_MS = 15 * ONE_MINUTE_IN_MS;
const ONE_HOUR_IN_MS = 60 * ONE_MINUTE_IN_MS;
const ONE_DAY_IN_MS = 24 * ONE_HOUR_IN_MS;

export const RateLimits = {
  SIGN_IN_PER_ADDRESS: { windowMs: FIFTEEN_MINUTES_IN_MS, limit: 50 },
  SIGN_IN_PER_ACCOUNT_AND_ADDRESS: {
    windowMs: FIFTEEN_MINUTES_IN_MS,
    limit: 10
  },
  SIGN_IN_PER_ACCOUNT: { windowMs: ONE_HOUR_IN_MS, limit: 50 },
  SIGN_IN_PER_ADDRESS_DAILY: { windowMs: ONE_DAY_IN_MS, limit: 150 },
  SIGN_UP_PER_ADDRESS: { windowMs: ONE_HOUR_IN_MS, limit: 10 },
  SIGN_UP_PER_ADDRESS_DAILY: { windowMs: ONE_DAY_IN_MS, limit: 20 },
  ACCOUNT_CHANGE: { windowMs: FIFTEEN_MINUTES_IN_MS, limit: 10 },
  API: { windowMs: ONE_MINUTE_IN_MS, limit: 120 },
  INSTRUMENT_SEARCH: { windowMs: ONE_MINUTE_IN_MS, limit: 30 },
  TRANSACTION_IMPORT: { windowMs: ONE_MINUTE_IN_MS, limit: 30 }
} as const;

export const ProxyHeaders = {
  CLIENT_ADDRESS: 'x-client-address',
  PROXY_SECRET: 'x-api-proxy-secret'
} as const;

export const BotChallenge = {
  HEADER: 'x-bot-challenge',
  SIGN_IN_ACTION: 'sign-in',
  SIGN_UP_ACTION: 'sign-up'
} as const;

export const InvitationPolicy = {
  LIFETIME_MS: 7 * ONE_DAY_IN_MS
} as const;

export const RequestLimits = {
  JSON_BODY_SIZE: '100kb',
  UPLOAD_BODY_SIZE: '4mb'
} as const;

/** Both stay below Docker's default 10 s between SIGTERM and SIGKILL. */
export const ShutdownLimits = {
  DRAIN_TIMEOUT_MS: 7_000,
  DEADLINE_MS: 9_000,
  IDLE_SWEEP_INTERVAL_MS: 250
} as const;

/**
 * `pg` waits without limit for a pooled connection and for a query's answer, so
 * a saturated pool or a connection that died in silence would hold a request,
 * and its pool slot, forever. The connection wait stays below the web's 20 s
 * upstream timeout, so a saturated pool answers 503. The query wait is enforced
 * by the client, since the Supabase pooler is not known to keep a
 * `statement_timeout` sent at startup; it is the longest transaction's, an
 * import record's, as no statement should outlast the transaction around it.
 */
export const DatabaseLimits = {
  CONNECTION_TIMEOUT_MS: 10_000,
  QUERY_TIMEOUT_MS: 30_000
} as const;

export const UploadRoutes = {
  TRANSACTION_IMPORT_PREVIEW: '/v1/transaction-import/preview',
  TRANSACTION_IMPORT: '/v1/transaction-import'
} as const;

export const ImportLimits = {
  FILE_BYTES: 2 * 1024 * 1024,
  FILE_NAME_MAX_LENGTH: 255,
  DATA_ROWS: 5000,
  NEW_ASSETS: 50,
  LISTING_LOOKUP_CONCURRENCY: 4,
  RECORD_TIMEOUT_MS: 30_000,
  SHEETS: 10,
  SHEET_ROWS: 6000,
  COLUMNS: 40,
  CELL_LENGTH: 500,
  ZIP_ENTRIES: 500,
  ZIP_ENTRY_BYTES: 16 * 1024 * 1024,
  ZIP_TOTAL_BYTES: 32 * 1024 * 1024,
  READ_TIMEOUT_MS: 15_000,
  READ_HEAP_MB: 256,
  PENDING_READS_PER_USER: 2
} as const;

export const ProbeRoutes = {
  LIVENESS: '/health',
  READINESS: '/ready'
} as const;

export const AssetMessages = {
  NOT_FOUND: 'Asset not found in portfolio',
  ALREADY_EXISTS: 'Asset already exists in portfolio',
  EMPTY: 'No assets found for this portfolio',
  CREATED: 'Asset created successfully',
  UPDATED: 'Asset updated successfully',
  DELETED: 'Asset deleted successfully'
};

export const InstrumentMessages = {
  NOT_FOUND: 'Instrument not found in catalog',
  NOT_LISTED: 'Instrument not listed by the market data provider',
  ALREADY_EXISTS: 'Instrument already exists in catalog',
  PRIVATE_ALREADY_EXISTS:
    'Instrument already exists among your private instruments',
  CURRENCY_MISMATCH:
    'Invalid instrument: the currency must be the one its market quotes in',
  CREATED: 'Instrument created successfully',
  UPDATED: 'Instrument updated successfully'
};

export const MarketDataMessages = {
  UNAVAILABLE: 'Market data is unavailable, please try again later'
};

export const PortfolioMessages = {
  NOT_FOUND: 'Portfolio not found for this user',
  NAME_TAKEN: 'You already have a portfolio with this name',
  LAST_PORTFOLIO: 'The last portfolio of an account cannot be deleted',
  BASE_CURRENCY_LOCKED:
    'The base currency cannot change once the portfolio has transactions',
  CREATED: 'Portfolio created successfully',
  UPDATED: 'Portfolio updated successfully',
  DELETED: 'Portfolio deleted successfully',
  ORDER_SAVED: 'Portfolio order saved successfully',
  ORDER_MISMATCH: 'The order must list each of your portfolios exactly once',
  TARGETS_SAVED: 'Target allocation saved successfully',
  TARGETS_CLEARED: 'Target allocation removed successfully',
  TARGETS_REQUIRED:
    'Set a target allocation before splitting a contribution across it',
  ASSET_TARGETS_SAVED: 'Asset target allocation saved successfully',
  ASSET_TARGETS_CLEARED: 'Asset target allocation removed successfully',
  ASSET_TARGETS_REQUIRED:
    'Set asset target allocations before splitting a contribution by asset',
  ASSET_TARGETS_INCOMPLETE:
    'The asset targets of each class must add up to 100% before splitting a contribution by asset',
  ASSET_TARGETS_NOT_WHOLE:
    'The asset targets of each class must add up to exactly 1, that is 100%',
  CONTRIBUTION_PRECISION:
    'Amount has more decimal places than the base currency has minor units',
  GOAL_NOT_FOUND: 'Portfolio goal not found',
  GOAL_CREATED: 'Portfolio goal created successfully',
  GOAL_UPDATED: 'Portfolio goal updated successfully',
  GOAL_DELETED: 'Portfolio goal deleted successfully'
};

export const TransactionMessages = {
  NOT_FOUND: 'Transaction not found for this asset',
  ACC_NEGATIVE_AMOUNT:
    'Invalid transaction: a sale would exceed the units held on its date',
  CURRENCY_MISMATCH:
    'Invalid transaction: every transaction of a position must share one currency',
  POSITION_OUT_OF_RANGE:
    'Invalid transaction: resulting position exceeds the supported range',
  CREATED: 'Transaction created successfully',
  UPDATED: 'Transaction updated successfully',
  DELETED: 'Transaction deleted successfully'
};

export const TransactionImportMessages = {
  FILE_UNSUPPORTED: 'Unsupported file: import an XLSX or CSV file',
  FILE_LEGACY:
    'Unsupported file: save the spreadsheet as XLSX and import it again',
  FILE_MALFORMED: 'The file could not be read: it is damaged or malformed',
  FILE_TOO_LARGE: 'The file is too large to import',
  FORMAT_UNRECOGNIZED:
    'No B3 statement or EX3 template was recognized in the file',
  NO_ROWS: 'The file has no rows to import',
  TOO_MANY_ROWS: 'The file has more rows than one import takes',
  READ_BUSY: 'Another file of yours is still being read: try again in a moment',
  CHANGED: 'The portfolio changed since the preview: review the import again',
  NOT_FOUND: 'Import not found for this user',
  ALREADY_UNDONE: 'The import was already undone',
  UNDO_OVERSOLD:
    'Undoing the import would leave a sale exceeding the units held: change the transactions recorded after it first',
  IMPORTED: 'Transactions imported successfully',
  UNDONE: 'Import undone successfully'
};

export const DatabaseMessages = {
  REFERENCE_CHANGED:
    'A record this request refers to was changed or removed at the same time; reload and try again'
};

export const InvitationMessages = {
  INVALID_CODE: 'Invitation code is invalid, expired or already used',
  NOT_FOUND: 'Invitation not found',
  ALREADY_USED: 'A used invitation cannot be revoked',
  CREATED: 'Invitation created successfully',
  REVOKED: 'Invitation revoked successfully'
};

export const UserMessages = {
  ALREADY_EXISTS: 'User already exists',
  INVALID_PASSWORD: 'Invalid password',
  INVALID_CREDENTIALS: 'Invalid email or password',
  PASSWORD_DERIVED_FROM_EMAIL:
    'Password must not contain the part of the email before the @',
  CHALLENGE_FAILED: 'Human verification failed, please try again',
  CHALLENGE_UNAVAILABLE:
    'Human verification is unavailable, please try again later',
  SIGNED_OUT: 'Signed out successfully',
  CREATED: 'User created successfully',
  UPDATED: 'User updated successfully',
  DELETED: 'User deleted successfully'
};

export const TransactionTypes: Record<TransactionType, TransactionType> = {
  BUY: 'BUY',
  SELL: 'SELL',
  DIVIDEND: 'DIVIDEND',
  JCP: 'JCP',
  INTEREST: 'INTEREST',
  DEPOSIT: 'DEPOSIT',
  WITHDRAWAL: 'WITHDRAWAL',
  SPLIT: 'SPLIT',
  BONUS: 'BONUS',
  TRANSFER_IN: 'TRANSFER_IN',
  TRANSFER_OUT: 'TRANSFER_OUT',
  ADJUSTMENT: 'ADJUSTMENT'
} as const;

export const RecordableTransactionTypes = {
  BUY: 'BUY',
  SELL: 'SELL',
  DIVIDEND: 'DIVIDEND',
  JCP: 'JCP',
  INTEREST: 'INTEREST',
  BONUS: 'BONUS',
  SPLIT: 'SPLIT',
  TRANSFER_IN: 'TRANSFER_IN',
  TRANSFER_OUT: 'TRANSFER_OUT'
} as const satisfies Partial<Record<TransactionType, TransactionType>>;

export const EconomicIndexes: Record<EconomicIndex, EconomicIndex> = {
  CDI: 'CDI',
  SELIC: 'SELIC',
  IPCA: 'IPCA'
} as const;

export const FixedIncomeIndexes: Record<FixedIncomeIndex, FixedIncomeIndex> = {
  PREFIXED: 'PREFIXED',
  CDI_PERCENT: 'CDI_PERCENT',
  CDI_PLUS: 'CDI_PLUS',
  IPCA_PLUS: 'IPCA_PLUS',
  SELIC_PLUS: 'SELIC_PLUS'
} as const;

export const FixedIncomeInstrumentTypes = ['BOND', 'TREASURY', 'CASH'] as const;

export const PortfolioGoalKinds: Record<PortfolioGoalKind, PortfolioGoalKind> =
  {
    NET_VALUE: 'NET_VALUE',
    MONTHLY_INCOME: 'MONTHLY_INCOME'
  } as const;

export const IncomeTransactionTypes = {
  DIVIDEND: 'DIVIDEND',
  JCP: 'JCP',
  INTEREST: 'INTEREST'
} as const satisfies Partial<Record<TransactionType, TransactionType>>;

export const DecimalColumn = {
  PRECISION: 38,
  SCALE: 18
} as const;

export const InstrumentTypes: Record<InstrumentType, InstrumentType> = {
  STOCK: 'STOCK',
  ETF: 'ETF',
  FUND: 'FUND',
  REIT: 'REIT',
  CRYPTO: 'CRYPTO',
  BOND: 'BOND',
  TREASURY: 'TREASURY',
  CASH: 'CASH',
  OTHER: 'OTHER'
} as const;

export const Markets = {
  B3: 'B3',
  NYSE: 'NYSE',
  NASDAQ: 'NASDAQ',
  CRYPTO: 'CRYPTO'
} as const;

export type Market = (typeof Markets)[keyof typeof Markets];

export const MarketQuoteCurrencies: Record<Market, string | null> = {
  B3: 'BRL',
  NYSE: 'USD',
  NASDAQ: 'USD',
  CRYPTO: null
};

export const CryptoListingCurrencies = ['BRL', 'USD', 'EUR'] as const;

export const InstrumentLimits = {
  SYMBOL_MAX_LENGTH: 6,
  FIXED_INCOME_SYMBOL_MAX_LENGTH: 16,
  NAME_MAX_LENGTH: 120,
  SECTOR_MAX_LENGTH: 60
} as const;

export const Pagination = {
  FIRST_PAGE: 1,
  DEFAULT_SIZE: 10,
  MAX_SIZE: 100
} as const;

export const INSTRUMENT_SYMBOL_PATTERN = /^[A-Z0-9]+$/;

export const MarketSearchStatuses = {
  SEARCHED: 'SEARCHED',
  SKIPPED: 'SKIPPED',
  UNAVAILABLE: 'UNAVAILABLE'
} as const;

export type MarketSearchStatus =
  (typeof MarketSearchStatuses)[keyof typeof MarketSearchStatuses];

export const InstrumentScopes = {
  CATALOG: 'CATALOG',
  PRIVATE: 'PRIVATE'
} as const;

export type InstrumentScope =
  (typeof InstrumentScopes)[keyof typeof InstrumentScopes];

export const SortOrderTypes = {
  ASCENDENT: 'asc',
  DESCENDENT: 'desc'
} as const;

export const ExpenseCategories: Record<ExpenseCategory, ExpenseCategory> = {
  HOUSING: 'HOUSING',
  UTILITIES: 'UTILITIES',
  FOOD: 'FOOD',
  TRANSPORTATION: 'TRANSPORTATION',
  HEALTH: 'HEALTH',
  EDUCATION: 'EDUCATION',
  LEISURE: 'LEISURE',
  SUBSCRIPTIONS: 'SUBSCRIPTIONS',
  FINANCIAL: 'FINANCIAL',
  SHOPPING: 'SHOPPING',
  OTHER: 'OTHER'
} as const;

export const PaymentMethods: Record<PaymentMethod, PaymentMethod> = {
  CASH: 'CASH',
  DEBIT_CARD: 'DEBIT_CARD',
  CREDIT_CARD: 'CREDIT_CARD',
  BANK_TRANSFER: 'BANK_TRANSFER',
  PIX: 'PIX',
  BOLETO: 'BOLETO',
  DIRECT_DEBIT: 'DIRECT_DEBIT',
  OTHER: 'OTHER'
} as const;

export const CardBrands: Record<CardBrand, CardBrand> = {
  VISA: 'VISA',
  MASTERCARD: 'MASTERCARD',
  ELO: 'ELO',
  AMEX: 'AMEX',
  HIPERCARD: 'HIPERCARD'
} as const;

export const CardStatementStatuses: Record<
  CardStatementStatus,
  CardStatementStatus
> = {
  OPEN: 'OPEN',
  CLOSED: 'CLOSED',
  PAID: 'PAID',
  OVERDUE: 'OVERDUE'
} as const;

export const IncomeCategories: Record<IncomeCategory, IncomeCategory> = {
  SALARY: 'SALARY',
  FREELANCE: 'FREELANCE',
  BUSINESS: 'BUSINESS',
  RENTAL: 'RENTAL',
  INVESTMENT_WITHDRAWAL: 'INVESTMENT_WITHDRAWAL',
  GIFT: 'GIFT',
  REFUND: 'REFUND',
  OTHER: 'OTHER'
} as const;

export const IncomeStatuses: Record<IncomeStatus, IncomeStatus> = {
  EXPECTED: 'EXPECTED',
  OVERDUE: 'OVERDUE',
  RECEIVED: 'RECEIVED',
  CANCELLED: 'CANCELLED'
} as const;

export const IncomeStatusFilters: Record<
  IncomeStatusFilter,
  IncomeStatusFilter
> = { ...IncomeStatuses, OPEN: 'OPEN' } as const;

export const IncomeKinds: Record<IncomeKind, IncomeKind> = {
  ONE_TIME: 'ONE_TIME',
  RECURRING: 'RECURRING'
} as const;

export const RecurringIncomeStatuses: Record<
  RecurringIncomeStatus,
  RecurringIncomeStatus
> = {
  ACTIVE: 'ACTIVE',
  ENDED: 'ENDED',
  CANCELLED: 'CANCELLED'
} as const;

export const BudgetStatuses: Record<BudgetStatus, BudgetStatus> = {
  OK: 'OK',
  WARNING: 'WARNING',
  REACHED: 'REACHED',
  EXCEEDED: 'EXCEEDED'
} as const;

export const RecurrenceFrequencies: Record<
  RecurrenceFrequency,
  RecurrenceFrequency
> = {
  WEEKLY: 'WEEKLY',
  MONTHLY: 'MONTHLY',
  YEARLY: 'YEARLY'
} as const;

export const ExpenseStatuses: Record<ExpenseStatus, ExpenseStatus> = {
  PENDING: 'PENDING',
  OVERDUE: 'OVERDUE',
  PAID: 'PAID',
  CANCELLED: 'CANCELLED'
} as const;

export const ExpenseStatusFilters: Record<
  ExpenseStatusFilter,
  ExpenseStatusFilter
> = { ...ExpenseStatuses, OPEN: 'OPEN' } as const;

export const ExpenseKinds: Record<ExpenseKind, ExpenseKind> = {
  ONE_TIME: 'ONE_TIME',
  INSTALLMENT: 'INSTALLMENT',
  RECURRING: 'RECURRING'
} as const;

export const InstallmentPlanStatuses: Record<
  InstallmentPlanStatus,
  InstallmentPlanStatus
> = {
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED'
} as const;

export const RecurringExpenseStatuses: Record<
  RecurringExpenseStatus,
  RecurringExpenseStatus
> = {
  ACTIVE: 'ACTIVE',
  ENDED: 'ENDED',
  CANCELLED: 'CANCELLED'
} as const;

export const ExpenseSortFields = {
  DUE_DATE: 'dueDate',
  AMOUNT: 'amount',
  DESCRIPTION: 'description',
  CREATED_AT: 'createdAt'
} as const;

export const FinanceLimits = {
  DESCRIPTION_MAX_LENGTH: 120,
  SUBCATEGORY_MAX_LENGTH: 60,
  ACCOUNT_MAX_LENGTH: 60,
  NOTES_MAX_LENGTH: 500,
  CARD_NAME_MAX_LENGTH: 40,
  SEARCH_MAX_LENGTH: 120,
  INSTALLMENT_MAX_COUNT: 360,
  OCCURRENCE_HORIZON_MONTHS: 12,
  REPORT_MAX_MONTHS: 24,
  REMINDER_MAX_LEAD_DAYS: 30,
  REMINDER_DEFAULT_LEAD_DAYS: 3,
  UPCOMING_LIMIT: 5,
  SUMMARY_TREND_MONTHS: 6,
  SUMMARY_COMMITMENT_MONTHS: 6,
  ALERT_ITEMS_LIMIT: 10,
  NOTIFICATION_ITEMS_LIMIT: 50,
  REFERENCE_DAY_TOLERANCE_DAYS: 1
} as const;

export const FinanceMessages = {
  EXPENSE_NOT_FOUND: 'Expense not found',
  PAYMENT_NOT_FOUND: 'Payment not found for this expense',
  INSTALLMENT_PLAN_NOT_FOUND: 'Installment plan not found',
  RECURRING_EXPENSE_NOT_FOUND: 'Recurring expense not found',
  CREDIT_CARD_NOT_FOUND: 'Credit card not found',
  CARD_NEEDS_CREDIT_PAYMENT:
    'A bill charged to a credit card is paid by credit card; remove the card to choose another payment method',
  CARD_SET_BY_PLAN:
    "An installment is charged to its plan's card; change the card on the plan",
  CARD_SAME_DAYS: 'The closing day and the due day must be different',
  CARD_NAME_HAS_NUMBER: 'Card name must not include a card number',
  AMOUNT_PRECISION:
    'Amount has more decimal places than the currency has minor units',
  AMOUNT_BELOW_SETTLED:
    'The amount cannot be less than what the payments already settled',
  PAYMENT_EXCEEDS_OUTSTANDING:
    'The payment settles more than the expense still owes',
  ALREADY_SETTLED: 'The expense is already paid in full',
  EXPENSE_CANCELLED: 'The expense is cancelled',
  EXPENSE_HAS_PAYMENTS:
    'An expense with payments cannot be cancelled or deleted; void its payments first',
  EXPENSE_MANAGED_BY_ORIGIN:
    'Installments and recurring occurrences are deleted through their plan or series; cancel this one instead',
  EXPENSE_ORIGIN_CANCELLED:
    'The plan or series this expense belongs to is cancelled',
  PLAN_HAS_PAYMENTS:
    'A plan with payments cannot be deleted; cancel it to keep its history',
  PLAN_CANCELLED: 'The installment plan is cancelled',
  RESCHEDULE_BEFORE_KEPT:
    'The next due date cannot be before the due date of the last installment with payments',
  PAYMENT_EMPTY: 'A payment must settle an amount or a discount above zero',
  PAYMENT_IN_FUTURE: 'Payment date cannot be in the future',
  END_BEFORE_START: 'End date must not be before the start date',
  END_BEFORE_TODAY: 'End date must not be before today',
  INSTALLMENT_SPLIT_TOO_SMALL:
    'The amount is too small to split into that many installments',
  SERIES_HAS_PAYMENTS:
    'A recurring expense with payments cannot be deleted; cancel it to keep its history',
  SERIES_CANCELLED: 'The recurring expense is cancelled',
  END_BEFORE_PAID_OCCURRENCE:
    'The end date would remove an occurrence that already has payments',
  EFFECTIVE_FROM_AFTER_HORIZON: `Effective from cannot be later than the day after the ${FinanceLimits.OCCURRENCE_HORIZON_MONTHS} months bills are created ahead`,
  REFERENCE_DAY_OUT_OF_RANGE:
    'The reference day must be within one day of the current date',
  EXPENSE_CREATED: 'Expense created successfully',
  EXPENSE_UPDATED: 'Expense updated successfully',
  EXPENSE_DELETED: 'Expense deleted successfully',
  PAYMENT_RECORDED: 'Payment recorded successfully',
  PAYMENT_UPDATED: 'Payment corrected successfully',
  PAYMENT_VOIDED: 'Payment voided successfully',
  PLAN_CREATED: 'Installment plan created successfully',
  PLAN_UPDATED: 'Installment plan updated successfully',
  PLAN_RESCHEDULED: 'Installment plan rescheduled successfully',
  PLAN_CANCELLED_SUCCESSFULLY: 'Installment plan cancelled successfully',
  PLAN_DELETED: 'Installment plan deleted successfully',
  SERIES_CREATED: 'Recurring expense created successfully',
  SERIES_UPDATED: 'Recurring expense updated successfully',
  SERIES_CANCELLED_SUCCESSFULLY: 'Recurring expense cancelled successfully',
  SERIES_DELETED: 'Recurring expense deleted successfully',
  SETTINGS_UPDATED: 'Finance settings updated successfully',
  CARD_CREATED: 'Credit card created successfully',
  CARD_UPDATED: 'Credit card updated successfully',
  CARD_DELETED: 'Credit card deleted successfully',
  STATEMENT_PAID: 'Credit card statement paid successfully',
  STATEMENT_NOTHING_TO_PAY: 'There are no open bills on this statement to pay',
  INCOME_NOT_FOUND: 'Income entry not found',
  INCOME_CREATED: 'Income entry created successfully',
  INCOME_UPDATED: 'Income entry updated successfully',
  INCOME_DELETED: 'Income entry deleted successfully',
  INCOME_RECEIVED: 'Income receipt recorded successfully',
  INCOME_RECEIPT_VOIDED: 'Income receipt voided successfully',
  INCOME_RECEIPT_NOT_FOUND: 'Income receipt not found for this income entry',
  INCOME_ALREADY_RECEIVED: 'Income entry is already received in full',
  INCOME_CANCELLED: 'Income entry is cancelled',
  INCOME_HAS_RECEIPT:
    'An income entry with received amounts cannot be cancelled or deleted; void its receipts first',
  INCOME_MANAGED_BY_ORIGIN:
    'Recurring income occurrences are deleted through their series; cancel this one instead',
  INCOME_RECEIPT_EXCEEDS_AMOUNT:
    'Received amount exceeds the remaining expected amount',
  INCOME_AMOUNT_BELOW_RECEIVED:
    'The amount cannot be less than what was already received',
  RECURRING_INCOME_NOT_FOUND: 'Recurring income not found',
  RECURRING_INCOME_CREATED: 'Recurring income created successfully',
  RECURRING_INCOME_UPDATED: 'Recurring income updated successfully',
  RECURRING_INCOME_CANCELLED: 'Recurring income stopped successfully',
  RECURRING_INCOME_DELETED: 'Recurring income deleted successfully',
  RECURRING_INCOME_ALREADY_CANCELLED: 'The recurring income is cancelled',
  RECURRING_INCOME_HAS_RECEIPTS:
    'A recurring income with received occurrences cannot be deleted; stop it to keep its history',
  BUDGET_SAVED: 'Category budget saved successfully',
  BUDGET_DELETED: 'Category budget removed successfully',
  BUDGET_NOT_FOUND: 'Category budget not found',
  BUDGETS_COPIED: 'Budgets copied from previous month successfully'
};

export const DEFAULT_FINANCE_CURRENCY = 'BRL';
