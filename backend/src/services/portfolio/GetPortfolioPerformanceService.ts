import { AssetMessages, InstrumentMessages } from '@/config';
import { addDays, addMonths, startOfMonth } from '@/domain/CalendarDay';
import {
  applyRealReturnDeflation,
  economicBenchmarkOf,
  parseEconomicBenchmark,
  parseExplicitEconomicBenchmark
} from '@/domain/EconomicBenchmarks';
import type { PriceRange } from '@/domain/MarketDataProvider';
import type { EconomicIndex, Instrument, Portfolio } from '@/domain/models';
import {
  benchmarkRangeOf,
  performanceRangeOf,
  trackPortfolioPerformance,
  type DailyPrice,
  type PerformanceRange,
  type PortfolioPerformance,
  type QuotedBenchmark,
  type QuotedInstrument
} from '@/domain/PortfolioPerformance';
import { startOfDayInUtc } from '@/domain/PriceHistory';
import { NotFoundError } from '@/errors';
import type {
  AssetRepository,
  InstrumentRepository,
  PortfolioRepository,
  TransactionRepository
} from '@/infra/database';
import type {
  GetEconomicSeriesService,
  GetExchangeRateHistoryService,
  GetPriceHistoryService
} from '@/services/market-data';

import { requireOwnedPortfolio } from '../PortfolioAccess';

type TradedInstrument = Pick<Instrument, 'id' | 'symbol' | 'currency'> &
  Partial<Pick<Instrument, 'fixedIncomeSpec'>>;

type BenchmarkResolution =
  | { kind: 'economic'; series: EconomicIndex }
  | {
      kind: 'instrument';
      instrument: TradedInstrument & Pick<Instrument, 'name'>;
    }
  | null;

const IPCA_FALLBACK_LOOKBACK_MONTHS = 3;

export class GetPortfolioPerformanceService {
  private static INSTANCE: GetPortfolioPerformanceService;
  private readonly assetRepository: AssetRepository;
  private readonly instrumentRepository: InstrumentRepository;
  private readonly portfolioRepository: PortfolioRepository;
  private readonly transactionRepository: TransactionRepository;
  private readonly getPriceHistoryService: GetPriceHistoryService;
  private readonly getExchangeRateHistoryService: GetExchangeRateHistoryService;
  private readonly getEconomicSeriesService: GetEconomicSeriesService;
  private readonly now: () => Date;

  private constructor(
    assetRepository: AssetRepository,
    instrumentRepository: InstrumentRepository,
    portfolioRepository: PortfolioRepository,
    transactionRepository: TransactionRepository,
    getPriceHistoryService: GetPriceHistoryService,
    getExchangeRateHistoryService: GetExchangeRateHistoryService,
    getEconomicSeriesService: GetEconomicSeriesService,
    now: () => Date
  ) {
    this.assetRepository = assetRepository;
    this.instrumentRepository = instrumentRepository;
    this.portfolioRepository = portfolioRepository;
    this.transactionRepository = transactionRepository;
    this.getPriceHistoryService = getPriceHistoryService;
    this.getExchangeRateHistoryService = getExchangeRateHistoryService;
    this.getEconomicSeriesService = getEconomicSeriesService;
    this.now = now;
  }

  static getInstance(
    assetRepository: AssetRepository,
    instrumentRepository: InstrumentRepository,
    portfolioRepository: PortfolioRepository,
    transactionRepository: TransactionRepository,
    getPriceHistoryService: GetPriceHistoryService,
    getExchangeRateHistoryService: GetExchangeRateHistoryService,
    getEconomicSeriesService: GetEconomicSeriesService,
    now: () => Date = () => new Date()
  ) {
    if (!GetPortfolioPerformanceService.INSTANCE)
      GetPortfolioPerformanceService.INSTANCE =
        new GetPortfolioPerformanceService(
          assetRepository,
          instrumentRepository,
          portfolioRepository,
          transactionRepository,
          getPriceHistoryService,
          getExchangeRateHistoryService,
          getEconomicSeriesService,
          now
        );

    return GetPortfolioPerformanceService.INSTANCE;
  }

  static create(
    assetRepository: AssetRepository,
    instrumentRepository: InstrumentRepository,
    portfolioRepository: PortfolioRepository,
    transactionRepository: TransactionRepository,
    getPriceHistoryService: GetPriceHistoryService,
    getExchangeRateHistoryService: GetExchangeRateHistoryService,
    getEconomicSeriesService: GetEconomicSeriesService,
    now: () => Date = () => new Date()
  ) {
    return new GetPortfolioPerformanceService(
      assetRepository,
      instrumentRepository,
      portfolioRepository,
      transactionRepository,
      getPriceHistoryService,
      getExchangeRateHistoryService,
      getEconomicSeriesService,
      now
    );
  }

