import { endOfMonth } from '@/domain/CalendarDay';
import type {
  MarketDataProvider,
  QuoteLookup
} from '@/domain/MarketDataProvider';
import type { Portfolio } from '@/domain/models';
import { calculateNetWorth, type NetWorthSnapshot } from '@/domain/NetWorth';
import type {
  FinanceReportRepository,
  RecurringExpenseRepository
} from '@/infra/database';
import { generateDueOccurrences } from '@/services/finance/OccurrenceHorizon';

import type { GetConsolidatedPortfolioService } from './GetConsolidatedPortfolioService';

export class GetNetWorthService {
  private static INSTANCE: GetNetWorthService;
  private readonly getConsolidatedPortfolioService: GetConsolidatedPortfolioService;
  private readonly financeReportRepository: FinanceReportRepository;
  private readonly recurringExpenseRepository: RecurringExpenseRepository;
  private readonly marketDataProvider: MarketDataProvider;

  private constructor(
    getConsolidatedPortfolioService: GetConsolidatedPortfolioService,
    financeReportRepository: FinanceReportRepository,
    recurringExpenseRepository: RecurringExpenseRepository,
    marketDataProvider: MarketDataProvider
  ) {
    this.getConsolidatedPortfolioService = getConsolidatedPortfolioService;
    this.financeReportRepository = financeReportRepository;
    this.recurringExpenseRepository = recurringExpenseRepository;
    this.marketDataProvider = marketDataProvider;
  }

  static getInstance(
    getConsolidatedPortfolioService: GetConsolidatedPortfolioService,
    financeReportRepository: FinanceReportRepository,
    recurringExpenseRepository: RecurringExpenseRepository,
    marketDataProvider: MarketDataProvider
  ) {
    if (!GetNetWorthService.INSTANCE)
      GetNetWorthService.INSTANCE = new GetNetWorthService(
        getConsolidatedPortfolioService,
        financeReportRepository,
        recurringExpenseRepository,
        marketDataProvider
      );

    return GetNetWorthService.INSTANCE;
  }

  async execute({
    userId,
    currency,
    today
  }: GetNetWorthService.DTO): Promise<GetNetWorthService.Result> {
    const [
      { consolidated, exchangeRates: portfolioRates, excludedPortfolios },
      openLiabilities
    ] = await Promise.all([
      this.getConsolidatedPortfolioService.executeSummary({
        userId,
        ...(currency !== undefined && { currency })
      }),
      generateDueOccurrences(this.recurringExpenseRepository, {
        userId,
        today
      }).then(() =>
        this.financeReportRepository.getOpenLiabilities({
          userId,
          recurringThrough: endOfMonth(today)
        })
      )
    ]);

    const targetCurrency = consolidated.overview.baseCurrency;
    const exchangeRates = new Map<string, QuoteLookup>(portfolioRates);
    const missingLiabilityCurrencies = [
      ...new Set(
        openLiabilities
          .map(({ currency: liabilityCurrency }) => liabilityCurrency)
          .filter(
            (liabilityCurrency) =>
              liabilityCurrency !== targetCurrency &&
              !exchangeRates.has(liabilityCurrency)
          )
      )
    ];

    if (missingLiabilityCurrencies.length > 0) {
      const fetchedRates = await this.marketDataProvider.getExchangeRates(
        missingLiabilityCurrencies,
        targetCurrency
      );

      for (const [code, lookup] of fetchedRates)
        exchangeRates.set(code, lookup);
    }

    const snapshot = calculateNetWorth({
      currency: targetCurrency,
      consolidated,
      liabilities: openLiabilities,
      exchangeRates,
      today
    });

    return {
      ...snapshot,
      assets: { ...snapshot.assets, excludedPortfolios }
    };
  }
}

namespace GetNetWorthService {
  export type DTO = Record<'userId', string> & {
    currency?: string;
    today: Date;
  };
  export type Result = NetWorthSnapshot &
    Record<
      'assets',
      NetWorthSnapshot['assets'] &
        Record<'excludedPortfolios', Array<Pick<Portfolio, 'id' | 'name'>>>
    >;
}
