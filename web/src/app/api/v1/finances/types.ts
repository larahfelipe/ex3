import type {
  DecimalString,
  Page,
  PageParams,
  WithId,
  WithMessage,
  WithTimestamps
} from '@/types';

export type ExpenseCategory =
  | 'HOUSING'
  | 'UTILITIES'
  | 'FOOD'
  | 'TRANSPORTATION'
  | 'HEALTH'
  | 'EDUCATION'
  | 'LEISURE'
  | 'SUBSCRIPTIONS'
  | 'FINANCIAL'
  | 'SHOPPING'
  | 'OTHER';

export type PaymentMethod =
  | 'CASH'
  | 'DEBIT_CARD'
  | 'CREDIT_CARD'
  | 'BANK_TRANSFER'
  | 'PIX'
  | 'BOLETO'
  | 'DIRECT_DEBIT'
  | 'OTHER';

export type RecurrenceFrequency = 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export type CardBrand = 'VISA' | 'MASTERCARD' | 'ELO' | 'AMEX' | 'HIPERCARD';

export type IncomeCategory =
  | 'SALARY'
  | 'FREELANCE'
  | 'BUSINESS'
  | 'RENTAL'
  | 'INVESTMENT_WITHDRAWAL'
  | 'GIFT'
  | 'REFUND'
  | 'OTHER';

export type IncomeStatus = 'EXPECTED' | 'OVERDUE' | 'RECEIVED' | 'CANCELLED';

export type IncomeStatusFilter = IncomeStatus | 'OPEN';

export type IncomeKind = 'ONE_TIME' | 'RECURRING';

export type RecurringIncomeStatus = 'ACTIVE' | 'ENDED' | 'CANCELLED';

export type CardStatementStatus = 'OPEN' | 'CLOSED' | 'PAID' | 'OVERDUE';

export type BudgetStatus = 'OK' | 'WARNING' | 'REACHED' | 'EXCEEDED';

export type ExpenseStatus = 'PENDING' | 'OVERDUE' | 'PAID' | 'CANCELLED';

export type ExpenseStatusFilter = ExpenseStatus | 'OPEN';

export type ExpenseKind = 'ONE_TIME' | 'INSTALLMENT' | 'RECURRING';

export type InstallmentPlanStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export type RecurringExpenseStatus = 'ACTIVE' | 'ENDED' | 'CANCELLED';

export type FinanceEventType =
  | 'CREATED'
  | 'UPDATED'
  | 'CANCELLED'
  | 'RESTORED'
  | 'PAYMENT_RECORDED'
  | 'PAYMENT_CORRECTED'
  | 'PAYMENT_VOIDED'
  | 'RECEIPT_RECORDED'
  | 'RECEIPT_VOIDED'
  | 'RESCHEDULED';

export type ExpenseSortField =
  'dueDate' | 'amount' | 'description' | 'createdAt';

export type SortOrder = 'asc' | 'desc';

export type CalendarDay = string;

export type CalendarMonth = string;

export type ReferenceDayParams = Record<'today', CalendarDay>;

export type CreditCardCycle = Record<'closingDay' | 'dueDay', number>;

export type CreditCardFields = Record<'name' | 'lastFourDigits', string> &
  Record<'brand', CardBrand> &
  CreditCardCycle & {
    creditLimit?: DecimalString | null;
    currency?: string;
  };

export type CreditCardSummary = WithId &
  Record<'name' | 'lastFourDigits', string> &
  Record<'brand', CardBrand> &
  CreditCardCycle &
  Record<'deletedAt', string | null>;

export type CreditCard = WithId &
  WithTimestamps &
  Record<'name' | 'lastFourDigits', string> &
  Record<'brand', CardBrand> &
  CreditCardCycle & {
    creditLimit?: DecimalString | null;
    currency?: string;
    unpaidBillCount: number;
    committedLimit?: DecimalString;
    availableLimit?: DecimalString | null;
    limitUsageRatio?: DecimalString | null;
  };

type CardCharge = Record<'creditCardId', string | null> &
  Record<'creditCard', CreditCardSummary | null>;

