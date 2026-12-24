import { addMonths, formatCalendarMonth, startOfMonth } from './CalendarDay';
import {
  decimalOf,
  ratioOf,
  sumOf,
  ZERO,
  type DecimalInput
} from './FinanceMoney';
import type { CalendarMonth, IncomeCategory, IncomeStatus } from './models';

export type IncomeSettlementRow = {
  amount: string;
  receivedAmount: string;
  expectedDate: Date;
  receivedOn: Date | null;
  cancelledAt: Date | null;
};

export type CashFlowIncomeRow = IncomeSettlementRow &
  Record<'category', IncomeCategory>;

const OUTSIDE_EARNED_INCOME: ReadonlySet<IncomeCategory> = new Set([
  'INVESTMENT_WITHDRAWAL',
  'REFUND'
]);

const savingsRateOf = (
  netPlanned: DecimalInput,
  incomes: ReadonlyArray<CashFlowIncomeRow>
) => {
  const amountsOf = (category: IncomeCategory) =>
    sumOf(
      incomes
        .filter((row) => row.category === category)
        .map((row) => row.amount)
    );
  const earnedIncome = sumOf(
    incomes
      .filter((row) => !OUTSIDE_EARNED_INCOME.has(row.category))
      .map((row) => row.amount)
  );

  return earnedIncome.isZero()
    ? null
    : ratioOf(
        decimalOf(netPlanned).sub(amountsOf('INVESTMENT_WITHDRAWAL')),
        earnedIncome
      );
};

export type SettlingIncomeReceipt = {
  amount: DecimalInput;
  receivedOn: Date;
  voidedAt: Date | null;
};

export type IncomeReceiptSettlement =
  | {
      outcome: 'settled';
      receivedAmount: string;
      outstandingAmount: string;
      receivedOn: Date | null;
    }
  | { outcome: 'over-received' };

export type CashFlowReceiptRow = {
  amount: string;
  receivedOn: Date;
};

export type CashFlowExpenseRow = {
  amount: string;
  settledAmount: string;
  dueDate: Date;
  cancelledAt: Date | null;
};

export type CashFlowPaymentRow = {
  amount: string;
  fees: string;
  paidOn: Date;
};

export type CashFlowOverdueCarryIn = {
  income: string;
  expenses: string;
  net: string;
};

export type CashFlowMonth = {
  month: CalendarMonth;
  plannedIncome: string;
  receivedIncome: string;
  plannedExpenses: string;
  paidExpenses: string;
  netPlanned: string;
  netRealized: string;
  savingsRate: string | null;
  cumulativeProjected: string;
};

export type CashFlowProjection = {
  currency: string;
  today: string;
  startsFromZero: true;
  overdueCarryIn: CashFlowOverdueCarryIn;
  months: Array<CashFlowMonth>;
  totals: {
    plannedIncome: string;
    receivedIncome: string;
    plannedExpenses: string;
    paidExpenses: string;
    netPlanned: string;
    savingsRate: string | null;
  };
};

export const incomeOutstandingOf = (
  amount: string,
  receivedAmount: string
): string => {
  const diff = decimalOf(amount).sub(decimalOf(receivedAmount));

  return diff.gt(ZERO) ? diff.toFixed() : '0';
};

export const settleIncomeReceipts = (
  amount: DecimalInput,
  receipts: ReadonlyArray<SettlingIncomeReceipt>
): IncomeReceiptSettlement => {
  const active = receipts.filter(({ voidedAt }) => voidedAt === null);
  const expected = decimalOf(amount);
  const received = sumOf(active.map((receipt) => receipt.amount));

  if (received.gt(expected)) return { outcome: 'over-received' };

  const latestReceivedOn = active.reduce<Date | null>(
    (latest, { receivedOn }) =>
      latest === null || receivedOn.getTime() > latest.getTime()
        ? receivedOn
        : latest,
    null
  );

  return {
    outcome: 'settled',
    receivedAmount: received.toFixed(),
    outstandingAmount: expected.sub(received).toFixed(),
    receivedOn: latestReceivedOn
  };
};

export const incomeStatusOf = (
  row: IncomeSettlementRow,
  today: Date
): IncomeStatus => {
  if (row.cancelledAt !== null) return 'CANCELLED';

  if (decimalOf(row.receivedAmount).gte(decimalOf(row.amount)))
    return 'RECEIVED';

  return row.expectedDate.getTime() < today.getTime() ? 'OVERDUE' : 'EXPECTED';
};

