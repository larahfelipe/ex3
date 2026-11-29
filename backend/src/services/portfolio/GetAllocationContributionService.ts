import { PortfolioMessages } from '@/config/Constants';
import {
  compareWithTargets,
  splitContribution,
  type ContributionSplit
} from '@/domain/AllocationTargets';
import { fitsMinorUnits } from '@/domain/FinanceMoney';
import type { MarketDataProvider } from '@/domain/MarketDataProvider';
import { allocatePortfolio } from '@/domain/PortfolioValuation';
import { DomainError, ValidationError } from '@/errors';
import type { AssetRepository, PortfolioRepository } from '@/infra/database';

import { quoteHoldings, readPortfolioHoldings } from './QuotedHoldings';

export class GetAllocationContributionService {
  private static INSTANCE: GetAllocationContributionService;
  private readonly assetRepository: AssetRepository;
  private readonly portfolioRepository: PortfolioRepository;
  private readonly marketDataProvider: MarketDataProvider;

  private constructor(
    assetRepository: AssetRepository,
    portfolioRepository: PortfolioRepository,
    marketDataProvider: MarketDataProvider
  ) {
    this.assetRepository = assetRepository;
    this.portfolioRepository = portfolioRepository;
    this.marketDataProvider = marketDataProvider;
  }

  static getInstance(
    assetRepository: AssetRepository,
    portfolioRepository: PortfolioRepository,
    marketDataProvider: MarketDataProvider
  ) {
    if (!GetAllocationContributionService.INSTANCE)
      GetAllocationContributionService.INSTANCE =
        new GetAllocationContributionService(
          assetRepository,
          portfolioRepository,
          marketDataProvider
        );

    return GetAllocationContributionService.INSTANCE;
  }

  async execute({
    userId,
    portfolioId,
    amount
  }: GetAllocationContributionService.DTO): Promise<GetAllocationContributionService.Result> {
    const holdings = await readPortfolioHoldings(
      this.assetRepository,
      this.portfolioRepository,
      { userId, portfolioId }
    );

    if (!fitsMinorUnits(amount, holdings.baseCurrency))
      throw new ValidationError(PortfolioMessages.CONTRIBUTION_PRECISION, [
        { path: 'amount', message: PortfolioMessages.CONTRIBUTION_PRECISION }
      ]);

    const targets = await this.portfolioRepository.getAllocationTargets({
      portfolioId
    });

    if (targets.length === 0)
      throw new DomainError(PortfolioMessages.TARGETS_REQUIRED);

    const allocation = allocatePortfolio(
      await quoteHoldings(this.marketDataProvider, holdings)
    );

    return splitContribution(
      compareWithTargets(allocation, targets),
      allocation,
      amount
    );
  }
}

namespace GetAllocationContributionService {
  export type DTO = {
    userId: string;
    portfolioId: string;
    amount: string;
  };
  export type Result = ContributionSplit;
}
