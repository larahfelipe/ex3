import type {
  CategoryBudget as CategoryBudgetRow,
  Prisma
} from '@prisma/client';

import { FinanceLimits } from '@/config/Constants';
import {
  addMonths,
  endOfMonth,
  formatCalendarMonth,
  parseCalendarMonth
} from '@/domain/CalendarDay';
import {
  budgetAttributionDateOf,
  type BudgetExpenseRow,
  type BudgetHistoryMonth
} from '@/domain/FinanceBudgets';
import type {
  CalendarMonth,
  CategoryBudget,
  ExpenseCategory
} from '@/domain/models';

import { PrismaClient } from './PrismaClient';

const MAX_ROLLOVER_LOOKBACK_MONTHS = FinanceLimits.REPORT_MAX_MONTHS;

const toCategoryBudget = (row: CategoryBudgetRow): CategoryBudget => ({
  id: row.id,
  category: row.category,
  currency: row.currency,
  month: row.month,
  amount: row.amount.toFixed(),
  rollover: row.rollover,
  rolloverNegative: row.rolloverNegative,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt
});

const expenseAttributionWhere = (
  start: Date,
  end: Date
): Prisma.ExpenseWhereInput => ({
  OR: [
    {
      creditCardId: { not: null },
      installmentPlanId: null,
      entryDate: { gte: start, lte: end }
    },
    {
      creditCardId: { not: null },
      installmentPlanId: { not: null },
      originalDueDate: { gte: start, lte: end }
    },
    {
      creditCardId: null,
      dueDate: { gte: start, lte: end }
    }
  ]
});

const previousCalendarMonth = (month: CalendarMonth): CalendarMonth =>
  formatCalendarMonth(addMonths(parseCalendarMonth(month) as Date, -1));

export type BudgetEvaluationInputs = {
  budgets: Array<CategoryBudget>;
  currentExpenses: Array<BudgetExpenseRow>;
  history: Array<BudgetHistoryMonth>;
};

export class CategoryBudgetRepository {
  private static INSTANCE: CategoryBudgetRepository;
  private prismaClient: PrismaClient;

  private constructor() {
    this.prismaClient = PrismaClient.getInstance();
  }

  static getInstance() {
    if (!CategoryBudgetRepository.INSTANCE)
      CategoryBudgetRepository.INSTANCE = new CategoryBudgetRepository();

    return CategoryBudgetRepository.INSTANCE;
  }

  async getEvaluationInputs(params: {
    userId: string;
    month: CalendarMonth;
    currency?: string;
  }): Promise<BudgetEvaluationInputs> {
    const { userId, month, currency } = params;
    const targetMonthStart = parseCalendarMonth(month) as Date;

    const currentRows = await this.prismaClient.categoryBudget.findMany({
      where: {
        userId,
        month,
        ...(currency !== undefined && { currency })
      },
      orderBy: [{ currency: 'asc' }, { category: 'asc' }]
    });

    if (currentRows.length === 0)
      return { budgets: [], currentExpenses: [], history: [] };

    const budgets = currentRows.map(toCategoryBudget);
    const hasRollover = budgets.some(({ rollover }) => rollover);

    let priorBudgetsByMonth = new Map<CalendarMonth, Array<CategoryBudget>>();
    const neededMonths = new Set<CalendarMonth>();

    if (hasRollover) {
      const earliestLookbackMonth = formatCalendarMonth(
        addMonths(targetMonthStart, -MAX_ROLLOVER_LOOKBACK_MONTHS)
      );
      const priorRows = await this.prismaClient.categoryBudget.findMany({
        where: {
          userId,
          month: { gte: earliestLookbackMonth, lt: month },
          ...(currency !== undefined && { currency })
        },
        orderBy: [{ month: 'asc' }, { currency: 'asc' }, { category: 'asc' }]
      });

      priorBudgetsByMonth = Map.groupBy(
        priorRows.map(toCategoryBudget),
        (row) => row.month
      );
      const priorLookupByMonth = new Map(
        [...priorBudgetsByMonth].map(([m, monthBudgets]) => [
          m,
          new Map(
            monthBudgets.map((row) => [`${row.category}:${row.currency}`, row])
          )
        ])
      );

      for (const budget of budgets) {
        if (!budget.rollover) continue;

        const key = `${budget.category}:${budget.currency}`;
        let cursor = previousCalendarMonth(month);

        while (true) {
          const priorBudget = priorLookupByMonth.get(cursor)?.get(key);

          if (priorBudget === undefined) break;

          neededMonths.add(cursor);

          if (!priorBudget.rollover) break;

          cursor = previousCalendarMonth(cursor);
        }
      }
    }

    const sortedNeededMonths = [...neededMonths].toSorted();
    const earliestMonth = sortedNeededMonths[0] ?? month;
    const rangeStart = parseCalendarMonth(earliestMonth) as Date;
    const rangeEnd = endOfMonth(targetMonthStart);

    const expenseRows = await this.prismaClient.expense.findMany({
      where: {
        userId,
        cancelledAt: null,
        ...(currency !== undefined && { currency }),
        ...expenseAttributionWhere(rangeStart, rangeEnd)
      },
      select: {
        category: true,
        currency: true,
        amount: true,
        settledAmount: true,
        cancelledAt: true,
        creditCardId: true,
        installmentPlanId: true,
        entryDate: true,
        originalDueDate: true,
        dueDate: true
      }
    });

    const expensesByMonth = Map.groupBy(expenseRows, (row) =>
      formatCalendarMonth(budgetAttributionDateOf(row))
    );
    const toExpenseRows = (
      rows: ReadonlyArray<(typeof expenseRows)[number]> | undefined
    ): Array<BudgetExpenseRow> =>
      (rows ?? []).map((row) => ({
        category: row.category,
        currency: row.currency,
        amount: row.amount.toFixed(),
        settledAmount: row.settledAmount.toFixed(),
        cancelledAt: row.cancelledAt
      }));

    return {
      budgets,
      currentExpenses: toExpenseRows(expensesByMonth.get(month)),
      history: sortedNeededMonths.map((historyMonth) => ({
        month: historyMonth,
        budgets: priorBudgetsByMonth.get(historyMonth) ?? [],
        expenses: toExpenseRows(expensesByMonth.get(historyMonth))
      }))
    };
  }