export type ExpenseDescription = {
  description: string;
  category: ExpenseCategory;
  subcategory: string | null;
  paymentMethod: PaymentMethod | null;
  account: string | null;
  notes: string | null;
};

export type Expense = WithId &
  WithTimestamps &
  ExpenseDescription & {
    amount: DecimalString;
    currency: string;
    entryDate: CalendarDay;
    dueDate: CalendarDay;
    settledAmount: DecimalString;
    outstandingAmount: DecimalString;
    settledOn: CalendarDay | null;
    cancelledAt: string | null;
    kind: ExpenseKind;
    status: ExpenseStatus;
    installmentPlanId: string | null;
    installmentNumber: number | null;
    installmentCount: number | null;
    recurringExpenseId: string | null;
    occurrenceDate: CalendarDay | null;
    isCustomized: boolean;
    originalDueDate: CalendarDay | null;
  } & CardCharge;

export type ExpensePayment = WithId &
  WithTimestamps & {
    expenseId: string;
    amount: DecimalString;
    discount: DecimalString;
    fees: DecimalString;
    paidOn: CalendarDay;
    method: PaymentMethod | null;
    notes: string | null;
    voidedAt: string | null;
  };

export type FinanceEvent = WithId & {
  recordType: 'EXPENSE' | 'INSTALLMENT_PLAN' | 'RECURRING_EXPENSE';
  recordId: string;
  type: FinanceEventType;
  changes: Record<string, unknown>;
  createdAt: string;
};

export type ExpenseDetail = Expense &
  Record<'payments', Array<ExpensePayment>> &
  Record<'history', Array<FinanceEvent>>;

export type ListedPayment = ExpensePayment &
  Pick<Expense, 'description' | 'category' | 'currency'>;

export type InstallmentPlan = WithId &
  WithTimestamps &
  ExpenseDescription & {
    currency: string;
    frequency: RecurrenceFrequency;
    principalAmount: DecimalString | null;
    entryDate: CalendarDay;
    cancelledAt: string | null;
    status: InstallmentPlanStatus;
    installmentCount: number;
    totalAmount: DecimalString;
    settledAmount: DecimalString;
    outstandingAmount: DecimalString;
    financingCost: string | null;
    paidInstallments: number;
    remainingInstallments: number;
    nextDueDate: CalendarDay | null;
    nextInstallmentNumber: number | null;
    firstDueDate: CalendarDay | null;
    lastDueDate: CalendarDay | null;
  } & CardCharge;

export type InstallmentPlanDetail = InstallmentPlan &
  Record<'installments', Array<Expense>> &
  Record<'keptThroughInstallment', number | null> &
  Record<'history', Array<FinanceEvent>>;

export type RecurringExpense = WithId &
  WithTimestamps &
  ExpenseDescription & {
    amount: DecimalString;
    isVariable: boolean;
    currency: string;
    frequency: RecurrenceFrequency;
    startDate: CalendarDay;
    endDate: CalendarDay | null;
    cancelledAt: string | null;
    status: RecurringExpenseStatus;
    monthlyEquivalent: DecimalString;
    nextDueDate: CalendarDay | null;
  } & CardCharge;

export type RecurringExpenseDetail = RecurringExpense &
  Record<'history', Array<FinanceEvent>>;

export type AmountCount = Record<'amount', DecimalString> &
  Record<'count', number>;

export type CurrencyAmount = Record<'currency', string> &
  Record<'amount', DecimalString>;

export type Change = Record<'amount', DecimalString> &
  Record<'percent', DecimalString | null>;

export type PeriodTotals = Record<
  'scheduled' | 'paid' | 'outstanding' | 'overdue',
  AmountCount
> &
  Record<'settled' | 'fees' | 'discounts', DecimalString>;

export type MonthlyFigures = Record<'month', CalendarMonth> &
  Record<'scheduled' | 'paid' | 'outstanding' | 'overdue', DecimalString>;

export type CategoryFigures = Record<'category', ExpenseCategory> &
  Record<'scheduled' | 'paid', DecimalString> &
  Record<'share', DecimalString | null>;

export type KindFigures = Record<'kind', ExpenseKind> &
  Record<'scheduled' | 'paid', DecimalString>;

