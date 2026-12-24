import { IncomeTransactionTypes } from '@/config/Constants';
import {
  consolidatePortfolios,
  consolidatePortfoliosSummary,
  resolveDefaultBaseCurrency,
  type ConsolidatedPortfolioResult,
  type ConsolidatedPortfolioSummary
} from '@/domain/ConsolidatedPortfolio';
import type {
  MarketDataProvider,
  QuoteLookup
} from '@/domain/MarketDataProvider';
import type { Portfolio } from '@/domain/models';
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

const INCOME_TYPES = Object.values(IncomeTransactionTypes);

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

  private async loadConsolidatedPortfolios(userId: string, currency?: string) {
    const all = await this.portfolioRepository.getAllByUser(userId);
    const portfolios = all.filter(
      ({ includeInConsolidated }) => includeInConsolidated
    );

    return {
      portfolios,
      targetCurrency:
        currency ??
        resolveDefaultBaseCurrency(portfolios.length > 0 ? portfolios : all),
      excludedPortfolios: all
        .filter(({ includeInConsolidated }) => !includeInConsolidated)
        .map(({ id, name }) => ({ id, name }))
    };
  }

  private async loadQuotedPortfolios({
    userId,
    currency
  }: GetConsolidatedPortfolioService.DTO) {
    const now = this.now();
    const { portfolios, targetCurrency, excludedPortfolios } =
      await this.loadConsolidatedPortfolios(userId, currency);
    const portfolioIds = portfolios.map(({ id }) => id);
    const allPositions =
      await this.assetRepository.getPricedPositionsForPortfolios(portfolioIds);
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

    return {
      now,
      targetCurrency,
      excludedPortfolios,
      portfolioIds,
      quoted,
      groups: portfolios.map(({ id, name, baseCurrency, color }) => ({
        id,
        name,
        baseCurrency,
        color,
        positions: positionsByPortfolio.get(id) ?? []
      }))
    };
  }

  async executeSummary(dto: GetConsolidatedPortfolioService.DTO): Promise<{
    consolidated: ConsolidatedPortfolioSummary;
    exchangeRates: ReadonlyMap<string, QuoteLookup>;
    excludedPortfolios: Array<Pick<Portfolio, 'id' | 'name'>>;
  }> {
    const { now, targetCurrency, excludedPortfolios, quoted, groups } =
      await this.loadQuotedPortfolios(dto);

    return {
      excludedPortfolios,
      consolidated: consolidatePortfoliosSummary({
        currency: targetCurrency,
        portfolios: groups,
        quotes: quoted.quotes,
        exchangeRates: quoted.exchangeRates,
        now
      }),
      exchangeRates: quoted.exchangeRates
    };
  }

  async execute({
    userId,
    currency
  }: GetConsolidatedPortfolioService.DTO): Promise<GetConsolidatedPortfolioService.Result> {
    const now = this.now();
    const { portfolios, targetCurrency, excludedPortfolios } =
      await this.loadConsolidatedPortfolios(userId, currency);
    const portfolioIds = portfolios.map(({ id }) => id);

    const [allPositions, allLedger] = await Promise.all([
      this.assetRepository.getPricedPositionsForPortfolios(portfolioIds),
      this.transactionRepository.getLedgerForPortfoliosUpTo({
        portfolioIds,
        types: INCOME_TYPES,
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
      portfolios: portfolios.map(({ id, name, baseCurrency, color }) => ({
        id,
        name,
        baseCurrency,
        color,
        positions: positionsByPortfolio.get(id) ?? []
      })),
      quotes: quoted.quotes,
      exchangeRates: quoted.exchangeRates,
      now
    });
    const income = summarizeIncome(allLedger, targetCurrency, now);

    return { ...consolidated, income, excludedPortfolios };
  }
}

namespace GetConsolidatedPortfolioService {
  export type DTO = Record<'userId', string> &
    Partial<Record<'currency', string>>;
  export type Result = ConsolidatedPortfolioResult &
    Record<'income', PortfolioIncome> &
    Record<'excludedPortfolios', Array<Pick<Portfolio, 'id' | 'name'>>>;
}
