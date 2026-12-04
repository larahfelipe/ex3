import { endOfMonth } from '@/domain/CalendarDay';
import type {
  MarketDataProvider,
  QuoteLookup
} from '@/domain/MarketDataProvider';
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
  }: GetNetWorthService.DTO): Promise<NetWorthSnapshot> {
    await generateDueOccurrences(this.recurringExpenseRepository, {
      userId,
      today
    });

    const [consolidated, openLiabilities] = await Promise.all([
      this.getConsolidatedPortfolioService.execute({
        userId,
        ...(currency !== undefined && { currency })
      }),
      this.financeReportRepository.getOpenLiabilities({
        userId,
        recurringThrough: endOfMonth(today)
      })
    ]);

    const targetCurrency = consolidated.overview.baseCurrency;
    const liabilityCurrencies = [
      ...new Set(
        openLiabilities
          .map(({ currency: liabilityCurrency }) => liabilityCurrency)
          .filter((liabilityCurrency) => liabilityCurrency !== targetCurrency)
      )
    ];

    const exchangeRates =
      liabilityCurrencies.length > 0
        ? await this.marketDataProvider.getExchangeRates(
            liabilityCurrencies,
            targetCurrency
          )
        : new Map<string, QuoteLookup>();

    return calculateNetWorth({
      currency: targetCurrency,
      consolidated,
      liabilities: openLiabilities,
      exchangeRates,
      today
    });
  }
}

namespace GetNetWorthService {
  export type DTO = Record<'userId', string> & {
    currency?: string;
    today: Date;
  };
}
