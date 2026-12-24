import { PortfolioMessages } from '@/config';
import type { Portfolio, PortfolioSettings } from '@/domain/models';
import type { PortfolioRepository } from '@/infra/database';

import { portfolioNameTakenError } from './PortfolioNameTaken';

export class CreatePortfolioService {
  private static INSTANCE: CreatePortfolioService;
  private readonly portfolioRepository: PortfolioRepository;

  private constructor(portfolioRepository: PortfolioRepository) {
    this.portfolioRepository = portfolioRepository;
  }

  static getInstance(portfolioRepository: PortfolioRepository) {
    if (!CreatePortfolioService.INSTANCE)
      CreatePortfolioService.INSTANCE = new CreatePortfolioService(
        portfolioRepository
      );

    return CreatePortfolioService.INSTANCE;
  }

  async execute(
    attributes: CreatePortfolioService.DTO
  ): Promise<CreatePortfolioService.Result> {
    const result = await this.portfolioRepository.add(attributes);

    if (result.outcome === 'name-taken') throw portfolioNameTakenError();

    return {
      portfolio: result.portfolio,
      message: PortfolioMessages.CREATED
    };
  }
}

namespace CreatePortfolioService {
  export type DTO = Pick<Portfolio, 'userId' | 'name' | 'baseCurrency'> &
    Partial<PortfolioSettings & Pick<Portfolio, 'isMain'>>;
  export type Result = {
    portfolio: Omit<Portfolio, 'positions'>;
    message: string;
  };
}
