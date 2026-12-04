import {
  brazilianToday,
  isBrazilianBusinessDay,
  previousBrazilianBusinessDay
} from '@/domain/BrazilianCalendar';
import {
  addDays,
  addMonths,
  formatCalendarMonth,
  minDay,
  startOfMonth
} from '@/domain/CalendarDay';
import type { EconomicDataProvider } from '@/domain/EconomicDataProvider';
import type { PriceRange } from '@/domain/MarketDataProvider';
import type { EconomicIndex, EconomicSeriesPoint } from '@/domain/models';
import { startOfDayInUtc } from '@/domain/PriceHistory';
import type { EconomicSeriesRepository } from '@/infra/database';

const NEGATIVE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const IPCA_PUBLICATION_DAY_OF_MONTH = 15;
const RECENT_DAILY_WINDOW_DAYS = 7;
const RECENT_MONTHLY_WINDOW_MONTHS = 2;
const DEFAULT_SERIES_SOURCE = 'bcb-sgs';

export type EconomicSeriesStore = Pick<
  EconomicSeriesRepository,
  'getPoints' | 'recordPoints' | 'getSync' | 'recordSync'
>;

const expectedLatestOf = (series: EconomicIndex, now: Date): Date => {
  const today = brazilianToday(now);

  if (series === 'IPCA') {
    const currentMonth = startOfMonth(today);

    return today.getUTCDate() >= IPCA_PUBLICATION_DAY_OF_MONTH
      ? addMonths(currentMonth, -1)
      : addMonths(currentMonth, -2);
  }

  return previousBrazilianBusinessDay(today);
};

const missingDailyRangesOf = (
  stored: ReadonlyArray<EconomicSeriesPoint>,
  from: Date,
  coverableEnd: Date
): Array<PriceRange> => {
  if (coverableEnd.getTime() < from.getTime()) return [];

  const storedDays = new Set(
    stored.map(({ date }) => startOfDayInUtc(date).getTime())
  );
  const ranges: Array<PriceRange> = [];
  let spanStart: Date | null = null;
  let spanEnd: Date | null = null;
  let cursor = from;

  while (cursor.getTime() <= coverableEnd.getTime()) {
    if (isBrazilianBusinessDay(cursor)) {
      if (!storedDays.has(cursor.getTime())) {
        spanStart ??= cursor;
        spanEnd = cursor;
      } else if (spanStart !== null && spanEnd !== null) {
        ranges.push({ from: spanStart, to: addDays(spanEnd, 1) });
        spanStart = null;
        spanEnd = null;
      }
    }

    cursor = addDays(cursor, 1);
  }

  if (spanStart !== null && spanEnd !== null)
    ranges.push({ from: spanStart, to: addDays(spanEnd, 1) });

  return ranges;
};

const missingMonthlyRangesOf = (
  stored: ReadonlyArray<EconomicSeriesPoint>,
  from: Date,
  coverableEnd: Date
): Array<PriceRange> => {
  const firstMonth =
    from.getUTCDate() === 1 ? from : addMonths(startOfMonth(from), 1);

  if (coverableEnd.getTime() < firstMonth.getTime()) return [];

  const storedMonths = new Set(
    stored.map(({ date }) => formatCalendarMonth(startOfDayInUtc(date)))
  );
  const ranges: Array<PriceRange> = [];
  let spanStart: Date | null = null;
  let spanEnd: Date | null = null;
  let cursor = firstMonth;

  while (cursor.getTime() <= coverableEnd.getTime()) {
    if (!storedMonths.has(formatCalendarMonth(cursor))) {
      spanStart ??= cursor;
      spanEnd = cursor;
    } else if (spanStart !== null && spanEnd !== null) {
      ranges.push({ from: spanStart, to: addMonths(spanEnd, 1) });
      spanStart = null;
      spanEnd = null;
    }

    cursor = addMonths(cursor, 1);
  }

  if (spanStart !== null && spanEnd !== null)
    ranges.push({ from: spanStart, to: addMonths(spanEnd, 1) });

  return ranges;
};

const rangeInclusiveEndOf = (series: EconomicIndex, range: PriceRange) => {
  const lastDay = addDays(range.to, -1);

  return series === 'IPCA' ? startOfMonth(lastDay) : lastDay;
};

export class GetEconomicSeriesService {
  private static INSTANCE: GetEconomicSeriesService;
  private readonly repository: EconomicSeriesStore;
  private readonly provider: EconomicDataProvider;
  private readonly now: () => Date;

  private constructor(
    repository: EconomicSeriesStore,
    provider: EconomicDataProvider,
    now: () => Date
  ) {
    this.repository = repository;
    this.provider = provider;
    this.now = now;
  }

