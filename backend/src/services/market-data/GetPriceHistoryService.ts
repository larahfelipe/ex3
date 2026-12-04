import { InstrumentMessages } from '@/config';
import { brazilianToday } from '@/domain/BrazilianCalendar';
import {
  addDays,
  addMonths,
  minDay,
  parseCalendarDay,
  startOfMonth
} from '@/domain/CalendarDay';
import {
  FIXED_INCOME_QUOTE_SOURCE,
  fixedIncomeCurveSeries,
  requiredEconomicIndexOf,
  type FixedIncomeSeriesInput
} from '@/domain/FixedIncomeCurve';
import type {
  MarketDataProvider,
  PricedInstrument,
  PriceInterval,
  PriceRange
} from '@/domain/MarketDataProvider';
import type { FixedIncomeSpec, Instrument, MarketQuote } from '@/domain/models';
import { missingRangesOf, startOfDayInUtc } from '@/domain/PriceHistory';
import { NotFoundError } from '@/errors';
import type {
  InstrumentRepository,
  MarketQuoteRepository
} from '@/infra/database';

import type { GetEconomicSeriesService } from './GetEconomicSeriesService';

const DAILY_INTERVAL: PriceInterval = '1d';

type BackfilledInstrument = PricedInstrument & Pick<Instrument, 'id'>;

export type PriceHistoryInstrument = Pick<
  Instrument,
  'id' | 'currency' | 'fixedIncomeSpec'
>;

export class GetPriceHistoryService {
  private static INSTANCE: GetPriceHistoryService;
  private readonly instrumentRepository: InstrumentRepository;
  private readonly marketQuoteRepository: MarketQuoteRepository;
  private readonly marketDataProvider: MarketDataProvider;
  private readonly getEconomicSeriesService: GetEconomicSeriesService;
  private readonly now: () => Date;

  private constructor(
    instrumentRepository: InstrumentRepository,
    marketQuoteRepository: MarketQuoteRepository,
    marketDataProvider: MarketDataProvider,
    getEconomicSeriesService: GetEconomicSeriesService,
    now: () => Date
  ) {
    this.instrumentRepository = instrumentRepository;
    this.marketQuoteRepository = marketQuoteRepository;
    this.marketDataProvider = marketDataProvider;
    this.getEconomicSeriesService = getEconomicSeriesService;
    this.now = now;
  }

  static getInstance(
    instrumentRepository: InstrumentRepository,
    marketQuoteRepository: MarketQuoteRepository,
    marketDataProvider: MarketDataProvider,
    getEconomicSeriesService: GetEconomicSeriesService,
    now: () => Date = () => new Date()
  ) {
    if (!GetPriceHistoryService.INSTANCE)
      GetPriceHistoryService.INSTANCE = new GetPriceHistoryService(
        instrumentRepository,
        marketQuoteRepository,
        marketDataProvider,
        getEconomicSeriesService,
        now
      );

    return GetPriceHistoryService.INSTANCE;
  }

  static create(
    instrumentRepository: InstrumentRepository,
    marketQuoteRepository: MarketQuoteRepository,
    marketDataProvider: MarketDataProvider,
    getEconomicSeriesService: GetEconomicSeriesService,
    now: () => Date = () => new Date()
  ) {
    return new GetPriceHistoryService(
      instrumentRepository,
      marketQuoteRepository,
      marketDataProvider,
      getEconomicSeriesService,
      now
    );
  }

  async execute({
    instrumentId,
    from,
    to,
    instrument: preloadedInstrument
  }: GetPriceHistoryService.DTO): Promise<GetPriceHistoryService.Result> {
    if (preloadedInstrument?.fixedIncomeSpec)
      return this.fixedIncomeClosesOf(
        preloadedInstrument,
        preloadedInstrument.fixedIncomeSpec,
        { from, to }
      );

    let loadedInstrument: Instrument | null | undefined;

    if (preloadedInstrument?.fixedIncomeSpec === undefined) {
      loadedInstrument = await this.instrumentRepository.getById(instrumentId);

      if (loadedInstrument?.fixedIncomeSpec)
        return this.fixedIncomeClosesOf(
          loadedInstrument,
          loadedInstrument.fixedIncomeSpec,
          { from, to }
        );
    }

    const storedCloses = () =>
      this.marketQuoteRepository.getDailyCloses({ instrumentId, from, to });

    const stored = await storedCloses();
    const missingRanges = missingRangesOf(stored, { from, to }, this.now());

    if (missingRanges.length === 0) return stored;

    const instrument =
      loadedInstrument !== undefined
        ? loadedInstrument
        : await this.instrumentRepository.getById(instrumentId);

    if (!instrument) throw new NotFoundError(InstrumentMessages.NOT_FOUND);

    await Promise.all(
      missingRanges.map((missing) => this.backfill(instrument, missing))
    );

    return storedCloses();
  }

  private async fixedIncomeClosesOf(
    instrument: Pick<Instrument, 'id' | 'currency'>,
    spec: FixedIncomeSpec,
    range: PriceRange
  ): Promise<Array<MarketQuote>> {
    const index = requiredEconomicIndexOf(spec.indexer);
    const issue = parseCalendarDay(spec.issueDate);
    const start = startOfDayInUtc(range.from);
    const end = minDay(startOfDayInUtc(range.to), brazilianToday(this.now()));
    const economicSeries: FixedIncomeSeriesInput = {};

    if (index !== null && issue !== null) {
      const fetchFrom =
        index === 'IPCA' ? addMonths(startOfMonth(issue), -3) : issue;

      economicSeries[index] = await this.getEconomicSeriesService.execute({
        series: index,
        from: fetchFrom,
        to: addDays(end, 1)
      });
    }

    const curve = fixedIncomeCurveSeries(spec, end, economicSeries);
    const currency = instrument.currency ?? 'BRL';

    return curve
      .filter(
        ({ timestamp }) =>
          timestamp.getTime() >= start.getTime() &&
          timestamp.getTime() <= end.getTime()
      )
      .map(({ timestamp, price }) => ({
        id: `${instrument.id}:${timestamp.toISOString()}`,
        instrumentId: instrument.id,
        price,
        currency,
        source: FIXED_INCOME_QUOTE_SOURCE,
        timestamp,
        createdAt: timestamp
      }));
  }

  private async backfill(instrument: BackfilledInstrument, range: PriceRange) {
    const lookup = await this.marketDataProvider.getHistoricalPrices(
      instrument,
      range,
      DAILY_INTERVAL
    );

    if (lookup.outcome !== 'quoted') return;

    await this.marketQuoteRepository.recordDailyCloses({
      instrumentId: instrument.id,
      prices: lookup.prices
    });
  }
}

namespace GetPriceHistoryService {
  export type DTO = Record<'instrumentId', Instrument['id']> &
    PriceRange & {
      instrument?: PriceHistoryInstrument;
    };
  export type Result = Array<MarketQuote>;
}
