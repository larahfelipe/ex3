import {
  compareWithAssetTargets,
  compareWithTargets,
  type AssetTargetComparison,
  type TargetComparison
} from '@/domain/AllocationTargets';
import type { MarketDataProvider } from '@/domain/MarketDataProvider';
import {
  allocatePortfolio,
  type PortfolioAllocation
} from '@/domain/PortfolioValuation';
import type { AssetRepository, PortfolioRepository } from '@/infra/database';
import type { GetEconomicSeriesService } from '@/services/market-data';

import { quoteHoldings, readPortfolioHoldings } from './QuotedHoldings';

export class GetPortfolioAllocationService {
  private static INSTANCE: GetPortfolioAllocationService;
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
    if (!GetPortfolioAllocationService.INSTANCE)
      GetPortfolioAllocationService.INSTANCE =
        new GetPortfolioAllocationService(
          assetRepository,
          portfolioRepository,
          marketDataProvider,
          getEconomicSeriesService,
          now
        );

    return GetPortfolioAllocationService.INSTANCE;
  }

  async execute({
    userId,
    portfolioId
  }: GetPortfolioAllocationService.DTO): Promise<GetPortfolioAllocationService.Result> {
    const holdings = await readPortfolioHoldings(
      this.assetRepository,
      this.portfolioRepository,
      { userId, portfolioId }
    );

    const [quotedHoldings, targets, assetTargets] = await Promise.all([
      quoteHoldings(this.marketDataProvider, holdings, {
        economicSeriesService: this.getEconomicSeriesService,
        now: this.now()
      }),
      this.portfolioRepository.getAllocationTargets({ portfolioId }),
      this.portfolioRepository.getAssetAllocationTargets({ portfolioId })
    ]);
    const allocation = allocatePortfolio(quotedHoldings);

    return {
      ...allocation,
      ...(targets.length > 0 && {
        targets: compareWithTargets(allocation, targets)
      }),
      ...(assetTargets.length > 0 && {
        assetTargets: compareWithAssetTargets(allocation, assetTargets)
      })
    };
  }
}

namespace GetPortfolioAllocationService {
  export type DTO = {
    userId: string;
    portfolioId: string;
  };
  export type Result = PortfolioAllocation &
    Partial<Record<'targets', Array<TargetComparison>>> &
    Partial<Record<'assetTargets', Array<AssetTargetComparison>>>;
}
