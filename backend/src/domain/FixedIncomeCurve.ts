import type { Prisma } from '@prisma/client';

import { TransactionTypes } from '@/config/Constants';

import {
  ipcaDailyBusinessDayFactor,
  isBrazilianBusinessDay,
  previousBrazilianBusinessDay
} from './BrazilianCalendar';
import { addDays, formatCalendarDay, parseCalendarDay } from './CalendarDay';
import type { Quote } from './MarketDataProvider';
import type {
  EconomicIndex,
  FixedIncomeCurveStatus,
  FixedIncomeIndex,
  FixedIncomeSpec
} from './models';
import type { DailyPrice } from './PortfolioPerformance';
import type { LedgerEntry } from './PositionLedger';
import { truncateToColumnScale, ValuationDecimal } from './PositionValuation';
import { startOfDayInUtc } from './PriceHistory';

export const FIXED_INCOME_QUOTE_SOURCE = 'fixed-income-curve';

export type EconomicRatePoint = {
  date: Date;
  value: string;
};

export type FixedIncomeSeriesInput = Partial<
  Record<EconomicIndex, ReadonlyArray<EconomicRatePoint>>
>;

export type FixedIncomeCurveEvaluation = {
  series: Array<DailyPrice>;
  status: FixedIncomeCurveStatus;
};

export type FixedIncomeCurveResult = {
  quote: Quote | null;
  status: FixedIncomeCurveStatus;
};

export type FixedIncomeLot = {
  quantity: string;
  costPerUnit: string;
  acquiredAt: Date;
};

export type FixedIncomeTaxEstimate = {
  taxRate: string;
  estimatedTax: string;
  netMarketValue: string;
  holdingDays: number;
};

const BUSINESS_DAYS_PER_YEAR = new ValuationDecimal(252);
const ONE = new ValuationDecimal(1);
const HUNDRED = new ValuationDecimal(100);
const ZERO = new ValuationDecimal(0);
const MILLISECONDS_PER_DAY = 86_400_000;

const EMPTY_CURVE_STATUS: FixedIncomeCurveStatus = {
  lastIndexDate: null,
  isPartial: false,
  isEstimated: false
};

const annualRateToDailyFactor = (annualPercent: Prisma.Decimal) =>
  ONE.add(annualPercent.div(HUNDRED)).pow(ONE.div(BUSINESS_DAYS_PER_YEAR));

const monthKeyOf = (day: Date) => formatCalendarDay(day).slice(0, 7);

const dailyRateMapOf = (points: ReadonlyArray<EconomicRatePoint> | undefined) =>
  new Map(
    (points ?? []).map(({ date, value }) => [
      startOfDayInUtc(date).getTime(),
      new ValuationDecimal(value)
    ])
  );

type IndexedIpcaPoint = {
  monthKey: string;
  dateStr: string;
  value: Prisma.Decimal;
};

const sortedIpcaPointsOf = (
  points: ReadonlyArray<EconomicRatePoint> | undefined
): Array<IndexedIpcaPoint> => {
  const byMonth = new Map<string, IndexedIpcaPoint>();

  for (const { date, value } of points ?? []) {
    const normalized = startOfDayInUtc(date);
    const dateStr = formatCalendarDay(normalized);
    const monthKey = dateStr.slice(0, 7);

    byMonth.set(monthKey, {
      monthKey,
      dateStr,
      value: new ValuationDecimal(value)
    });
  }

  return [...byMonth.values()].toSorted((a, b) =>
    a.monthKey < b.monthKey ? -1 : a.monthKey > b.monthKey ? 1 : 0
  );
};

const latestIpcaBefore = (
  sorted: ReadonlyArray<IndexedIpcaPoint>,
  monthKey: string
): IndexedIpcaPoint | undefined => {
  let candidate: IndexedIpcaPoint | undefined;

  for (const point of sorted) {
    if (point.monthKey >= monthKey) break;

    candidate = point;
  }

  return candidate;
};

export const requiredEconomicIndexOf = (
  indexer: FixedIncomeIndex
): EconomicIndex | null => {
  switch (indexer) {
    case 'PREFIXED':
      return null;
    case 'CDI_PERCENT':
    case 'CDI_PLUS':
      return 'CDI';
    case 'SELIC_PLUS':
      return 'SELIC';
    case 'IPCA_PLUS':
      return 'IPCA';
  }
};

