import { FinanceMessages } from '@/config/Constants';
import type { CalendarMonth } from '@/domain/models';
import { NotFoundError } from '@/errors';
import type {
  CardStatementsOverview,
  CreditCardRepository,
  RecurringExpenseRepository
} from '@/infra/database';

import { generateDueOccurrences } from './OccurrenceHorizon';

export class GetCreditCardStatementsService {
  private static INSTANCE: GetCreditCardStatementsService;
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
    if (!GetCreditCardStatementsService.INSTANCE)
      GetCreditCardStatementsService.INSTANCE =
        new GetCreditCardStatementsService(
          creditCardRepository,
          recurringExpenseRepository
        );

    return GetCreditCardStatementsService.INSTANCE;
  }

  async execute(
    params: GetCreditCardStatementsService.DTO
  ): Promise<CardStatementsOverview> {
    await generateDueOccurrences(this.recurringExpenseRepository, {
      userId: params.userId,
      today: params.today
    });

    const result = await this.creditCardRepository.getStatements(params);

    if (!result) throw new NotFoundError(FinanceMessages.CREDIT_CARD_NOT_FOUND);

    return result;
  }
}

namespace GetCreditCardStatementsService {
  export type DTO = Record<'id' | 'userId', string> & {
    month?: CalendarMonth;
    today: Date;
  };
}