export type CommitmentFigures = Record<'month', CalendarMonth> &
  Record<'oneTime' | 'installments' | 'recurring' | 'total', DecimalString>;

export type CalendarDayFigures = Record<'date', CalendarDay> &
  Record<'count' | 'paidCount' | 'overdueCount', number> &
  Record<
    'totals',
    Array<CurrencyAmount & Record<'outstanding', DecimalString>>
  >;

export type AlertGroup = Record<'count', number> &
  Record<'totals', Array<CurrencyAmount>> &
  Record<'items', Array<Expense>>;

export type FinanceSettings = Record<'reminderLeadDays', number> &
  Record<
    'remindOverdue' | 'remindUpcomingBills' | 'remindUpcomingInstallments',
    boolean
  >;

export type ExpenseFilters = PageParams & {
  sortBy?: ExpenseSortField;
  sortOrder?: SortOrder;
  search?: string;
  status?: ExpenseStatusFilter;
  kind?: ExpenseKind;
  category?: ExpenseCategory;
  currency?: string;
  dueFrom?: CalendarDay;
  dueTo?: CalendarDay;
  minAmount?: string;
  maxAmount?: string;
  installmentPlanId?: string;
  recurringExpenseId?: string;
};

export type GetExpensesRequestParams = ExpenseFilters & ReferenceDayParams;

export type GetExpensesResponseData = Page<Expense>;

export type GetExpenseResponseData = ExpenseDetail;

export type CreateExpenseRequestPayload = ExpenseDescription &
  Record<'amount' | 'currency' | 'dueDate', string> &
  Partial<Record<'creditCardId', string | null>>;

export type CreateExpenseResponseData = WithId & WithMessage;

export type UpdateExpenseRequestPayload = Partial<
  ExpenseDescription &
    Record<'amount' | 'dueDate', string> &
    Record<'creditCardId', string | null> &
    Record<'cancelled', boolean>
>;

export type UpdateExpenseResponseData = WithMessage;

export type DeleteExpenseResponseData = WithMessage;

export type PaymentEntryPayload = Record<
  'amount' | 'discount' | 'fees' | 'paidOn',
  string
> &
  Record<'method', PaymentMethod | null> &
  Record<'notes', string | null>;

export type UpdatePaymentRequestPayload = Partial<PaymentEntryPayload>;

export type RecordPaymentResponseData = WithMessage &
  Record<'payment', ExpensePayment>;

export type UpdatePaymentResponseData = RecordPaymentResponseData;

export type VoidPaymentResponseData = WithMessage;

export type PaymentFilters = PageParams & {
  currency?: string;
  paidFrom?: CalendarDay;
  paidTo?: CalendarDay;
  includeVoided?: boolean;
};

export type GetPaymentsResponseData = Page<ListedPayment>;

export type InstallmentPlanFilters = PageParams & {
  currency?: string;
  status?: InstallmentPlanStatus;
};

export type GetInstallmentPlansResponseData = Page<InstallmentPlan>;

export type GetInstallmentPlanResponseData = InstallmentPlanDetail;

export type CreateInstallmentPlanRequestPayload = ExpenseDescription &
  Record<'currency' | 'firstDueDate', string> &
  Record<'frequency', RecurrenceFrequency> &
  Record<'installmentCount', number> &
  Record<'principalAmount' | 'creditCardId', string | null> &
  (Record<'totalAmount', string> | Record<'installmentAmount', string>);

export type CreateInstallmentPlanResponseData = WithId & WithMessage;

export type UpdateInstallmentPlanRequestPayload = Partial<
  ExpenseDescription & Record<'principalAmount' | 'creditCardId', string | null>
>;

export type RescheduleInstallmentPlanRequestPayload = Record<
  'remainingAmount' | 'nextDueDate',
  string
> &
  Record<'remainingCount', number>;

export type InstallmentPlanChangeResponseData = WithMessage;

export type RecurringExpenseFilters = PageParams & {
  currency?: string;
  status?: RecurringExpenseStatus;
};

export type GetRecurringExpensesResponseData = Page<RecurringExpense>;

export type GetRecurringExpenseResponseData = RecurringExpenseDetail;

