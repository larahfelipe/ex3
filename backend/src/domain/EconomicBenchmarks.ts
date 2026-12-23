import type { Prisma } from '@prisma/client';

import { EconomicIndexes } from '@/config/Constants';

import {
  ipcaDailyBusinessDayFactor,
  isBrazilianBusinessDay
} from './BrazilianCalendar';
import { addDays, formatCalendarDay } from './CalendarDay';
import type { EconomicRatePoint } from './FixedIncomeCurve';
import type { EconomicIndex } from './models';
import { performanceStatisticsOf } from './PerformanceStatistics';
import type {
  BenchmarkPoint,
  DailyPrice,
  PerformancePoint,
  PerformanceSummary,
  PortfolioPerformance,
  QuotedBenchmark
} from './PortfolioPerformance';
import { truncateToColumnScale, ValuationDecimal } from './PositionValuation';
import { startOfDayInUtc } from './PriceHistory';

export const ECONOMIC_BENCHMARK_PREFIX = 'series:';

const ONE = new ValuationDecimal(1);
const HUNDRED = new ValuationDecimal(100);
const INDEX_BASE = new ValuationDecimal(100);

const BENCHMARK_NAMES: Record<EconomicIndex, string> = {
  CDI: 'CDI',
  SELIC: 'Selic',
  IPCA: 'IPCA'
};

export const isEconomicBenchmark = (symbol: string): symbol is EconomicIndex =>
  Object.hasOwn(EconomicIndexes, symbol);

export const parseExplicitEconomicBenchmark = (
  symbol: string
): EconomicIndex | null => {
  const trimmed = symbol.trim();

  if (!trimmed.toLowerCase().startsWith(ECONOMIC_BENCHMARK_PREFIX)) return null;

  const candidate = trimmed
    .slice(ECONOMIC_BENCHMARK_PREFIX.length)
    .toUpperCase();

  return isEconomicBenchmark(candidate) ? candidate : null;
};

export const parseEconomicBenchmark = (
  symbol: string
): EconomicIndex | null => {
  const explicit = parseExplicitEconomicBenchmark(symbol);

  if (explicit !== null) return explicit;

  const normalized = symbol.trim().toUpperCase();

  return isEconomicBenchmark(normalized) ? normalized : null;
};

const monthKeyOf = (day: Date) => formatCalendarDay(day).slice(0, 7);

type IndexedIpcaMonth = {
  monthKey: string;
  value: Prisma.Decimal;
};

type BuiltIpcaSeries = {
  closes: Array<DailyPrice>;
  availableThrough: string | null;
  estimated: boolean;
};

const sortedIpcaMonthsOf = (
  points: ReadonlyArray<EconomicRatePoint>
): Array<IndexedIpcaMonth> => {
  const byMonth = new Map<string, IndexedIpcaMonth>();

  for (const { date, value } of points) {
    const monthKey = monthKeyOf(startOfDayInUtc(date));

    byMonth.set(monthKey, { monthKey, value: new ValuationDecimal(value) });
  }

  return [...byMonth.values()].toSorted((a, b) =>
    a.monthKey < b.monthKey ? -1 : a.monthKey > b.monthKey ? 1 : 0
  );
};

const latestIpcaBefore = (
  sorted: ReadonlyArray<IndexedIpcaMonth>,
  monthKey: string
): IndexedIpcaMonth | undefined => {
  let candidate: IndexedIpcaMonth | undefined;

  for (const point of sorted) {
    if (point.monthKey >= monthKey) break;

    candidate = point;
  }

  return candidate;
};

const buildIpcaIndexSeries = (
  points: ReadonlyArray<EconomicRatePoint>,
  start: Date,
  end: Date
): BuiltIpcaSeries => {
  if (end.getTime() <= start.getTime() || points.length === 0)
    return { closes: [], availableThrough: null, estimated: false };

  const sorted = sortedIpcaMonthsOf(points);
  const byMonth = new Map(sorted.map((entry) => [entry.monthKey, entry]));

  type ResolvedMonth = {
    factor: Prisma.Decimal;
    sourceMonth: string;
    estimated: boolean;
  };
  const monthCache = new Map<string, ResolvedMonth | null>();

  const resolveMonth = (day: Date): ResolvedMonth | null => {
    const key = monthKeyOf(day);
    const cached = monthCache.get(key);

    if (cached !== undefined) return cached;

    const exact = byMonth.get(key);
    const year = day.getUTCFullYear();
    const monthIndex = day.getUTCMonth();

    let resolved: ResolvedMonth | null;

    if (exact !== undefined) {
      resolved = {
        factor: ipcaDailyBusinessDayFactor(exact.value, year, monthIndex),
        sourceMonth: exact.monthKey,
        estimated: false
      };
    } else {
      const fallback = latestIpcaBefore(sorted, key);

      resolved =
        fallback !== undefined
          ? {
              factor: ipcaDailyBusinessDayFactor(
                fallback.value,
                year,
                monthIndex
              ),
              sourceMonth: fallback.monthKey,
              estimated: true
            }
          : null;
    }

    monthCache.set(key, resolved);

    return resolved;
  };

  const closes: Array<DailyPrice> = [];
  let level = INDEX_BASE;
  let availableThrough: string | null = null;
  let estimated = false;
  let cursor = start;

  while (cursor.getTime() < end.getTime()) {
    const resolved = resolveMonth(cursor);

    if (resolved !== null) {
      if (availableThrough === null || resolved.sourceMonth > availableThrough)
        availableThrough = resolved.sourceMonth;

      if (resolved.estimated) estimated = true;

      if (closes.length > 0 && isBrazilianBusinessDay(cursor))
        level = level.mul(resolved.factor);

      closes.push({
        timestamp: cursor,
        price: truncateToColumnScale(level).toFixed()
      });
    }

    cursor = addDays(cursor, 1);
  }

  return { closes, availableThrough, estimated };
};

