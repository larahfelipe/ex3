import { FinanceMessages } from '@/config/Constants';
import { formatCalendarMonth } from '@/domain/CalendarDay';
import {
  budgetAlertsOf,
  evaluateCategoryBudgets,
  type BudgetAlert,
  type EvaluatedBudget
} from '@/domain/FinanceBudgets';
import { sumOf } from '@/domain/FinanceMoney';
import type {
  CalendarMonth,
  CategoryBudget,
  ExpenseCategory
} from '@/domain/models';
import { NotFoundError } from '@/errors';
import type {
  CategoryBudgetRepository,
  RecurringExpenseRepository
} from '@/infra/database';

import { generateDueOccurrences } from './OccurrenceHorizon';

export type BudgetsOverview = {
  month: CalendarMonth;
  currency: string | null;
  currencies: Array<string>;
  budgets: Array<EvaluatedBudget>;
  alerts: Array<BudgetAlert>;
  totals: {
    limit: string;
    spent: string;
    remaining: string;
  };
};

export class CategoryBudgetService {
  private static INSTANCE: CategoryBudgetService;
  private readonly categoryBudgetRepository: CategoryBudgetRepository;
  private readonly recurringExpenseRepository: RecurringExpenseRepository;

  private constructor(
    categoryBudgetRepository: CategoryBudgetRepository,
    recurringExpenseRepository: RecurringExpenseRepository
  ) {
    this.categoryBudgetRepository = categoryBudgetRepository;
    this.recurringExpenseRepository = recurringExpenseRepository;
  }

  static getInstance(
    categoryBudgetRepository: CategoryBudgetRepository,
    recurringExpenseRepository: RecurringExpenseRepository
  ) {
    if (!CategoryBudgetService.INSTANCE)
      CategoryBudgetService.INSTANCE = new CategoryBudgetService(
        categoryBudgetRepository,
        recurringExpenseRepository
      );

    return CategoryBudgetService.INSTANCE;
  }

  async list(params: {
    userId: string;
    month?: CalendarMonth;
    currency?: string;
    today: Date;
  }): Promise<BudgetsOverview> {
    const { userId, currency, today } = params;

    await generateDueOccurrences(this.recurringExpenseRepository, {
      userId,
      today
    });

    const month = params.month ?? formatCalendarMonth(today);
    const [{ budgets, currentExpenses, history }, currencies] =
      await Promise.all([
        this.categoryBudgetRepository.getEvaluationInputs({
          userId,
          month,
          currency
        }),
        this.categoryBudgetRepository.getCurrencies(userId)
      ]);

    const evaluated = evaluateCategoryBudgets({
      budgets,
      currentExpenses,
      history
    });
    const alerts = budgetAlertsOf(evaluated);
    const totalLimit = sumOf(
      evaluated.map(({ effectiveLimit }) => effectiveLimit)
    );
    const totalSpent = sumOf(evaluated.map(({ spent }) => spent));

    return {
      month,
      currency: currency ?? null,
      currencies,
      budgets: evaluated,
      alerts,
      totals: {
        limit: totalLimit.toFixed(),
        spent: totalSpent.toFixed(),
        remaining: totalLimit.sub(totalSpent).toFixed()
      }
    };
  }

  async upsert(params: {
    userId: string;
    category: ExpenseCategory;
    currency: string;
    month: CalendarMonth;
    amount: string;
    rollover: boolean;
    rolloverNegative: boolean;
  }): Promise<{ budget: CategoryBudget; message: string }> {
    const budget = await this.categoryBudgetRepository.upsert(params);

    return { budget, message: FinanceMessages.BUDGET_SAVED };
  }

  async delete(
    params: Record<'id' | 'userId', string>
  ): Promise<Record<'message', string>> {
    const write = await this.categoryBudgetRepository.delete(params);

    if (write.outcome === 'not-found')
      throw new NotFoundError(FinanceMessages.BUDGET_NOT_FOUND);

    return { message: FinanceMessages.BUDGET_DELETED };
  }

  async copy(params: {
    userId: string;
    fromMonth: CalendarMonth;
    toMonth: CalendarMonth;
    currency?: string;
  }): Promise<{ copiedCount: number; message: string }> {
    const copiedCount =
      await this.categoryBudgetRepository.copyFromMonth(params);

    return { copiedCount, message: FinanceMessages.BUDGETS_COPIED };
  }
}
