import { PortfolioMessages } from '@/config';
import type { Portfolio, PortfolioSettings } from '@/domain/models';
import { DomainError, NotFoundError } from '@/errors';
import type { PortfolioRepository } from '@/infra/database';

import type { PortfolioScope } from '../PortfolioAccess';
import { portfolioNameTakenError } from './PortfolioNameTaken';

export class UpdatePortfolioService {
  private static INSTANCE: UpdatePortfolioService;
  private readonly portfolioRepository: PortfolioRepository;

  private constructor(portfolioRepository: PortfolioRepository) {
    this.portfolioRepository = portfolioRepository;
  }

  static getInstance(portfolioRepository: PortfolioRepository) {
    if (!UpdatePortfolioService.INSTANCE)
      UpdatePortfolioService.INSTANCE = new UpdatePortfolioService(
        portfolioRepository
      );

    return UpdatePortfolioService.INSTANCE;
  }

  async execute({
    portfolioId,
    ...changes
  }: UpdatePortfolioService.DTO): Promise<UpdatePortfolioService.Result> {
    const result = await this.portfolioRepository.update({
      ...changes,
      id: portfolioId
    });

    if (result.outcome === 'not-found')
      throw new NotFoundError(PortfolioMessages.NOT_FOUND);

    if (result.outcome === 'base-currency-locked')
      throw new DomainError(PortfolioMessages.BASE_CURRENCY_LOCKED);

    if (result.outcome === 'name-taken') throw portfolioNameTakenError();

    return {
      portfolio: result.portfolio,
      message: PortfolioMessages.UPDATED
    };
  }
}

namespace UpdatePortfolioService {
  export type DTO = PortfolioScope &
    Partial<
      Pick<Portfolio, 'name' | 'baseCurrency'> &
        PortfolioSettings &
        Record<'isMain', true>
    >;
  export type Result = {
    portfolio: Omit<Portfolio, 'positions'>;
    message: string;
  };
}