export const evaluateFixedIncomeCurve = (
  spec: Pick<
    FixedIncomeSpec,
    'indexer' | 'rate' | 'issueDate' | 'maturityDate'
  >,
  asOf: Date,
  economicSeries: FixedIncomeSeriesInput
): FixedIncomeCurveEvaluation => {
  const issue = parseCalendarDay(spec.issueDate);

  if (issue === null) return { series: [], status: { ...EMPTY_CURVE_STATUS } };

  const target = startOfDayInUtc(asOf);
  const maturity =
    spec.maturityDate === null ? null : parseCalendarDay(spec.maturityDate);
  const end =
    maturity !== null && maturity.getTime() < target.getTime()
      ? maturity
      : target;

  if (end.getTime() < issue.getTime())
    return { series: [], status: { ...EMPTY_CURVE_STATUS } };

  const rate = new ValuationDecimal(spec.rate);
  const dailyFixedFactor =
    spec.indexer === 'PREFIXED' ||
    spec.indexer === 'CDI_PLUS' ||
    spec.indexer === 'SELIC_PLUS' ||
    spec.indexer === 'IPCA_PLUS'
      ? annualRateToDailyFactor(rate)
      : ONE;
  const cdiFactor = spec.indexer === 'CDI_PERCENT' ? rate.div(HUNDRED) : ONE;

  const cdiByDay = dailyRateMapOf(economicSeries.CDI);
  const selicByDay = dailyRateMapOf(economicSeries.SELIC);
  const sortedIpca = sortedIpcaPointsOf(economicSeries.IPCA);
  const ipcaByMonth = new Map(
    sortedIpca.map((entry) => [entry.monthKey, entry])
  );

  type ResolvedIpcaMonth = {
    factor: Prisma.Decimal;
    estimated: boolean;
    missing: boolean;
    sourceDateStr: string | null;
  };
  const ipcaMonthCache = new Map<string, ResolvedIpcaMonth>();

  const resolveIpcaMonth = (day: Date): ResolvedIpcaMonth => {
    const key = monthKeyOf(day);
    const cached = ipcaMonthCache.get(key);

    if (cached !== undefined) return cached;

    const exact = ipcaByMonth.get(key);
    const year = day.getUTCFullYear();
    const monthIndex = day.getUTCMonth();

    let resolved: ResolvedIpcaMonth;

    if (exact !== undefined) {
      resolved = {
        factor: ipcaDailyBusinessDayFactor(exact.value, year, monthIndex),
        estimated: false,
        missing: false,
        sourceDateStr: exact.dateStr
      };
    } else {
      const fallback = latestIpcaBefore(sortedIpca, key);

      resolved =
        fallback !== undefined
          ? {
              factor: ipcaDailyBusinessDayFactor(
                fallback.value,
                year,
                monthIndex
              ),
              estimated: true,
              missing: false,
              sourceDateStr: fallback.dateStr
            }
          : {
              factor: ONE,
              estimated: false,
              missing: true,
              sourceDateStr: null
            };
    }

    ipcaMonthCache.set(key, resolved);

    return resolved;
  };

  let lastIndexDate: string | null = null;
  let isPartial = false;
  let isEstimated = false;

  const recordIndexDate = (dateStr: string) => {
    if (lastIndexDate === null || dateStr > lastIndexDate)
      lastIndexDate = dateStr;
  };

  const series: Array<DailyPrice> = [];
  let price = ONE;
  let cursor = issue;

  while (cursor.getTime() <= end.getTime()) {
    if (cursor.getTime() > issue.getTime() && isBrazilianBusinessDay(cursor)) {
      if (spec.indexer === 'PREFIXED') {
        price = price.mul(dailyFixedFactor);
      } else if (
        spec.indexer === 'CDI_PERCENT' ||
        spec.indexer === 'CDI_PLUS' ||
        spec.indexer === 'SELIC_PLUS'
      ) {
        // ANBIMA D-1 convention: day D accrues the DI/Selic rate published for the previous business day.
        const rateDay = previousBrazilianBusinessDay(cursor);

        if (rateDay.getTime() >= issue.getTime()) {
          const rateMap = spec.indexer === 'SELIC_PLUS' ? selicByDay : cdiByDay;
          const dailyRate = rateMap.get(rateDay.getTime());

          if (dailyRate !== undefined) {
            recordIndexDate(formatCalendarDay(rateDay));

            if (spec.indexer === 'CDI_PERCENT')
              price = price.mul(ONE.add(dailyRate.div(HUNDRED).mul(cdiFactor)));
            else
              price = price
                .mul(ONE.add(dailyRate.div(HUNDRED)))
                .mul(dailyFixedFactor);
          } else {
            isPartial = true;
          }
        }
      } else if (spec.indexer === 'IPCA_PLUS') {
        const resolved = resolveIpcaMonth(cursor);

        if (resolved.missing) isPartial = true;
        if (resolved.estimated) isEstimated = true;
        if (resolved.sourceDateStr !== null)
          recordIndexDate(resolved.sourceDateStr);

        price = price.mul(dailyFixedFactor).mul(resolved.factor);
      }
    }

    series.push({
      timestamp: cursor,
      price: truncateToColumnScale(price).toFixed()
    });
    cursor = addDays(cursor, 1);
  }

  return {
    series,
    status: { lastIndexDate, isPartial, isEstimated }
  };
};

