import type { TransactionEvent } from '@/domain/models';
import type {
  PortfolioRepository,
  TransactionEventQuery,
  TransactionEventRepository
} from '@/infra/database';
import type { Page } from '@/interfaces';

import { requireOwnedPortfolio } from '../PortfolioAccess';

export class GetTransactionEventsService {
  private static INSTANCE: GetTransactionEventsService;
  private readonly transactionEventRepository: TransactionEventRepository;
  private readonly portfolioRepository: PortfolioRepository;

  private constructor(
    transactionEventRepository: TransactionEventRepository,
    portfolioRepository: PortfolioRepository
  ) {
    this.transactionEventRepository = transactionEventRepository;
    this.portfolioRepository = portfolioRepository;
  }

  static getInstance(
    transactionEventRepository: TransactionEventRepository,
    portfolioRepository: PortfolioRepository
  ) {
    if (!GetTransactionEventsService.INSTANCE)
      GetTransactionEventsService.INSTANCE = new GetTransactionEventsService(
        transactionEventRepository,
        portfolioRepository
      );

    return GetTransactionEventsService.INSTANCE;
  }

  async execute({
    userId,
    portfolioId,
    ...query
  }: GetTransactionEventsService.DTO): Promise<GetTransactionEventsService.Result> {
    const portfolio = await requireOwnedPortfolio(this.portfolioRepository, {
      userId,
      portfolioId
    });

    return this.transactionEventRepository.getAll({
      ...query,
      portfolioId: portfolio.id
    });
  }
}

namespace GetTransactionEventsService {
  export type DTO = TransactionEventQuery & Record<'userId', string>;
  export type Result = Page<TransactionEvent>;
}