export const projectCashFlow = (params: {
  currency: string;
  today: Date;
  todayFormatted: string;
  monthCount: number;
  incomes: ReadonlyArray<CashFlowIncomeRow>;
  receipts: ReadonlyArray<CashFlowReceiptRow>;
  expenses: ReadonlyArray<CashFlowExpenseRow>;
  payments: ReadonlyArray<CashFlowPaymentRow>;
}): CashFlowProjection => {
  const {
    currency,
    today,
    todayFormatted,
    monthCount,
    incomes,
    receipts,
    expenses,
    payments
  } = params;
  const firstMonth = startOfMonth(today);
  const firstMonthKey = formatCalendarMonth(firstMonth);
  const monthKeys = Array.from({ length: monthCount }, (_, index) =>
    formatCalendarMonth(addMonths(firstMonth, index))
  );
  const activeIncomes = incomes.filter((row) => row.cancelledAt === null);
  const activeExpenses = expenses.filter((row) => row.cancelledAt === null);

  const overdueIncome = sumOf(
    activeIncomes
      .filter((row) => formatCalendarMonth(row.expectedDate) < firstMonthKey)
      .map((row) => incomeOutstandingOf(row.amount, row.receivedAmount))
  );
  const overdueExpenses = sumOf(
    activeExpenses
      .filter((row) => formatCalendarMonth(row.dueDate) < firstMonthKey)
      .map((row) => {
        const outstanding = decimalOf(row.amount).sub(
          decimalOf(row.settledAmount)
        );

        return outstanding.gt(ZERO) ? outstanding : ZERO;
      })
  );
  const netOverdue = overdueIncome.sub(overdueExpenses);

  const incomesByMonth = Map.groupBy(activeIncomes, (row) =>
    formatCalendarMonth(row.expectedDate)
  );
  const receiptsByMonth = Map.groupBy(receipts, (row) =>
    formatCalendarMonth(row.receivedOn)
  );
  const expensesByMonth = Map.groupBy(activeExpenses, (row) =>
    formatCalendarMonth(row.dueDate)
  );
  const paymentsByMonth = Map.groupBy(payments, (row) =>
    formatCalendarMonth(row.paidOn)
  );

  let cumulative = netOverdue;
  const months: Array<CashFlowMonth> = monthKeys.map((month) => {
    const monthIncomes = incomesByMonth.get(month) ?? [];
    const plannedIncome = sumOf(monthIncomes.map((row) => row.amount));
    const receivedIncome = sumOf(
      (receiptsByMonth.get(month) ?? []).map((row) => row.amount)
    );
    const plannedExpenses = sumOf(
      (expensesByMonth.get(month) ?? []).map((row) => row.amount)
    );
    const paidExpenses = sumOf(
      (paymentsByMonth.get(month) ?? []).map((row) =>
        decimalOf(row.amount).add(row.fees)
      )
    );

    const netPlanned = plannedIncome.sub(plannedExpenses);
    const netRealized = receivedIncome.sub(paidExpenses);

    cumulative = cumulative.add(netPlanned);

    const savingsRate = savingsRateOf(netPlanned, monthIncomes);

    return {
      month,
      plannedIncome: plannedIncome.toFixed(),
      receivedIncome: receivedIncome.toFixed(),
      plannedExpenses: plannedExpenses.toFixed(),
      paidExpenses: paidExpenses.toFixed(),
      netPlanned: netPlanned.toFixed(),
      netRealized: netRealized.toFixed(),
      savingsRate,
      cumulativeProjected: cumulative.toFixed()
    };
  });

  const totalPlannedIncome = sumOf(months.map((m) => m.plannedIncome));
  const totalReceivedIncome = sumOf(months.map((m) => m.receivedIncome));
  const totalPlannedExpenses = sumOf(months.map((m) => m.plannedExpenses));
  const totalPaidExpenses = sumOf(months.map((m) => m.paidExpenses));
  const totalNetPlanned = totalPlannedIncome.sub(totalPlannedExpenses);
  const windowIncomes = monthKeys.flatMap(
    (month) => incomesByMonth.get(month) ?? []
  );

  return {
    currency,
    today: todayFormatted,
    startsFromZero: true,
    overdueCarryIn: {
      income: overdueIncome.toFixed(),
      expenses: overdueExpenses.toFixed(),
      net: netOverdue.toFixed()
    },
    months,
    totals: {
      plannedIncome: totalPlannedIncome.toFixed(),
      receivedIncome: totalReceivedIncome.toFixed(),
      plannedExpenses: totalPlannedExpenses.toFixed(),
      paidExpenses: totalPaidExpenses.toFixed(),
      netPlanned: totalNetPlanned.toFixed(),
      savingsRate: savingsRateOf(totalNetPlanned, windowIncomes)
    }
  };
};