export const fixedIncomeCurveSeries = (
  spec: Pick<
    FixedIncomeSpec,
    'indexer' | 'rate' | 'issueDate' | 'maturityDate'
  >,
  asOf: Date,
  economicSeries: FixedIncomeSeriesInput
): Array<DailyPrice> =>
  evaluateFixedIncomeCurve(spec, asOf, economicSeries).series;

export const fixedIncomeQuoteWithStatusOf = (
  spec: Pick<
    FixedIncomeSpec,
    'indexer' | 'rate' | 'issueDate' | 'maturityDate'
  >,
  currency: string,
  asOf: Date,
  economicSeries: FixedIncomeSeriesInput
): FixedIncomeCurveResult => {
  const { series, status } = evaluateFixedIncomeCurve(
    spec,
    asOf,
    economicSeries
  );
  const latest = series.at(-1);

  if (latest === undefined) return { quote: null, status };

  const previous = series.length > 1 ? series.at(-2) : undefined;

  return {
    quote: {
      price: latest.price,
      currency,
      timestamp: latest.timestamp,
      source: FIXED_INCOME_QUOTE_SOURCE,
      ...(previous !== undefined && { previousClose: previous.price })
    },
    status
  };
};

export const fixedIncomeQuoteOf = (
  spec: Pick<
    FixedIncomeSpec,
    'indexer' | 'rate' | 'issueDate' | 'maturityDate'
  >,
  currency: string,
  asOf: Date,
  economicSeries: FixedIncomeSeriesInput
): Quote | null =>
  fixedIncomeQuoteWithStatusOf(spec, currency, asOf, economicSeries).quote;

export const regressiveTaxRateOf = (holdingDays: number): Prisma.Decimal => {
  if (holdingDays <= 180) return new ValuationDecimal('0.225');
  if (holdingDays <= 360) return new ValuationDecimal('0.2');
  if (holdingDays <= 720) return new ValuationDecimal('0.175');

  return new ValuationDecimal('0.15');
};

const holdingDaysBetween = (since: Date, asOf: Date) =>
  Math.max(
    0,
    Math.floor(
      (startOfDayInUtc(asOf).getTime() - startOfDayInUtc(since).getTime()) /
        MILLISECONDS_PER_DAY
    )
  );

export const estimateFixedIncomeTax = (params: {
  marketValue: string;
  investedValue: string;
  isTaxExempt: boolean;
  since: Date;
  asOf: Date;
}): FixedIncomeTaxEstimate => {
  const market = new ValuationDecimal(params.marketValue);
  const invested = new ValuationDecimal(params.investedValue);
  const holdingDays = holdingDaysBetween(params.since, params.asOf);

  if (params.isTaxExempt)
    return {
      taxRate: '0',
      estimatedTax: '0',
      netMarketValue: truncateToColumnScale(market).toFixed(),
      holdingDays
    };

  const gain = market.sub(invested);
  const taxRate = regressiveTaxRateOf(holdingDays);
  const estimatedTax = gain.gt(ZERO)
    ? truncateToColumnScale(gain.mul(taxRate))
    : ZERO;

  return {
    taxRate: taxRate.toFixed(),
    estimatedTax: estimatedTax.toFixed(),
    netMarketValue: truncateToColumnScale(market.sub(estimatedTax)).toFixed(),
    holdingDays
  };
};

const byRecordingOrder = (a?: bigint, b?: bigint) =>
  a === undefined || b === undefined
    ? Number(a === undefined) - Number(b === undefined)
    : Number(a > b) - Number(a < b);

const byLedgerOrder = (a: LedgerEntry, b: LedgerEntry) =>
  a.executedAt.getTime() - b.executedAt.getTime() ||
  byRecordingOrder(a.sequence, b.sequence);