  async execute({
    userId,
    portfolioId,
    range,
    benchmark,
    symbol,
    realReturn
  }: GetPortfolioPerformanceService.DTO): Promise<GetPortfolioPerformanceService.Result> {
    const { baseCurrency } = await requireOwnedPortfolio(
      this.portfolioRepository,
      { userId, portfolioId }
    );
    const now = this.now();
    const ledger = await this.ledgerOf(
      portfolioId,
      symbol,
      addDays(startOfDayInUtc(now), 1)
    );
    const [firstEntry] = ledger;
    const window = performanceRangeOf(range, now, firstEntry?.executedAt);

    const [traded, resolvedBenchmark] = await Promise.all([
      this.instrumentRepository.getByIds([
        ...new Set(ledger.map(({ instrumentId }) => instrumentId))
      ]),
      this.benchmarkOf(benchmark, userId)
    ]);
    const ratesWindow = resolvedBenchmark ? benchmarkRangeOf(window) : window;
    const benchmarkCurrency =
      resolvedBenchmark?.kind === 'economic'
        ? 'BRL'
        : resolvedBenchmark?.instrument.currency;

    const [instruments, ratesByCurrency, quotedBenchmark] = await Promise.all([
      this.quotedInstruments(traded, window),
      this.ratesOf(
        [
          ...ledger.map(({ currency }) => currency),
          ...traded.flatMap(({ currency }) => currency ?? []),
          ...(benchmarkCurrency ? [benchmarkCurrency] : [])
        ],
        baseCurrency,
        ratesWindow
      ),
      this.quotedBenchmarkOf(resolvedBenchmark, ratesWindow)
    ]);

    const performance = trackPortfolioPerformance({
      baseCurrency,
      range: window,
      ledger,
      instruments,
      ratesByCurrency,
      ...(quotedBenchmark && { benchmark: quotedBenchmark })
    });

    if (!realReturn) return performance;

    const firstDay =
      performance.series.length > 0 ? performance.series[0].date : window.from;
    const lastDay =
      performance.series.length > 0
        ? performance.series[performance.series.length - 1].date
        : window.to;

    const ipcaPoints = await this.getEconomicSeriesService.execute({
      series: 'IPCA',
      from: addMonths(startOfMonth(firstDay), -IPCA_FALLBACK_LOOKBACK_MONTHS),
      to: addDays(startOfDayInUtc(lastDay), 1)
    });

    return applyRealReturnDeflation(performance, ipcaPoints);
  }

  private async ledgerOf(
    portfolioId: Portfolio['id'],
    symbol: string | undefined,
    to: Date
  ) {
    if (symbol === undefined)
      return this.transactionRepository.getLedgerUpTo({ portfolioId, to });

    const position = await this.assetRepository.getBySymbol({
      symbol,
      portfolioId
    });

    if (!position) throw new NotFoundError(AssetMessages.NOT_FOUND);

    return this.transactionRepository.getLedgerUpTo({
      portfolioId,
      instrumentId: position.instrumentId,
      to
    });
  }

  private async quotedInstruments(
    traded: ReadonlyArray<TradedInstrument>,
    range: PriceRange
  ): Promise<ReadonlyMap<string, QuotedInstrument>> {
    return new Map(
      await Promise.all(
        traded.map(
          async (instrument) =>
            [
              instrument.id,
              {
                symbol: instrument.symbol,
                currency: instrument.currency,
                closes: await this.closesOf(instrument, range)
              }
            ] as const
        )
      )
    );
  }

  private async ratesOf(
    currencies: ReadonlyArray<string>,
    baseCurrency: string,
    range: PriceRange
  ): Promise<ReadonlyMap<string, Array<DailyPrice>>> {
    const rates = await this.getExchangeRateHistoryService.execute({
      currencies,
      baseCurrency,
      ...range
    });

    return new Map(
      [...rates].map(([currency, series]) => [
        currency,
        series.map(({ timestamp, rate }) => ({ timestamp, price: rate }))
      ])
    );
  }

  private async benchmarkOf(
    symbol: string | undefined,
    userId: string
  ): Promise<BenchmarkResolution> {
    if (symbol === undefined) return null;

    const explicitEconomic = parseExplicitEconomicBenchmark(symbol);

    if (explicitEconomic !== null)
      return { kind: 'economic', series: explicitEconomic };

    const instrument = await this.instrumentRepository.getVisibleBySymbol({
      symbol,
      userId
    });

    if (instrument) return { kind: 'instrument', instrument };

    const fallbackEconomic = parseEconomicBenchmark(symbol);

    if (fallbackEconomic !== null)
      return { kind: 'economic', series: fallbackEconomic };

    throw new NotFoundError(InstrumentMessages.NOT_FOUND);
  }

  private async quotedBenchmarkOf(
    resolved: BenchmarkResolution,
    range: PriceRange
  ): Promise<QuotedBenchmark | undefined> {
    if (resolved === null) return undefined;

    if (resolved.kind === 'economic') {
      const fetchFrom =
        resolved.series === 'IPCA'
          ? addMonths(startOfMonth(range.from), -IPCA_FALLBACK_LOOKBACK_MONTHS)
          : range.from;
      const fetchTo = addDays(startOfDayInUtc(range.to), 1);
      const points = await this.getEconomicSeriesService.execute({
        series: resolved.series,
        from: fetchFrom,
        to: fetchTo
      });

      return economicBenchmarkOf(resolved.series, points, range.from, fetchTo);
    }

    const closes = await this.closesOf(resolved.instrument, range);

    return {
      symbol: resolved.instrument.symbol,
      name: resolved.instrument.name,
      currency: resolved.instrument.currency,
      closes
    };
  }

  private closesOf(
    instrument: Pick<Instrument, 'id' | 'currency'> &
      Partial<Pick<Instrument, 'fixedIncomeSpec'>>,
    range: PriceRange
  ): Promise<Array<DailyPrice>> {
    return this.getPriceHistoryService.execute({
      instrumentId: instrument.id,
      ...(instrument.fixedIncomeSpec !== undefined && {
        instrument: {
          id: instrument.id,
          currency: instrument.currency,
          fixedIncomeSpec: instrument.fixedIncomeSpec
        }
      }),
      ...range
    });
  }
}

namespace GetPortfolioPerformanceService {
  export type DTO = Record<'userId', string> &
    Record<'portfolioId', Portfolio['id']> &
    Record<'range', PerformanceRange> &
    Partial<Record<'benchmark' | 'symbol', string>> & {
      realReturn?: boolean;
    };
  export type Result = PortfolioPerformance & {
    realReturn?: boolean;
    inflationAvailable?: boolean;
    inflationAvailableThrough?: string | null;
    inflationEstimated?: boolean;
  };
}