export type CreateRecurringExpenseRequestPayload = ExpenseDescription &
  Record<'amount' | 'currency' | 'startDate', string> &
  Record<'isVariable', boolean> &
  Record<'frequency', RecurrenceFrequency> &
  Record<'endDate', string | null> &
  Partial<Record<'creditCardId', string | null>>;

export type CreateRecurringExpenseResponseData = WithId & WithMessage;

export type UpdateRecurringExpenseRequestPayload = Partial<
  ExpenseDescription &
    Record<'amount' | 'effectiveFrom', string> &
    Record<'isVariable', boolean> &
    Record<'endDate', string | null> &
    Record<'creditCardId', string | null>
>;

export type CancelRecurringExpenseRequestPayload = Partial<
  Record<'effectiveFrom', string>
>;

export type RecurringExpenseChangeResponseData = WithMessage;

export type FinanceSummaryParams = ReferenceDayParams &
  Partial<Record<'currency', string>>;

export type GetFinanceSummaryResponseData = {
  currency: string;
  currencies: Array<string>;
  today: CalendarDay;
  month: CalendarMonth;
  reminders: FinanceSettings;
  outstanding: AmountCount;
  overdue: AmountCount;
  dueSoon: AmountCount;
  current: PeriodTotals;
  change: Record<'scheduled' | 'paid', Change>;
  trend: Array<MonthlyFigures>;
  commitments: Array<CommitmentFigures>;
  categories: Array<CategoryFigures>;
  installments: Record<'activePlans' | 'openInstallments', number> &
    Record<'outstanding', DecimalString>;
  recurring: Record<'activeSeries', number> &
    Record<'monthlyEquivalent', DecimalString> &
    Record<'series', Array<RecurringExpense>>;
  upcoming: Array<Expense>;
};

export type FinanceCalendarParams = ReferenceDayParams &
  Record<'month', CalendarMonth> &
  Partial<Record<'currency', string>>;

export type GetFinanceCalendarResponseData = Record<'month', CalendarMonth> &
  Record<'days', Array<CalendarDayFigures>>;

export type FinanceReportParams = ReferenceDayParams &
  Record<'from' | 'to', CalendarMonth> &
  Partial<Record<'currency', string>>;

export type GetFinanceReportResponseData = {
  currency: string;
  currencies: Array<string>;
  from: CalendarMonth;
  to: CalendarMonth;
  totals: PeriodTotals;
  previous: Record<'from' | 'to', CalendarMonth> &
    Record<'scheduled' | 'paid', DecimalString>;
  change: Record<'scheduled' | 'paid', Change>;
  months: Array<MonthlyFigures>;
  categories: Array<CategoryFigures>;
  kinds: Array<KindFigures>;
};

export type GetFinanceAlertsResponseData = Record<
  'reminders',
  FinanceSettings
> &
  Record<'overdue' | 'dueSoon', AlertGroup>;

export type FinanceNotificationKind = 'OVERDUE' | 'DUE_SOON';

export type FinanceNotificationMarkAction = 'READ' | 'DISMISS';

export type FinanceNotification = Record<'key' | 'notifiedOn', string> &
  Record<'kind', FinanceNotificationKind> &
  Record<'isRead', boolean> &
  Record<'expense', Expense>;

export type StatementSummary = {
  month: CalendarMonth;
  closingDate: CalendarDay;
  dueDate: CalendarDay;
  currency: string;
  status: CardStatementStatus;
  totalAmount: DecimalString;
  paidAmount: DecimalString;
  outstandingAmount: DecimalString;
  itemCount: number;
  openItemCount: number;
};

export type CardStatementsOverview = {
  card: CreditCard;
  statements: Array<StatementSummary>;
  selectedMonth: CalendarMonth;
  items: Array<Expense>;
};

export type CardStatementAlertSummary = {
  creditCardId: string;
  cardName: string;
  brand: CardBrand;
  lastFourDigits: string;
  dueDate: CalendarDay;
  month: CalendarMonth;
  status: 'OVERDUE' | 'DUE_SOON';
  currency: string;
  billCount: number;
  outstandingAmount: DecimalString;
};