export const buildFifoOpenLots = (
  ledger: ReadonlyArray<LedgerEntry>
): Array<FixedIncomeLot> => {
  const openLots: Array<{
    quantity: Prisma.Decimal;
    costPerUnit: Prisma.Decimal;
    acquiredAt: Date;
  }> = [];

  for (const entry of ledger.toSorted(byLedgerOrder)) {
    const entryQuantity = new ValuationDecimal(entry.quantity);

    if (
      entry.type === TransactionTypes.BUY ||
      entry.type === TransactionTypes.BONUS ||
      entry.type === TransactionTypes.TRANSFER_IN
    ) {
      if (entryQuantity.lte(ZERO)) continue;

      const totalCost = entryQuantity
        .mul(entry.unitPrice)
        .add(entry.fees)
        .add(entry.taxes);

      openLots.push({
        quantity: entryQuantity,
        costPerUnit: totalCost.div(entryQuantity),
        acquiredAt: entry.executedAt
      });
    } else if (
      entry.type === TransactionTypes.SELL ||
      entry.type === TransactionTypes.TRANSFER_OUT
    ) {
      let remaining = entryQuantity;

      while (remaining.gt(ZERO) && openLots.length > 0) {
        const head = openLots[0];

        if (head.quantity.lte(remaining)) {
          remaining = remaining.sub(head.quantity);
          openLots.shift();
        } else {
          head.quantity = head.quantity.sub(remaining);
          remaining = ZERO;
        }
      }
    } else if (entry.type === TransactionTypes.SPLIT) {
      if (entryQuantity.gt(ZERO) && openLots.length > 0) {
        const totalQuantity = openLots.reduce(
          (sum, lot) => sum.add(lot.quantity),
          ZERO
        );
        const splitCharges = new ValuationDecimal(entry.fees).add(entry.taxes);

        for (const lot of openLots) {
          const lotCharges = totalQuantity.isZero()
            ? ZERO
            : splitCharges.mul(lot.quantity).div(totalQuantity);
          const nextQuantity = lot.quantity.mul(entryQuantity);

          if (nextQuantity.gt(ZERO)) {
            lot.costPerUnit = lot.quantity
              .mul(lot.costPerUnit)
              .add(lotCharges)
              .div(nextQuantity);
            lot.quantity = nextQuantity;
          }
        }
      }
    }
  }

  return openLots
    .filter(({ quantity }) => quantity.gt(ZERO))
    .map(({ quantity, costPerUnit, acquiredAt }) => ({
      quantity: truncateToColumnScale(quantity).toFixed(),
      costPerUnit: truncateToColumnScale(costPerUnit).toFixed(),
      acquiredAt
    }));
};

export const estimateFixedIncomeTaxByLots = (params: {
  lots: ReadonlyArray<FixedIncomeLot>;
  marketValue: string;
  investedValue: string;
  isTaxExempt: boolean;
  fallbackSince: Date;
  asOf: Date;
}): FixedIncomeTaxEstimate => {
  const openLots = params.lots
    .map((lot) => ({
      quantity: new ValuationDecimal(lot.quantity),
      costPerUnit: new ValuationDecimal(lot.costPerUnit),
      acquiredAt: lot.acquiredAt
    }))
    .filter(({ quantity }) => quantity.gt(ZERO));

  if (openLots.length === 0)
    return estimateFixedIncomeTax({
      marketValue: params.marketValue,
      investedValue: params.investedValue,
      isTaxExempt: params.isTaxExempt,
      since: params.fallbackSince,
      asOf: params.asOf
    });

  const market = new ValuationDecimal(params.marketValue);
  const totalQuantity = openLots.reduce(
    (sum, lot) => sum.add(lot.quantity),
    ZERO
  );

  let weightedHoldingDays = ZERO;
  let weightedRate = ZERO;
  let rawTotalTax = ZERO;
  let totalPositiveGain = ZERO;

  for (const lot of openLots) {
    const lotDays = holdingDaysBetween(lot.acquiredAt, params.asOf);
    const lotRate = params.isTaxExempt ? ZERO : regressiveTaxRateOf(lotDays);
    const lotMarket = market.mul(lot.quantity).div(totalQuantity);
    const lotInvested = lot.quantity.mul(lot.costPerUnit);
    const lotGain = lotMarket.sub(lotInvested);

    weightedHoldingDays = weightedHoldingDays.add(lot.quantity.mul(lotDays));
    weightedRate = weightedRate.add(lot.quantity.mul(lotRate));

    if (!params.isTaxExempt && lotGain.gt(ZERO)) {
      totalPositiveGain = totalPositiveGain.add(lotGain);
      rawTotalTax = rawTotalTax.add(lotGain.mul(lotRate));
    }
  }

  const holdingDays = Math.round(
    weightedHoldingDays.div(totalQuantity).toNumber()
  );

  if (params.isTaxExempt)
    return {
      taxRate: '0',
      estimatedTax: '0',
      netMarketValue: truncateToColumnScale(market).toFixed(),
      holdingDays
    };

  const estimatedTax = truncateToColumnScale(rawTotalTax);
  const taxRate =
    openLots.length === 1
      ? regressiveTaxRateOf(
          holdingDaysBetween(openLots[0].acquiredAt, params.asOf)
        )
      : totalPositiveGain.gt(ZERO)
        ? truncateToColumnScale(rawTotalTax.div(totalPositiveGain))
        : truncateToColumnScale(weightedRate.div(totalQuantity));

  return {
    taxRate: taxRate.toFixed(),
    estimatedTax: estimatedTax.toFixed(),
    netMarketValue: truncateToColumnScale(market.sub(estimatedTax)).toFixed(),
    holdingDays
  };
};
