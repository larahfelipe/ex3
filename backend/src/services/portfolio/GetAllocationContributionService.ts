import { PortfolioMessages } from '@/config/Constants';
import {
  compareWithAssetTargets,
  compareWithTargets,
  splitContribution,
  splitContributionByAsset,
  type ContributionSplit
} from '@/domain/AllocationTargets';
import { fitsMinorUnits } from '@/domain/FinanceMoney';
import type { MarketDataProvider } from '@/domain/MarketDataProvider';
import { allocatePortfolio } from '@/domain/PortfolioValuation';
import { DomainError, ValidationError } from '@/errors';
import type { AssetRepository, PortfolioRepository } from '@/infra/database';
import type { GetEconomicSeriesService } from '@/services/market-data';

import { quoteHoldings, readPortfolioHoldings } from './QuotedHoldings';

export class GetAllocationContributionService {
  private static INSTANCE: GetAllocationContributionService;
  private readonly assetRepository: AssetRepository;
  private readonly portfolioRepository: PortfolioRepository;
  private readonly marketDataProvider: MarketDataProvider;
  private readonly getEconomicSeriesService: GetEconomicSeriesService;
  private readonly now: () => Date;

  private constructor(
    assetRepository: AssetRepository,
    portfolioRepository: PortfolioRepository,
    marketDataProvider: MarketDataProvider,
    getEconomicSeriesService: GetEconomicSeriesService,
    now: () => Date
  ) {
    this.assetRepository = assetRepository;
    this.portfolioRepository = portfolioRepository;
    this.marketDataProvider = marketDataProvider;
    this.getEconomicSeriesService = getEconomicSeriesService;
    this.now = now;
  }

  static getInstance(
    assetRepository: AssetRepository,
    portfolioRepository: PortfolioRepository,
    marketDataProvider: MarketDataProvider,
    getEconomicSeriesService: GetEconomicSeriesService,
    now: () => Date = () => new Date()
  ) {
    if (!GetAllocationContributionService.INSTANCE)
      GetAllocationContributionService.INSTANCE =
        new GetAllocationContributionService(
          assetRepository,
          portfolioRepository,
          marketDataProvider,
          getEconomicSeriesService,
          now
        );

    return GetAllocationContributionService.INSTANCE;
  }

  async execute({
    userId,
    portfolioId,
    amount,
    scope = 'type'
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

    const quoteOptions = {
      economicSeriesService: this.getEconomicSeriesService,
      now: this.now()
    };

    if (scope === 'asset') {
      const assetTargets =
        await this.portfolioRepository.getAssetAllocationTargets({
          portfolioId
        });

      if (assetTargets.length === 0)
        throw new DomainError(PortfolioMessages.ASSET_TARGETS_REQUIRED);

      const allocation = allocatePortfolio(
        await quoteHoldings(this.marketDataProvider, holdings, quoteOptions)
      );

      return splitContributionByAsset(
        compareWithAssetTargets(allocation, assetTargets),
        allocation,
        amount
      );
    }

    const targets = await this.portfolioRepository.getAllocationTargets({
      portfolioId
    });

    if (targets.length === 0)
      throw new DomainError(PortfolioMessages.TARGETS_REQUIRED);

    const allocation = allocatePortfolio(
      await quoteHoldings(this.marketDataProvider, holdings, quoteOptions)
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
    scope?: 'type' | 'asset';
  };
  export type Result = ContributionSplit;
}
