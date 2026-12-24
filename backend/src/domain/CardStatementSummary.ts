import {
  addMonths,
  formatCalendarDay,
  formatCalendarMonth,
  parseCalendarDay,
  parseCalendarMonth
} from './CalendarDay';
import { decimalOf, ratioOf, sumOf, ZERO } from './FinanceMoney';
import type {
  CalendarDay,
  CalendarMonth,
  CardBrand,
  CardStatementStatus,
  CreditCardCycle,
  Expense
} from './models';

export type StatementSummary = {
  month: CalendarMonth;
  closingDate: CalendarDay;
  dueDate: CalendarDay;
  currency: string;
  status: CardStatementStatus;
  totalAmount: string;
  paidAmount: string;
  outstandingAmount: string;
  itemCount: number;
  openItemCount: number;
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
  outstandingAmount: string;
};

export const statementDatesForMonth = (
  { closingDay, dueDay }: CreditCardCycle,
  month: CalendarMonth
): Record<'closingDate' | 'dueDate', Date> => {
  const dueMonthStart = parseCalendarMonth(month) as Date;
  const closesMonthBefore = closingDay > dueDay;

  return {
    closingDate: addMonths(
      dueMonthStart,
      closesMonthBefore ? -1 : 0,
      closingDay
    ),
    dueDate: addMonths(dueMonthStart, 0, dueDay)
  };
};

export type StatementExpenseInput = Pick<
  Expense,
  | 'cancelledAt'
  | 'dueDate'
  | 'currency'
  | 'amount'
  | 'settledAmount'
  | 'outstandingAmount'
  | 'status'
>;

export const summarizeCardStatements = (params: {
  cycle: CreditCardCycle;
  expenses: ReadonlyArray<StatementExpenseInput>;
  today: Date;
}): Array<StatementSummary> => {
  const { cycle, expenses, today } = params;
  const active = expenses.filter(({ cancelledAt }) => cancelledAt === null);
  const grouped = Map.groupBy(
    active,
    ({ dueDate, currency }) => `${dueDate.slice(0, 7)}:${currency}`
  );

  return [...grouped]
    .map(([key, items]) => {
      const [month, currency] = key.split(':');
      const { closingDate, dueDate } = statementDatesForMonth(cycle, month);
      const totalAmount = sumOf(items.map(({ amount }) => amount));
      const paidAmount = sumOf(items.map(({ settledAmount }) => settledAmount));
      const outstandingAmount = sumOf(
        items.map(({ outstandingAmount: owed }) => owed)
      );
      const openItems = items.filter(
        ({ status }) => status === 'PENDING' || status === 'OVERDUE'
      );

      let status: CardStatementStatus = 'OPEN';

      if (outstandingAmount.isZero()) status = 'PAID';
      else if (dueDate.getTime() < today.getTime()) status = 'OVERDUE';
      else if (closingDate.getTime() <= today.getTime()) status = 'CLOSED';

      return {
        month,
        closingDate: formatCalendarDay(closingDate),
        dueDate: formatCalendarDay(dueDate),
        currency,
        status,
        totalAmount: totalAmount.toFixed(),
        paidAmount: paidAmount.toFixed(),
        outstandingAmount: outstandingAmount.toFixed(),
        itemCount: items.length,
        openItemCount: openItems.length
      };
    })
    .toSorted(
      (left, right) =>
        right.month.localeCompare(left.month) ||
        left.currency.localeCompare(right.currency)
    );
};

export type StatementCurrencyTotal = {
  currency: string;
  totalPaid: string;
  paidCount: number;
};

export const cardLimitUsageOf = (
  creditLimit: string | null,
  openExpenses: ReadonlyArray<Pick<Expense, 'outstandingAmount' | 'currency'>>,
  cardCurrency: string
) => {
  const committed = sumOf(
    openExpenses
      .filter(({ currency }) => currency === cardCurrency)
      .map(({ outstandingAmount }) => outstandingAmount)
  );
  const limit = creditLimit === null ? null : decimalOf(creditLimit);
  const available =
    limit === null
      ? null
      : limit.sub(committed).gt(ZERO)
        ? limit.sub(committed).toFixed()
        : '0';
  const limitUsageRatio =
    limit === null
      ? null
      : limit.isZero()
        ? '0'
        : (ratioOf(committed, limit) ?? '0');

  return {
    committedLimit: committed.toFixed(),
    availableLimit: available,
    limitUsageRatio
  };
};

export const summarizeStatementPayments = (
  payments: ReadonlyArray<Record<'currency' | 'amount', string>>
): {
  paidCount: number;
  currency: string | null;
  totalPaid: string | null;
  totalsByCurrency: Array<StatementCurrencyTotal>;
} => {
  const grouped = Map.groupBy(payments, ({ currency }) => currency);
  const totalsByCurrency = [...grouped]
    .map(([currency, items]) => ({
      currency,
      totalPaid: sumOf(items.map(({ amount }) => amount)).toFixed(),
      paidCount: items.length
    }))
    .toSorted((left, right) => left.currency.localeCompare(right.currency));
  const single = totalsByCurrency.length === 1 ? totalsByCurrency[0] : null;

  return {
    paidCount: payments.length,
    currency: single?.currency ?? null,
    totalPaid: single?.totalPaid ?? null,
    totalsByCurrency
  };
};

export const groupStatementAlerts = (
  expenses: ReadonlyArray<Expense>,
  today: Date
): Array<CardStatementAlertSummary> => {
  const cardBills = expenses.filter(
    (
      expense
    ): expense is Expense & {
      creditCard: NonNullable<Expense['creditCard']>;
    } =>
      expense.creditCard !== null &&
      (expense.status === 'OVERDUE' || expense.status === 'PENDING')
  );
  const grouped = Map.groupBy(
    cardBills,
    ({ creditCard, dueDate, currency }) =>
      `${creditCard.id}:${dueDate}:${currency}`
  );

  return [...grouped]
    .map(([, items]) => {
      const [{ creditCard, dueDate, currency }] = items;
      const due = parseCalendarDay(dueDate) ?? today;
      const status: 'OVERDUE' | 'DUE_SOON' =
        due.getTime() < today.getTime() ? 'OVERDUE' : 'DUE_SOON';

      return {
        creditCardId: creditCard.id,
        cardName: creditCard.name,
        brand: creditCard.brand,
        lastFourDigits: creditCard.lastFourDigits,
        dueDate,
        month: formatCalendarMonth(due),
        status,
        currency,
        billCount: items.length,
        outstandingAmount: sumOf(
          items.map(({ outstandingAmount }) => outstandingAmount)
        ).toFixed()
      };
    })
    .toSorted((left, right) => left.dueDate.localeCompare(right.dueDate));
};
