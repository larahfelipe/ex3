import { SortOrderTypes } from '@/config';
import type { MarketDataProvider } from '@/domain/MarketDataProvider';
import {
  countPositionsByStatus,
  holdsUnits,
  matchesPositionFilter,
  PositionSortFields,
  sortPositionsBy,
  valuePositionsInBaseCurrency,
  type PortfolioPosition,
  type PositionFilter,
  type PositionSortField,
  type PositionStatus,
  type SortOrder
} from '@/domain/PortfolioValuation';
import type { AssetRepository, PortfolioRepository } from '@/infra/database';
import type { Page } from '@/interfaces';
import type { GetEconomicSeriesService } from '@/services/market-data';

import { quoteHoldings, readPortfolioHoldings } from './QuotedHoldings';

export class GetPortfolioPositionsService {
  private static INSTANCE: GetPortfolioPositionsService;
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
    if (!GetPortfolioPositionsService.INSTANCE)
      GetPortfolioPositionsService.INSTANCE = new GetPortfolioPositionsService(
        assetRepository,
        portfolioRepository,
        marketDataProvider,
        getEconomicSeriesService,
        now
      );

    return GetPortfolioPositionsService.INSTANCE;
  }

  async execute({
    userId,
    portfolioId,
    page,
    pageSize,
    sortBy,
    sortOrder,
    ...filter
  }: GetPortfolioPositionsService.DTO): Promise<GetPortfolioPositionsService.Result> {
    const holdings = await readPortfolioHoldings(
      this.assetRepository,
      this.portfolioRepository,
      { userId, portfolioId }
    );
    const { positions } = holdings;
    const matchingPositions = positions.filter(matchesPositionFilter(filter));
    const statusCounts = countPositionsByStatus(
      positions.filter(
        matchesPositionFilter({ search: filter.search, type: filter.type })
      )
    );
    const pageOf = <Item>(items: ReadonlyArray<Item>) =>
      items.slice((page - 1) * pageSize, page * pageSize);
    const listedPositions =
      sortBy === PositionSortFields.SYMBOL
        ? pageOf(
            sortOrder === SortOrderTypes.DESCENDENT
              ? matchingPositions.toReversed()
              : matchingPositions
          )
        : matchingPositions;
    const valuedPositions = positions.filter(
      (position) => holdsUnits(position) || listedPositions.includes(position)
    );

    const quoted = await quoteHoldings(this.marketDataProvider, holdings, {
      economicSeriesService: this.getEconomicSeriesService,
      now: this.now(),
      valuedPositions
    });
    const listedValues = valuePositionsInBaseCurrency(
      quoted,
      listedPositions
    ).map((item) => {
      const fixedIncomeCurveStatus = quoted.fixedIncomeCurveStatuses?.get(
        item.symbol
      );

      return fixedIncomeCurveStatus === undefined
        ? item
        : { ...item, fixedIncomeCurveStatus };
    });

    return {
      items:
        sortBy === PositionSortFields.SYMBOL
          ? listedValues
          : pageOf(sortPositionsBy(listedValues, sortBy, sortOrder)),
      page,
      pageSize,
      total: matchingPositions.length,
      totalPages: Math.ceil(matchingPositions.length / pageSize),
      statusCounts
    };
  }
}

namespace GetPortfolioPositionsService {
  export type DTO = {
    userId: string;
    portfolioId: string;
    page: number;
    pageSize: number;
    sortBy: PositionSortField;
    sortOrder: SortOrder;
  } & PositionFilter;
  export type Result = Page<PortfolioPosition> &
    Record<'statusCounts', Record<PositionStatus, number>>;
}
