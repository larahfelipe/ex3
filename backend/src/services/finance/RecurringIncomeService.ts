import { FinanceMessages } from '@/config/Constants';
import type { RecurringIncome } from '@/domain/models';
import { ConflictError, NotFoundError } from '@/errors';
import type { FinanceIncomeRepository } from '@/infra/database';
import type { Page } from '@/interfaces';

import { fieldError } from './FinanceRefusalError';
import { occurrenceHorizonOf } from './OccurrenceHorizon';

const throwRecurringWriteError = (
  outcome: Exclude<
    FinanceIncomeRepository.RecurringWrite,
    { outcome: 'written' }
  >
): never => {
  switch (outcome.outcome) {
    case 'not-found':
      throw new NotFoundError(FinanceMessages.RECURRING_INCOME_NOT_FOUND);
    case 'cancelled':
      throw new ConflictError(
        FinanceMessages.RECURRING_INCOME_ALREADY_CANCELLED
      );
    case 'imprecise-amount':
      throw fieldError(outcome.field, FinanceMessages.AMOUNT_PRECISION);
    case 'end-before-start':
      throw fieldError('endDate', FinanceMessages.END_BEFORE_START);
    case 'end-before-today':
      throw fieldError('endDate', FinanceMessages.END_BEFORE_TODAY);
    case 'end-before-received-occurrence':
      throw new ConflictError(FinanceMessages.END_BEFORE_PAID_OCCURRENCE);
    case 'has-receipts':
      throw new ConflictError(FinanceMessages.RECURRING_INCOME_HAS_RECEIPTS);
    case 'effective-after-horizon':
      throw fieldError(
        'effectiveFrom',
        `${FinanceMessages.EFFECTIVE_FROM_AFTER_HORIZON} (${outcome.latestEffectiveFrom})`
      );
  }
};

export class RecurringIncomeService {
  private static INSTANCE: RecurringIncomeService;
  private readonly financeIncomeRepository: FinanceIncomeRepository;

  private constructor(financeIncomeRepository: FinanceIncomeRepository) {
    this.financeIncomeRepository = financeIncomeRepository;
  }

  static getInstance(financeIncomeRepository: FinanceIncomeRepository) {
    if (!RecurringIncomeService.INSTANCE)
      RecurringIncomeService.INSTANCE = new RecurringIncomeService(
        financeIncomeRepository
      );

    return RecurringIncomeService.INSTANCE;
  }

  async list(
    query: FinanceIncomeRepository.RecurringListQuery
  ): Promise<Page<RecurringIncome>> {
    await this.financeIncomeRepository.generateDue({
      userId: query.userId,
      through: occurrenceHorizonOf(query.today)
    });

    return this.financeIncomeRepository.getAllRecurringIncomes(query);
  }

  async create(
    params: Omit<FinanceIncomeRepository.AddRecurringParams, 'through'> & {
      today: Date;
    }
  ): Promise<Record<'id' | 'message', string>> {
    const { today, ...rest } = params;
    const id = await this.financeIncomeRepository.addRecurringIncome({
      ...rest,
      through: occurrenceHorizonOf(today)
    });

    return { id, message: FinanceMessages.RECURRING_INCOME_CREATED };
  }

  async update(
    params: Omit<
      FinanceIncomeRepository.UpdateRecurringParams,
      'effectiveFrom' | 'through' | 'earliestEnd'
    > & { effectiveFrom?: Date; today: Date }
  ): Promise<Record<'message', string>> {
    const { today, effectiveFrom, ...rest } = params;
    const write = await this.financeIncomeRepository.updateRecurringIncome({
      ...rest,
      effectiveFrom: effectiveFrom ?? today,
      through: occurrenceHorizonOf(today),
      earliestEnd: today
    });

    if (write.outcome !== 'written') throwRecurringWriteError(write);

    return { message: FinanceMessages.RECURRING_INCOME_UPDATED };
  }

  async cancel(params: {
    id: string;
    userId: string;
    effectiveFrom?: Date;
    today: Date;
  }): Promise<Record<'message', string>> {
    const write = await this.financeIncomeRepository.cancelRecurringIncome({
      id: params.id,
      userId: params.userId,
      effectiveFrom: params.effectiveFrom ?? params.today,
      through: occurrenceHorizonOf(params.today)
    });

    if (write.outcome !== 'written') throwRecurringWriteError(write);

    return { message: FinanceMessages.RECURRING_INCOME_CANCELLED };
  }

  async delete(
    params: Record<'id' | 'userId', string>
  ): Promise<Record<'message', string>> {
    const write =
      await this.financeIncomeRepository.deleteRecurringIncome(params);

    if (write.outcome !== 'written') throwRecurringWriteError(write);

    return { message: FinanceMessages.RECURRING_INCOME_DELETED };
  }
}
