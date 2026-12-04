import {
  consolidatePortfolios,
  resolveDefaultBaseCurrency,
  type ConsolidatedPortfolioResult
} from '@/domain/ConsolidatedPortfolio';
import type { MarketDataProvider } from '@/domain/MarketDataProvider';
import {
  summarizeIncome,
  type PortfolioIncome
} from '@/domain/PortfolioIncome';
import type {
  AssetRepository,
  PortfolioRepository,
  TransactionRepository
} from '@/infra/database';
import type { GetEconomicSeriesService } from '@/services/market-data';

import { quoteHoldings } from './QuotedHoldings';

export class GetConsolidatedPortfolioService {
  private static INSTANCE: GetConsolidatedPortfolioService;
  private readonly assetRepository: AssetRepository;
  private readonly portfolioRepository: PortfolioRepository;
  private readonly transactionRepository: TransactionRepository;
  private readonly marketDataProvider: MarketDataProvider;
  private readonly getEconomicSeriesService: GetEconomicSeriesService;
  private readonly now: () => Date;

  private constructor(
    assetRepository: AssetRepository,
    portfolioRepository: PortfolioRepository,
    transactionRepository: TransactionRepository,
    marketDataProvider: MarketDataProvider,
    getEconomicSeriesService: GetEconomicSeriesService,
    now: () => Date
  ) {
    this.assetRepository = assetRepository;
    this.portfolioRepository = portfolioRepository;
    this.transactionRepository = transactionRepository;
    this.marketDataProvider = marketDataProvider;
    this.getEconomicSeriesService = getEconomicSeriesService;
    this.now = now;
  }

  static getInstance(
    assetRepository: AssetRepository,
    portfolioRepository: PortfolioRepository,
    transactionRepository: TransactionRepository,
    marketDataProvider: MarketDataProvider,
    getEconomicSeriesService: GetEconomicSeriesService,
    now: () => Date = () => new Date()
  ) {
    if (!GetConsolidatedPortfolioService.INSTANCE)
      GetConsolidatedPortfolioService.INSTANCE =
        new GetConsolidatedPortfolioService(
          assetRepository,
          portfolioRepository,
          transactionRepository,
          marketDataProvider,
          getEconomicSeriesService,
          now
        );

    return GetConsolidatedPortfolioService.INSTANCE;
  }

  async execute({
    userId,
    currency
  }: GetConsolidatedPortfolioService.DTO): Promise<GetConsolidatedPortfolioService.Result> {
    const now = this.now();
    const portfolios = await this.portfolioRepository.getAllByUser(userId);
    const targetCurrency = currency ?? resolveDefaultBaseCurrency(portfolios);
    const portfolioIds = portfolios.map(({ id }) => id);

    const [allPositions, allLedger] = await Promise.all([
      this.assetRepository.getPricedPositionsForPortfolios(portfolioIds),
      this.transactionRepository.getLedgerForPortfoliosUpTo({
        portfolioIds,
        to: now
      })
    ]);

    const quoted = await quoteHoldings(
      this.marketDataProvider,
      {
        baseCurrency: targetCurrency,
        positions: allPositions
      },
      {
        economicSeriesService: this.getEconomicSeriesService,
        now
      }
    );

    const positionsByPortfolio = Map.groupBy(
      allPositions,
      ({ portfolioId }) => portfolioId
    );
    const consolidated = consolidatePortfolios({
      currency: targetCurrency,
      portfolios: portfolios.map(({ id, name, baseCurrency }) => ({
        id,
        name,
        baseCurrency,
        positions: positionsByPortfolio.get(id) ?? []
      })),
      quotes: quoted.quotes,
      exchangeRates: quoted.exchangeRates,
      now
    });
    const income = summarizeIncome(allLedger, targetCurrency, now);

    return { ...consolidated, income };
  }
}

namespace GetConsolidatedPortfolioService {
  export type DTO = Record<'userId', string> &
    Partial<Record<'currency', string>>;
  export type Result = ConsolidatedPortfolioResult &
    Record<'income', PortfolioIncome>;
}
