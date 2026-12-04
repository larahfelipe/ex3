import { FinanceMessages } from '@/config/Constants';
import type { StatementCurrencyTotal } from '@/domain/CardStatementSummary';
import type { CalendarMonth, PaymentMethod } from '@/domain/models';
import { ConflictError, NotFoundError } from '@/errors';
import type {
  CreditCardRepository,
  RecurringExpenseRepository
} from '@/infra/database';

import { generateDueOccurrences } from './OccurrenceHorizon';

export class PayCreditCardStatementService {
  private static INSTANCE: PayCreditCardStatementService;
  private readonly creditCardRepository: CreditCardRepository;
  private readonly recurringExpenseRepository: RecurringExpenseRepository;

  private constructor(
    creditCardRepository: CreditCardRepository,
    recurringExpenseRepository: RecurringExpenseRepository
  ) {
    this.creditCardRepository = creditCardRepository;
    this.recurringExpenseRepository = recurringExpenseRepository;
  }

  static getInstance(
    creditCardRepository: CreditCardRepository,
    recurringExpenseRepository: RecurringExpenseRepository
  ) {
    if (!PayCreditCardStatementService.INSTANCE)
      PayCreditCardStatementService.INSTANCE =
        new PayCreditCardStatementService(
          creditCardRepository,
          recurringExpenseRepository
        );

    return PayCreditCardStatementService.INSTANCE;
  }

  async execute(
    params: PayCreditCardStatementService.DTO
  ): Promise<PayCreditCardStatementService.Result> {
    await generateDueOccurrences(this.recurringExpenseRepository, {
      userId: params.userId,
      today: params.today
    });

    const write = await this.creditCardRepository.payStatement({
      id: params.id,
      userId: params.userId,
      month: params.month,
      currency: params.currency,
      paidOn: params.paidOn ?? params.today,
      method: params.method,
      notes: params.notes
    });

    if (write.outcome === 'not-found')
      throw new NotFoundError(FinanceMessages.CREDIT_CARD_NOT_FOUND);

    if (write.outcome === 'nothing-to-pay')
      throw new ConflictError(FinanceMessages.STATEMENT_NOTHING_TO_PAY);

    return {
      month: params.month,
      paidCount: write.paidCount,
      currency: write.currency,
      totalPaid: write.totalPaid,
      totalsByCurrency: write.totalsByCurrency,
      totals: write.totalsByCurrency.map(({ currency, totalPaid }) => ({
        currency,
        amount: totalPaid
      })),
      message: FinanceMessages.STATEMENT_PAID
    };
  }
}

namespace PayCreditCardStatementService {
  export type DTO = Record<'id' | 'userId', string> & {
    month: CalendarMonth;
    currency?: string;
    paidOn?: Date;
    method: PaymentMethod | null;
    notes: string | null;
    today: Date;
  };
  export type Result = {
    month: CalendarMonth;
    paidCount: number;
    currency: string | null;
    totalPaid: string | null;
    totalsByCurrency: Array<StatementCurrencyTotal>;
    totals: Array<Record<'currency' | 'amount', string>>;
    message: string;
  };
}
