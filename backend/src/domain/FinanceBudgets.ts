import {
  addMonths,
  formatCalendarMonth,
  parseCalendarMonth
} from './CalendarDay';
import {
  decimalOf,
  ratioOf,
  sumOf,
  ZERO,
  type FinanceDecimal
} from './FinanceMoney';
import type {
  BudgetStatus,
  CalendarMonth,
  CategoryBudget,
  ExpenseCategory
} from './models';

export const BUDGET_WARNING_THRESHOLD = decimalOf('0.8');

export type BudgetExpenseRow = {
  category: ExpenseCategory;
  currency: string;
  amount: string;
  settledAmount: string;
  cancelledAt: Date | null;
};

export type BudgetAttributionRow = {
  creditCardId: string | null;
  installmentPlanId: string | null;
  entryDate: Date;
  originalDueDate: Date | null;
  dueDate: Date;
};

export type BudgetHistoryMonth = {
  month: CalendarMonth;
  budgets: ReadonlyArray<CategoryBudget>;
  expenses: ReadonlyArray<BudgetExpenseRow>;
};

export type EvaluatedBudget = CategoryBudget & {
  rolloverAmount: string;
  effectiveLimit: string;
  spent: string;
  paid: string;
  remaining: string;
  usagePercent: string;
  status: BudgetStatus;
};

export type BudgetAlert = {
  key: string;
  kind: 'BUDGET_WARNING' | 'BUDGET_REACHED' | 'BUDGET_EXCEEDED';
  category: ExpenseCategory;
  currency: string;
  month: CalendarMonth;
  effectiveLimit: string;
  spent: string;
  usagePercent: string;
};

const ALERT_META = {
  WARNING: { kind: 'BUDGET_WARNING', prefix: 'budget-warning' },
  REACHED: { kind: 'BUDGET_REACHED', prefix: 'budget-reached' },
  EXCEEDED: { kind: 'BUDGET_EXCEEDED', prefix: 'budget-exceeded' }
} as const;

export const budgetAttributionDateOf = (row: BudgetAttributionRow): Date => {
  if (row.creditCardId === null) return row.dueDate;
  if (row.installmentPlanId !== null && row.originalDueDate !== null)
    return row.originalDueDate;

  return row.entryDate;
};

const budgetKeyOf = (category: ExpenseCategory, currency: string) =>
  `${category}:${currency}`;

const previousCalendarMonth = (month: CalendarMonth): CalendarMonth =>
  formatCalendarMonth(addMonths(parseCalendarMonth(month) as Date, -1));

const applyRollover = (
  budget: Pick<CategoryBudget, 'rollover' | 'rolloverNegative'>,
  carry: FinanceDecimal
): FinanceDecimal => {
  if (!budget.rollover) return ZERO;
  if (budget.rolloverNegative) return carry;

  return carry.gt(ZERO) ? carry : ZERO;
};

const statusOf = (
  spent: FinanceDecimal,
  effectiveLimit: FinanceDecimal,
  usage: FinanceDecimal
): BudgetStatus => {
  if (spent.gt(effectiveLimit)) return 'EXCEEDED';
  if (effectiveLimit.isZero() || spent.eq(effectiveLimit)) return 'REACHED';
  if (usage.gte(BUDGET_WARNING_THRESHOLD)) return 'WARNING';

  return 'OK';
};

type IndexedHistoryMonth = {
  budgetByKey: Map<string, CategoryBudget>;
  spentByKey: Map<string, FinanceDecimal>;
};

const indexExpensesByKey = (
  expenses: ReadonlyArray<BudgetExpenseRow>
): Map<string, Array<BudgetExpenseRow>> =>
  Map.groupBy(
    expenses.filter(({ cancelledAt }) => cancelledAt === null),
    ({ category, currency }) => budgetKeyOf(category, currency)
  );

