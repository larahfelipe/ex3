import { PortfolioMessages } from '@/config/Constants';
import { ConflictError } from '@/errors';
import type { PortfolioRepository } from '@/infra/database';

export class ReorderPortfoliosService {
  private static INSTANCE: ReorderPortfoliosService;
  private readonly portfolioRepository: PortfolioRepository;

  private constructor(portfolioRepository: PortfolioRepository) {
    this.portfolioRepository = portfolioRepository;
  }

  static getInstance(portfolioRepository: PortfolioRepository) {
    if (!ReorderPortfoliosService.INSTANCE)
      ReorderPortfoliosService.INSTANCE = new ReorderPortfoliosService(
        portfolioRepository
      );

    return ReorderPortfoliosService.INSTANCE;
  }

  async execute({
    userId,
    portfolioIds
  }: ReorderPortfoliosService.DTO): Promise<ReorderPortfoliosService.Result> {
    const reordering = await this.portfolioRepository.reorder({
      userId,
      portfolioIds
    });

    if (reordering.outcome === 'mismatch')
      throw new ConflictError(PortfolioMessages.ORDER_MISMATCH, [
        { path: 'portfolioIds', message: PortfolioMessages.ORDER_MISMATCH }
      ]);

    return { message: PortfolioMessages.ORDER_SAVED };
  }
}

namespace ReorderPortfoliosService {
  export type DTO = {
    userId: string;
    portfolioIds: ReadonlyArray<string>;
  };
  export type Result = Record<'message', string>;
}