export type GetCreditCardStatementsParams = ReferenceDayParams &
  Partial<Record<'month', CalendarMonth>>;

export type PayCardStatementRequestPayload = ReferenceDayParams & {
  currency?: string;
  paidOn?: CalendarDay;
  method?: PaymentMethod | null;
  notes?: string | null;
};

export type StatementCurrencyTotal = {
  currency: string;
  totalPaid: DecimalString;
  paidCount: number;
};

export type PayCardStatementResponseData = WithMessage & {
  month: CalendarMonth;
  paidCount: number;
  currency: string | null;
  totalPaid: DecimalString | null;
  totalsByCurrency: Array<StatementCurrencyTotal>;
  totals: Array<CurrencyAmount>;
};

export type IncomeDescription = {
  description: string;
  category: IncomeCategory;
  subcategory: string | null;
  account: string | null;
  notes: string | null;
};

export type IncomeReceipt = WithId &
  WithTimestamps & {
    incomeEntryId: string;
    amount: DecimalString;
    receivedOn: CalendarDay;
    notes: string | null;
    voidedAt: string | null;
  };

export type IncomeEntry = WithId &
  WithTimestamps &
  IncomeDescription & {
    amount: DecimalString;
    currency: string;
    expectedDate: CalendarDay;
    receivedAmount: DecimalString;
    outstandingAmount: DecimalString;
    receivedOn: CalendarDay | null;
    cancelledAt: string | null;
    kind: IncomeKind;
    status: IncomeStatus;
    recurringIncomeId: string | null;
    occurrenceDate: CalendarDay | null;
    isCustomized: boolean;
    receipts?: Array<IncomeReceipt>;
  };

export type RecurringIncome = WithId &
  WithTimestamps &
  IncomeDescription & {
    amount: DecimalString;
    isVariable: boolean;
    currency: string;
    frequency: RecurrenceFrequency;
    startDate: CalendarDay;
    endDate: CalendarDay | null;
    cancelledAt: string | null;
    status: RecurringIncomeStatus;
    monthlyEquivalent: DecimalString;
    nextExpectedDate: CalendarDay | null;
  };

export type IncomeFilters = PageParams & {
  status?: IncomeStatusFilter;
  kind?: IncomeKind;
  category?: IncomeCategory;
  currency?: string;
  expectedFrom?: CalendarDay;
  expectedTo?: CalendarDay;
  search?: string;
};

export type GetIncomesResponseData = Page<IncomeEntry>;

export type CreateIncomeRequestPayload = IncomeDescription &
  Record<'amount' | 'currency' | 'expectedDate', string>;

export type CreateIncomeResponseData = WithId & WithMessage;

export type UpdateIncomeRequestPayload = Partial<
  IncomeDescription &
    Record<'amount' | 'expectedDate', string> &
    Record<'cancelled', boolean>
>;

export type ReceiveIncomeRequestPayload = ReferenceDayParams & {
  amount?: string;
  receivedOn?: CalendarDay;
  notes?: string | null;
};

export type ReceiveIncomeResponseData = WithMessage &
  Record<'income', IncomeEntry>;

export type RecurringIncomeFilters = PageParams & {
  currency?: string;
  status?: RecurringIncomeStatus;
};

export type GetRecurringIncomesResponseData = Page<RecurringIncome>;

export type CreateRecurringIncomeRequestPayload = IncomeDescription &
  ReferenceDayParams &
  Record<'amount' | 'currency' | 'startDate', string> &
  Record<'isVariable', boolean> &
  Record<'frequency', RecurrenceFrequency> &
  Record<'endDate', string | null>;

export type UpdateRecurringIncomeRequestPayload = ReferenceDayParams &
  Partial<
    IncomeDescription &
      Record<'amount' | 'effectiveFrom', string> &
      Record<'isVariable', boolean> &
      Record<'endDate', string | null>
  >;

export type CancelRecurringIncomeRequestPayload = ReferenceDayParams &
  Partial<Record<'effectiveFrom', string>>;