  async getCurrencies(userId: string): Promise<Array<string>> {
    const [budgets, expenses] = await Promise.all([
      this.prismaClient.categoryBudget.findMany({
        where: { userId },
        distinct: ['currency'],
        select: { currency: true }
      }),
      this.prismaClient.expense.findMany({
        where: { userId },
        distinct: ['currency'],
        select: { currency: true }
      })
    ]);

    return [
      ...new Set([...budgets, ...expenses].map(({ currency }) => currency))
    ].toSorted();
  }

  async upsert(params: {
    userId: string;
    category: ExpenseCategory;
    currency: string;
    month: CalendarMonth;
    amount: string;
    rollover: boolean;
    rolloverNegative: boolean;
  }): Promise<CategoryBudget> {
    const {
      userId,
      category,
      currency,
      month,
      amount,
      rollover,
      rolloverNegative
    } = params;

    const row = await this.prismaClient.categoryBudget.upsert({
      where: {
        userId_category_currency_month: {
          userId,
          category,
          currency,
          month
        }
      },
      create: {
        userId,
        category,
        currency,
        month,
        amount,
        rollover,
        rolloverNegative
      },
      update: { amount, rollover, rolloverNegative }
    });

    return toCategoryBudget(row);
  }

  async delete(
    params: Record<'id' | 'userId', string>
  ): Promise<{ outcome: 'written' } | { outcome: 'not-found' }> {
    const { count } = await this.prismaClient.categoryBudget.deleteMany({
      where: { id: params.id, userId: params.userId }
    });

    return count === 0 ? { outcome: 'not-found' } : { outcome: 'written' };
  }

  async copyFromMonth(params: {
    userId: string;
    fromMonth: CalendarMonth;
    toMonth: CalendarMonth;
    currency?: string;
  }): Promise<number> {
    const { userId, fromMonth, toMonth, currency } = params;

    return this.prismaClient.runSerializable<number>(
      async (transactionClient) => {
        const source = await transactionClient.categoryBudget.findMany({
          where: {
            userId,
            month: fromMonth,
            ...(currency !== undefined && { currency })
          }
        });

        if (source.length === 0) return 0;

        const existing = await transactionClient.categoryBudget.findMany({
          where: {
            userId,
            month: toMonth,
            ...(currency !== undefined && { currency })
          },
          select: { category: true, currency: true }
        });
        const existingKeys = new Set(
          existing.map((row) => `${row.category}:${row.currency}`)
        );
        const toCreate = source.filter(
          (row) => !existingKeys.has(`${row.category}:${row.currency}`)
        );

        if (toCreate.length === 0) return 0;

        await transactionClient.categoryBudget.createMany({
          data: toCreate.map((row) => ({
            userId,
            category: row.category,
            currency: row.currency,
            month: toMonth,
            amount: row.amount,
            rollover: row.rollover,
            rolloverNegative: row.rolloverNegative
          }))
        });

        return toCreate.length;
      }
    );
  }
}
