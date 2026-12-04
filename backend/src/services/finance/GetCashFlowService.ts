import { DEFAULT_FINANCE_CURRENCY } from '@/config/Constants';
import {
  addMonths,
  endOfMonth,
  formatCalendarDay,
  startOfMonth
} from '@/domain/CalendarDay';
import {
  projectCashFlow,
  type CashFlowProjection
} from '@/domain/FinanceIncome';
import type {
  FinanceIncomeRepository,
  RecurringExpenseRepository
} from '@/infra/database';

import {
  generateDueOccurrences,
  occurrenceHorizonOf
} from './OccurrenceHorizon';

export type CashFlowResult = CashFlowProjection & {
  currencies: Array<string>;
};

export class GetCashFlowService {
  private static INSTANCE: GetCashFlowService;
  private readonly financeIncomeRepository: FinanceIncomeRepository;
  private readonly recurringExpenseRepository: RecurringExpenseRepository;

  private constructor(
    financeIncomeRepository: FinanceIncomeRepository,
    recurringExpenseRepository: RecurringExpenseRepository
  ) {
    this.financeIncomeRepository = financeIncomeRepository;
    this.recurringExpenseRepository = recurringExpenseRepository;
  }

  static getInstance(
    financeIncomeRepository: FinanceIncomeRepository,
    recurringExpenseRepository: RecurringExpenseRepository
  ) {
    if (!GetCashFlowService.INSTANCE)
      GetCashFlowService.INSTANCE = new GetCashFlowService(
        financeIncomeRepository,
        recurringExpenseRepository
      );

    return GetCashFlowService.INSTANCE;
  }

  async execute(params: {
    userId: string;
    currency?: string;
    months: number;
    today: Date;
  }): Promise<CashFlowResult> {
    const { userId, months, today } = params;
    const through = occurrenceHorizonOf(today);

    await Promise.all([
      this.financeIncomeRepository.generateDue({ userId, through }),
      generateDueOccurrences(this.recurringExpenseRepository, { userId, today })
    ]);

    const currencies = await this.financeIncomeRepository.getCurrencies(userId);
    const currency =
      params.currency ?? currencies[0] ?? DEFAULT_FINANCE_CURRENCY;
    const from = startOfMonth(today);
    const to = endOfMonth(addMonths(from, months - 1));
    const inputs = await this.financeIncomeRepository.getCashFlowInputs({
      userId,
      currency,
      from,
      to
    });

    const projection = projectCashFlow({
      currency,
      today,
      todayFormatted: formatCalendarDay(today),
      monthCount: months,
      ...inputs
    });

    return { ...projection, currencies };
  }
}
