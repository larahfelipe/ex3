import { PortfolioMessages } from '@/config/Constants';
import {
  compareWithAssetTargets,
  compareWithTargets,
  splitContribution,
  splitContributionByAsset,
  sumAssetTargetsByClass,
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

    const [targets, assetTargets] = await Promise.all([
      this.portfolioRepository.getAllocationTargets({ portfolioId }),
      scope === 'asset'
        ? this.portfolioRepository.getAssetAllocationTargets({ portfolioId })
        : []
    ]);

    if (targets.length === 0)
      throw new DomainError(PortfolioMessages.TARGETS_REQUIRED);

    if (scope === 'asset' && assetTargets.length === 0)
      throw new DomainError(PortfolioMessages.ASSET_TARGETS_REQUIRED);

    if (
      sumAssetTargetsByClass(assetTargets).some(
        ({ addsUpToWhole }) => !addsUpToWhole
      )
    )
      throw new DomainError(PortfolioMessages.ASSET_TARGETS_INCOMPLETE);

    const allocation = allocatePortfolio(
      await quoteHoldings(this.marketDataProvider, holdings, quoteOptions)
    );
    const classComparison = compareWithTargets(allocation, targets);

    return scope === 'asset'
      ? splitContributionByAsset(
          classComparison,
          compareWithAssetTargets(allocation, assetTargets, targets)
            .assetTargets,
          allocation,
          amount
        )
      : splitContribution(classComparison, allocation, amount);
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