export const buildEconomicIndexCloses = (
  series: EconomicIndex,
  points: ReadonlyArray<EconomicRatePoint>,
  from: Date,
  to: Date
): Array<DailyPrice> => {
  const start = startOfDayInUtc(from);
  const end = startOfDayInUtc(to);

  if (end.getTime() <= start.getTime() || points.length === 0) return [];

  if (series === 'IPCA') return buildIpcaIndexSeries(points, start, end).closes;

  const closes: Array<DailyPrice> = [];
  let level = INDEX_BASE;
  const byDay = new Map(
    points.map(({ date, value }) => [
      startOfDayInUtc(date).getTime(),
      new ValuationDecimal(value)
    ])
  );
  let cursor = start;
  let started = false;

  while (cursor.getTime() < end.getTime()) {
    const rate = byDay.get(cursor.getTime());

    if (rate !== undefined) {
      if (started) level = level.mul(ONE.add(rate.div(HUNDRED)));
      else started = true;

      closes.push({
        timestamp: cursor,
        price: truncateToColumnScale(level).toFixed()
      });
    } else if (started) {
      closes.push({
        timestamp: cursor,
        price: truncateToColumnScale(level).toFixed()
      });
    }

    cursor = addDays(cursor, 1);
  }

  return closes;
};

export const economicBenchmarkOf = (
  series: EconomicIndex,
  points: ReadonlyArray<EconomicRatePoint>,
  from: Date,
  to: Date
): QuotedBenchmark => ({
  symbol: series,
  name: BENCHMARK_NAMES[series],
  currency: 'BRL',
  closes: buildEconomicIndexCloses(series, points, from, to)
});

const deflateReturn = (
  nominalTwr: string,
  inflationFactor: ReturnType<typeof ONE.add>
) =>
  truncateToColumnScale(
    ONE.add(nominalTwr).div(inflationFactor).sub(ONE)
  ).toFixed();

export type RealReturnPortfolioPerformance = PortfolioPerformance & {
  realReturn: boolean;
  inflationAvailable: boolean;
  inflationAvailableThrough: string | null;
  inflationEstimated: boolean;
};

export const applyRealReturnDeflation = (
  performance: PortfolioPerformance,
  ipcaPoints: ReadonlyArray<EconomicRatePoint>
): RealReturnPortfolioPerformance => {
  if (performance.series.length === 0)
    return {
      ...performance,
      realReturn: true,
      inflationAvailable: false,
      inflationAvailableThrough: null,
      inflationEstimated: false
    };

  const firstDay = startOfDayInUtc(performance.series[0].date);
  const lastDay = startOfDayInUtc(
    performance.series[performance.series.length - 1].date
  );
  const ipca = buildIpcaIndexSeries(ipcaPoints, firstDay, addDays(lastDay, 1));
  const levelByDay = new Map(
    ipca.closes.map(({ timestamp, price }) => [
      startOfDayInUtc(timestamp).getTime(),
      new ValuationDecimal(price)
    ])
  );
  const openingLevel = levelByDay.get(firstDay.getTime());

  if (openingLevel === undefined || openingLevel.isZero())
    return {
      ...performance,
      realReturn: true,
      inflationAvailable: false,
      inflationAvailableThrough: null,
      inflationEstimated: false
    };

  let lastKnownLevel = openingLevel;
  const factorFor = (date: Date) => {
    const level = levelByDay.get(startOfDayInUtc(date).getTime());

    if (level !== undefined) lastKnownLevel = level;

    return lastKnownLevel.div(openingLevel);
  };

  const deflatedSeries: Array<PerformancePoint> = performance.series.map(
    (point) => ({
      ...point,
      twr: deflateReturn(point.twr, factorFor(point.date))
    })
  );

  lastKnownLevel = openingLevel;
  const deflatedBenchmark =
    performance.benchmark === undefined
      ? undefined
      : {
          ...performance.benchmark,
          series: performance.benchmark.series.map((point): BenchmarkPoint => ({
            ...point,
            twr: deflateReturn(point.twr, factorFor(point.date))
          }))
        };

  const lastDeflated = deflatedSeries.at(-1);
  const summary: PerformanceSummary | undefined =
    performance.summary && lastDeflated
      ? { ...performance.summary, twr: lastDeflated.twr }
      : performance.summary;
  const { statistics: _nominalStatistics, ...nominal } = performance;
  const statistics = performanceStatisticsOf(deflatedSeries, {
    moneyWeighted: false
  });

  return {
    ...nominal,
    series: deflatedSeries,
    ...(summary && { summary }),
    ...(statistics && { statistics }),
    ...(deflatedBenchmark && { benchmark: deflatedBenchmark }),
    realReturn: true,
    inflationAvailable: true,
    inflationAvailableThrough: ipca.availableThrough,
    inflationEstimated: ipca.estimated
  };
};
