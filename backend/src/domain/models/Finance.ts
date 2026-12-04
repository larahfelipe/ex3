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

export type FinanceRecordType =
  | 'EXPENSE'
  | 'INSTALLMENT_PLAN'
  | 'RECURRING_EXPENSE'
  | 'INCOME_ENTRY'
  | 'RECURRING_INCOME';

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

export type CalendarDay = string;

export type CalendarMonth = string;

export type CreditCardCycle = Record<'closingDay' | 'dueDay', number>;

export type CreditCardSummary = CreditCardCycle & {
  id: string;
  name: string;
  lastFourDigits: string;
  brand: CardBrand;
  deletedAt: Date | null;
};

export type CreditCard = Omit<CreditCardSummary, 'deletedAt'> & {
  creditLimit: string | null;
  currency: string;
  unpaidBillCount: number;
  committedLimit: string;
  availableLimit: string | null;
  limitUsageRatio: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type IncomeReceipt = {
  id: string;
  incomeEntryId: string;
  amount: string;
  receivedOn: CalendarDay;
  notes: string | null;
  voidedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type IncomeEntry = {
  id: string;
  description: string;
  category: IncomeCategory;
  subcategory: string | null;
  amount: string;
  currency: string;
  expectedDate: CalendarDay;
  receivedAmount: string;
  outstandingAmount: string;
  receivedOn: CalendarDay | null;
  account: string | null;
  notes: string | null;
  cancelledAt: Date | null;
  kind: IncomeKind;
  status: IncomeStatus;
  recurringIncomeId: string | null;
  occurrenceDate: CalendarDay | null;
  isCustomized: boolean;
  receipts?: Array<IncomeReceipt>;
  createdAt: Date;
  updatedAt: Date;
};

export type RecurringIncome = {
  id: string;
  description: string;
  category: IncomeCategory;
  subcategory: string | null;
  amount: string;
  isVariable: boolean;
  currency: string;
  frequency: RecurrenceFrequency;
  startDate: CalendarDay;
  endDate: CalendarDay | null;
  account: string | null;
  notes: string | null;
  cancelledAt: Date | null;
  status: RecurringIncomeStatus;
  monthlyEquivalent: string;
  nextExpectedDate: CalendarDay | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CategoryBudget = {
  id: string;
  category: ExpenseCategory;
  currency: string;
  month: CalendarMonth;
  amount: string;
  rollover: boolean;
  rolloverNegative: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type Expense = {
  id: string;
  description: string;
  category: ExpenseCategory;
  subcategory: string | null;
  amount: string;
  currency: string;
  entryDate: CalendarDay;
  dueDate: CalendarDay;
  paymentMethod: PaymentMethod | null;
  account: string | null;
  notes: string | null;
  settledAmount: string;
  outstandingAmount: string;
  settledOn: CalendarDay | null;
  cancelledAt: Date | null;
  kind: ExpenseKind;
  status: ExpenseStatus;
  installmentPlanId: string | null;
  installmentNumber: number | null;
  installmentCount: number | null;
  recurringExpenseId: string | null;
  occurrenceDate: CalendarDay | null;
  isCustomized: boolean;
  originalDueDate: CalendarDay | null;
  creditCardId: string | null;
  creditCard: CreditCardSummary | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ExpensePayment = {
  id: string;
  expenseId: string;
  amount: string;
  discount: string;
  fees: string;
  paidOn: CalendarDay;
  method: PaymentMethod | null;
  notes: string | null;
  voidedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type FinanceEvent = {
  id: string;
  recordType: FinanceRecordType;
  recordId: string;
  type: FinanceEventType;
  changes: Record<string, unknown>;
  createdAt: Date;
};

export type ExpenseDescription = Pick<
  Expense,
  | 'description'
  | 'category'
  | 'subcategory'
  | 'paymentMethod'
  | 'account'
  | 'notes'
>;

export type InstallmentPlan = ExpenseDescription & {
  id: string;
  currency: string;
  frequency: RecurrenceFrequency;
  principalAmount: string | null;
  entryDate: CalendarDay;
  cancelledAt: Date | null;
  status: InstallmentPlanStatus;
  installmentCount: number;
  totalAmount: string;
  settledAmount: string;
  outstandingAmount: string;
  financingCost: string | null;
  paidInstallments: number;
  remainingInstallments: number;
  nextDueDate: CalendarDay | null;
  nextInstallmentNumber: number | null;
  firstDueDate: CalendarDay | null;
  lastDueDate: CalendarDay | null;
  creditCardId: string | null;
  creditCard: CreditCardSummary | null;
  createdAt: Date;
  updatedAt: Date;
};

export type RecurringExpense = ExpenseDescription & {
  id: string;
  amount: string;
  isVariable: boolean;
  currency: string;
  frequency: RecurrenceFrequency;
  startDate: CalendarDay;
  endDate: CalendarDay | null;
  cancelledAt: Date | null;
  status: RecurringExpenseStatus;
  monthlyEquivalent: string;
  nextDueDate: CalendarDay | null;
  creditCardId: string | null;
  creditCard: CreditCardSummary | null;
  createdAt: Date;
  updatedAt: Date;
};
