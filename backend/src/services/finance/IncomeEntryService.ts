import { FinanceMessages } from '@/config/Constants';
import type { IncomeEntry } from '@/domain/models';
import { ConflictError, DomainError, NotFoundError } from '@/errors';
import type { FinanceIncomeRepository } from '@/infra/database';
import type { Page } from '@/interfaces';

import { fieldError } from './FinanceRefusalError';
import { occurrenceHorizonOf } from './OccurrenceHorizon';

const throwIncomeWriteError = (
  outcome: Exclude<FinanceIncomeRepository.IncomeWrite, { outcome: 'written' }>
): never => {
  switch (outcome.outcome) {
    case 'not-found':
      throw new NotFoundError(FinanceMessages.INCOME_NOT_FOUND);
    case 'imprecise-amount':
      throw fieldError(outcome.field, FinanceMessages.AMOUNT_PRECISION);
    case 'amount-below-received':
      throw new DomainError(FinanceMessages.INCOME_AMOUNT_BELOW_RECEIVED);
    case 'has-receipt':
      throw new ConflictError(FinanceMessages.INCOME_HAS_RECEIPT);
    case 'managed-by-origin':
      throw new DomainError(FinanceMessages.INCOME_MANAGED_BY_ORIGIN);
    case 'origin-cancelled':
      throw new ConflictError(
        FinanceMessages.RECURRING_INCOME_ALREADY_CANCELLED
      );
  }
};

export class IncomeEntryService {
  private static INSTANCE: IncomeEntryService;
  private readonly financeIncomeRepository: FinanceIncomeRepository;

  private constructor(financeIncomeRepository: FinanceIncomeRepository) {
    this.financeIncomeRepository = financeIncomeRepository;
  }

  static getInstance(financeIncomeRepository: FinanceIncomeRepository) {
    if (!IncomeEntryService.INSTANCE)
      IncomeEntryService.INSTANCE = new IncomeEntryService(
        financeIncomeRepository
      );

    return IncomeEntryService.INSTANCE;
  }

  async list(
    query: FinanceIncomeRepository.IncomeListQuery
  ): Promise<Page<IncomeEntry>> {
    await this.financeIncomeRepository.generateDue({
      userId: query.userId,
      through: occurrenceHorizonOf(query.today)
    });

    return this.financeIncomeRepository.getAllIncomes(query);
  }

  async getById(
    params: Record<'id' | 'userId', string> & Record<'today', Date>
  ): Promise<IncomeEntry> {
    const income = await this.financeIncomeRepository.getIncomeById(params);

    if (!income) throw new NotFoundError(FinanceMessages.INCOME_NOT_FOUND);

    return income;
  }

  async create(
    params: FinanceIncomeRepository.AddIncomeParams
  ): Promise<Record<'id' | 'message', string>> {
    const id = await this.financeIncomeRepository.addIncome(params);

    return { id, message: FinanceMessages.INCOME_CREATED };
  }

  async update(
    params: FinanceIncomeRepository.UpdateIncomeParams
  ): Promise<Record<'message', string>> {
    const write = await this.financeIncomeRepository.updateIncome(params);

    if (write.outcome !== 'written') throwIncomeWriteError(write);

    return { message: FinanceMessages.INCOME_UPDATED };
  }

  async receive(params: {
    id: string;
    userId: string;
    amount?: string;
    receivedOn?: Date;
    notes?: string | null;
    today: Date;
  }): Promise<{ income: IncomeEntry; message: string }> {
    const write = await this.financeIncomeRepository.receiveIncome({
      id: params.id,
      userId: params.userId,
      amount: params.amount,
      receivedOn: params.receivedOn ?? params.today,
      notes: params.notes,
      today: params.today
    });

    switch (write.outcome) {
      case 'not-found':
        throw new NotFoundError(FinanceMessages.INCOME_NOT_FOUND);
      case 'cancelled':
        throw new ConflictError(FinanceMessages.INCOME_CANCELLED);
      case 'already-received':
        throw new ConflictError(FinanceMessages.INCOME_ALREADY_RECEIVED);
      case 'imprecise-amount':
        throw fieldError(write.field, FinanceMessages.AMOUNT_PRECISION);
      case 'exceeds-outstanding':
        throw new DomainError(FinanceMessages.INCOME_RECEIPT_EXCEEDS_AMOUNT);
      case 'written':
        return {
          income: write.income,
          message: FinanceMessages.INCOME_RECEIVED
        };
    }
  }

  async voidReceipt(
    params: FinanceIncomeRepository.VoidReceiptParams
  ): Promise<{ income: IncomeEntry; message: string }> {
    const write = await this.financeIncomeRepository.voidReceipt(params);

    if (write.outcome === 'not-found')
      throw new NotFoundError(FinanceMessages.INCOME_RECEIPT_NOT_FOUND);

    return {
      income: write.income,
      message: FinanceMessages.INCOME_RECEIPT_VOIDED
    };
  }

  async delete(
    params: Record<'id' | 'userId', string>
  ): Promise<Record<'message', string>> {
    const write = await this.financeIncomeRepository.deleteIncome(params);

    if (write.outcome !== 'written') throwIncomeWriteError(write);

    return { message: FinanceMessages.INCOME_DELETED };
  }
}