export type CashFlowMonth = {
  month: CalendarMonth;
  plannedIncome: DecimalString;
  receivedIncome: DecimalString;
  plannedExpenses: DecimalString;
  paidExpenses: DecimalString;
  netPlanned: DecimalString;
  netRealized: DecimalString;
  savingsRate: DecimalString | null;
  cumulativeProjected: DecimalString;
};

export type CashFlowParams = ReferenceDayParams & {
  currency?: string;
  months?: number;
};

export type CashFlowOverdueCarryIn = {
  income: DecimalString;
  expenses: DecimalString;
  net: DecimalString;
};

export type GetCashFlowResponseData = {
  currency: string;
  currencies: Array<string>;
  today: CalendarDay;
  startsFromZero: true;
  overdueCarryIn: CashFlowOverdueCarryIn;
  months: Array<CashFlowMonth>;
  totals: {
    plannedIncome: DecimalString;
    receivedIncome: DecimalString;
    plannedExpenses: DecimalString;
    paidExpenses: DecimalString;
    netPlanned: DecimalString;
    savingsRate: DecimalString | null;
  };
};

export type CategoryBudget = WithId &
  WithTimestamps & {
    category: ExpenseCategory;
    currency: string;
    month: CalendarMonth;
    amount: DecimalString;
    rollover: boolean;
    rolloverNegative: boolean;
  };

export type EvaluatedBudget = CategoryBudget & {
  rolloverAmount: DecimalString;
  effectiveLimit: DecimalString;
  spent: DecimalString;
  paid: DecimalString;
  remaining: DecimalString;
  usagePercent: DecimalString;
  status: BudgetStatus;
};

export type BudgetAlert = {
  key: string;
  kind: 'BUDGET_WARNING' | 'BUDGET_REACHED' | 'BUDGET_EXCEEDED';
  category: ExpenseCategory;
  currency: string;
  month: CalendarMonth;
  effectiveLimit: DecimalString;
  spent: DecimalString;
  usagePercent: DecimalString;
};

export type BudgetsParams = ReferenceDayParams & {
  month?: CalendarMonth;
  currency?: string;
};

export type GetBudgetsResponseData = {
  month: CalendarMonth;
  currency: string | null;
  currencies: Array<string>;
  budgets: Array<EvaluatedBudget>;
  alerts: Array<BudgetAlert>;
  totals: {
    limit: DecimalString;
    spent: DecimalString;
    remaining: DecimalString;
  };
};

export type UpsertBudgetRequestPayload = {
  category: ExpenseCategory;
  currency: string;
  month: CalendarMonth;
  amount: string;
  rollover: boolean;
  rolloverNegative?: boolean;
};

export type UpsertBudgetResponseData = WithMessage &
  Record<'budget', CategoryBudget>;

export type CopyBudgetsRequestPayload = {
  fromMonth: CalendarMonth;
  toMonth: CalendarMonth;
  currency?: string;
};

export type CopyBudgetsResponseData = WithMessage &
  Record<'copiedCount', number>;

export type GetFinanceNotificationsResponseData = Record<
  'notifications',
  Array<FinanceNotification>
> &
  Record<'unreadCount' | 'total', number> & {
    overdueCount?: number;
    budgetAlerts?: Array<BudgetAlert>;
    statementSummaries?: Array<CardStatementAlertSummary>;
  };

export type MarkFinanceNotificationsRequestPayload = ReferenceDayParams &
  Record<'action', FinanceNotificationMarkAction> &
  Partial<Record<'keys', Array<string>>>;

export type MarkFinanceNotificationsResponseData =
  GetFinanceNotificationsResponseData;

export type GetFinanceSettingsResponseData = FinanceSettings;

export type UpdateFinanceSettingsRequestPayload = FinanceSettings;

export type UpdateFinanceSettingsResponseData = WithMessage &
  Record<'settings', FinanceSettings>;

export type GetCreditCardsResponseData = Array<CreditCard>;

export type CreateCreditCardRequestPayload = CreditCardFields;

export type CreateCreditCardResponseData = WithId & WithMessage;

export type UpdateCreditCardRequestPayload = Partial<CreditCardFields>;

export type UpdateCreditCardResponseData = WithMessage &
  Record<'movedBills', number>;

export type DeleteCreditCardResponseData = WithMessage;