  static getInstance(
    repository: EconomicSeriesStore,
    provider: EconomicDataProvider,
    now: () => Date = () => new Date()
  ) {
    if (!GetEconomicSeriesService.INSTANCE)
      GetEconomicSeriesService.INSTANCE = new GetEconomicSeriesService(
        repository,
        provider,
        now
      );

    return GetEconomicSeriesService.INSTANCE;
  }

  static create(
    repository: EconomicSeriesStore,
    provider: EconomicDataProvider,
    now: () => Date = () => new Date()
  ) {
    return new GetEconomicSeriesService(repository, provider, now);
  }

  async execute({
    series,
    from,
    to
  }: GetEconomicSeriesService.DTO): Promise<Array<EconomicSeriesPoint>> {
    const normalizedFrom = startOfDayInUtc(from);
    const normalizedTo = startOfDayInUtc(to);

    if (normalizedTo.getTime() <= normalizedFrom.getTime()) return [];

    const readStored = () =>
      this.repository.getPoints({
        series,
        from: normalizedFrom,
        to: normalizedTo
      });

    const [stored, sync] = await Promise.all([
      readStored(),
      this.repository.getSync(series)
    ]);

    const now = this.now();
    const today = brazilianToday(now);
    const expectedLatest = expectedLatestOf(series, now);
    const requestedLast = addDays(normalizedTo, -1);
    const coverableEnd = minDay(
      series === 'IPCA' ? startOfMonth(requestedLast) : requestedLast,
      expectedLatest
    );

    const missingRanges =
      series === 'IPCA'
        ? missingMonthlyRangesOf(stored, normalizedFrom, coverableEnd)
        : missingDailyRangesOf(stored, normalizedFrom, coverableEnd);

    if (missingRanges.length === 0) return stored;

    const oldestStored =
      stored.length > 0 ? startOfDayInUtc(stored[0].date) : undefined;
    const isSyncFresh =
      sync !== null &&
      now.getTime() - sync.checkedAt.getTime() < NEGATIVE_CACHE_TTL_MS;
    const recentCutoff =
      series === 'IPCA'
        ? addMonths(startOfMonth(today), -RECENT_MONTHLY_WINDOW_MONTHS)
        : addDays(today, -RECENT_DAILY_WINDOW_DAYS);

    const rangesToFetch = missingRanges.filter((missing) => {
      if (sync === null) return true;

      const missEnd = rangeInclusiveEndOf(series, missing);

      if (sync.fetchedThrough.getTime() < missEnd.getTime()) return true;

      const afterOldestStored =
        oldestStored === undefined ||
        missing.from.getTime() >= oldestStored.getTime();

      if (!afterOldestStored) return true;

      if (isSyncFresh) return false;

      return (
        oldestStored === undefined ||
        missEnd.getTime() >= recentCutoff.getTime()
      );
    });

    if (rangesToFetch.length === 0) return stored;

    const results = await Promise.all(
      rangesToFetch.map(async (missing) => {
        const lookup = await this.provider.getSeries(series, missing);
        const rangeEnd = rangeInclusiveEndOf(series, missing);

        if (lookup.outcome !== 'quoted')
          return {
            outcome: lookup.outcome,
            rangeEnd,
            source: null,
            addedPoints: 0
          };

        const addedPoints =
          lookup.points.length > 0
            ? await this.repository.recordPoints({
                series,
                points: lookup.points
              })
            : 0;

        return {
          outcome: lookup.outcome,
          rangeEnd,
          source: lookup.points[0]?.source ?? null,
          addedPoints
        };
      })
    );

    const recordedPoints = results.reduce(
      (total, { addedPoints }) => total + addedPoints,
      0
    );

    let contiguousQuotedEnd: Date | null = null;
    let recordedSource = sync?.source ?? DEFAULT_SERIES_SOURCE;

    for (const result of results) {
      if (result.outcome !== 'quoted') break;

      contiguousQuotedEnd = result.rangeEnd;

      if (result.source !== null) recordedSource = result.source;
    }

    const allQuoted = results.every(({ outcome }) => outcome === 'quoted');
    const advancesWatermark =
      contiguousQuotedEnd !== null &&
      (sync === null ||
        contiguousQuotedEnd.getTime() > sync.fetchedThrough.getTime());

    if (contiguousQuotedEnd !== null && (allQuoted || advancesWatermark))
      await this.repository.recordSync({
        series,
        source: recordedSource,
        fetchedThrough: contiguousQuotedEnd,
        checkedAt: now
      });

    return recordedPoints > 0 ? readStored() : stored;
  }
}

namespace GetEconomicSeriesService {
  export type DTO = Record<'series', EconomicIndex> & PriceRange;
}