const buildHistoryIndex = (params: {
  history?: ReadonlyArray<BudgetHistoryMonth>;
  previousBudgets: ReadonlyArray<CategoryBudget>;
  previousExpenses: ReadonlyArray<BudgetExpenseRow>;
}): Map<CalendarMonth, IndexedHistoryMonth> => {
  const { history, previousBudgets, previousExpenses } = params;
  const entries: ReadonlyArray<BudgetHistoryMonth> =
    history ??
    (previousBudgets.length > 0
      ? [
          {
            month: previousBudgets[0].month,
            budgets: previousBudgets,
            expenses: previousExpenses
          }
        ]
      : []);

  const index = new Map<CalendarMonth, IndexedHistoryMonth>();

  for (const entry of entries) {
    const budgetByKey = new Map(
      entry.budgets.map((budget) => [
        budgetKeyOf(budget.category, budget.currency),
        budget
      ])
    );
    const groupedExpenses = indexExpensesByKey(entry.expenses);
    const spentByKey = new Map(
      [...groupedExpenses].map(([key, rows]) => [
        key,
        sumOf(rows.map(({ amount }) => amount))
      ])
    );

    index.set(entry.month, { budgetByKey, spentByKey });
  }

  return index;
};

export const evaluateCategoryBudgets = (params: {
  budgets: ReadonlyArray<CategoryBudget>;
  currentExpenses: ReadonlyArray<BudgetExpenseRow>;
  history?: ReadonlyArray<BudgetHistoryMonth>;
  previousBudgets?: ReadonlyArray<CategoryBudget>;
  previousExpenses?: ReadonlyArray<BudgetExpenseRow>;
}): Array<EvaluatedBudget> => {
  const {
    budgets,
    currentExpenses,
    history,
    previousBudgets = [],
    previousExpenses = []
  } = params;
  const currentByKey = indexExpensesByKey(currentExpenses);
  const historyByMonth = buildHistoryIndex({
    history,
    previousBudgets,
    previousExpenses
  });

  return budgets.map((budget) => {
    const key = budgetKeyOf(budget.category, budget.currency);
    const matchingCurrent = currentByKey.get(key) ?? [];
    const spent = sumOf(matchingCurrent.map(({ amount }) => amount));
    const paid = sumOf(
      matchingCurrent.map(({ settledAmount }) => settledAmount)
    );

    let rolloverAmount = ZERO;

    if (budget.rollover) {
      const chain: Array<{ budget: CategoryBudget; spent: FinanceDecimal }> =
        [];
      let cursor = previousCalendarMonth(budget.month);

      while (true) {
        const entry = historyByMonth.get(cursor);
        const priorBudget = entry?.budgetByKey.get(key);

        if (priorBudget === undefined) break;

        chain.push({
          budget: priorBudget,
          spent: entry?.spentByKey.get(key) ?? ZERO
        });

        if (!priorBudget.rollover) break;

        cursor = previousCalendarMonth(cursor);
      }

      chain.reverse();

      let carry = ZERO;

      for (const step of chain) {
        const stepRollover = applyRollover(step.budget, carry);
        const rawStepLimit = decimalOf(step.budget.amount).add(stepRollover);
        const stepEffectiveLimit = rawStepLimit.gt(ZERO) ? rawStepLimit : ZERO;

        carry = stepEffectiveLimit.sub(step.spent);
      }

      rolloverAmount = applyRollover(budget, carry);
    }

    const rawEffectiveLimit = decimalOf(budget.amount).add(rolloverAmount);
    const effectiveLimit = rawEffectiveLimit.gt(ZERO)
      ? rawEffectiveLimit
      : ZERO;
    const remaining = effectiveLimit.sub(spent);
    const usage = effectiveLimit.isZero()
      ? decimalOf('1')
      : decimalOf(ratioOf(spent, effectiveLimit) ?? '0');

    return {
      ...budget,
      rolloverAmount: rolloverAmount.toFixed(),
      effectiveLimit: effectiveLimit.toFixed(),
      spent: spent.toFixed(),
      paid: paid.toFixed(),
      remaining: remaining.toFixed(),
      usagePercent: usage.toFixed(),
      status: statusOf(spent, effectiveLimit, usage)
    };
  });
};

export const budgetAlertsOf = (
  evaluated: ReadonlyArray<EvaluatedBudget>
): Array<BudgetAlert> =>
  evaluated.flatMap((budget) => {
    if (budget.status === 'OK') return [];

    const { kind, prefix } = ALERT_META[budget.status];

    return [
      {
        key: `${prefix}:${budget.category}:${budget.currency}:${budget.month}`,
        kind,
        category: budget.category,
        currency: budget.currency,
        month: budget.month,
        effectiveLimit: budget.effectiveLimit,
        spent: budget.spent,
        usagePercent: budget.usagePercent
      }
    ];
  });
