import { Prisma } from '@prisma/client';

import { DecimalColumn } from '@/config/Constants';

import type { PerformancePoint } from './PortfolioPerformance';
import { truncateToColumnScale } from './PositionValuation';

const MILLISECONDS_PER_DAY = 86_400_000;
const DAYS_PER_YEAR = 365;

export const MIN_VOLATILITY_RETURNS = 20;

const GROWTH_GRID_MIN_EXPONENT = -2;
const GROWTH_GRID_MAX_EXPONENT = 2;
const GROWTH_GRID_STEPS_PER_DECADE = 12;
const MAX_REFINEMENT_STEPS = 200;

const StatisticsDecimal = Prisma.Decimal.clone({
  precision: 40,
  rounding: Prisma.Decimal.ROUND_HALF_EVEN
});

type StatisticsDecimal = InstanceType<typeof StatisticsDecimal>;

const ZERO = new StatisticsDecimal(0);
const ONE = new StatisticsDecimal(1);
const ROOT_TOLERANCE = new StatisticsDecimal('1e-30');

export type StatisticsPoint = Pick<
  PerformancePoint,
  'date' | 'value' | 'netContribution' | 'twr'
>;

export type PerformanceDrawdown = Record<'max' | 'current', string> &
  Partial<Record<'peakOn' | 'troughOn' | 'recoveredOn', Date>>;

export type PerformanceVolatility = Record<'annualized', string> &
  Record<'observations', number>;

export type PerformanceAnnualizedTwr = Record<'since', Date> &
  Record<'days', number> &
  Record<'annualized', string>;

export type PerformanceMoneyWeightedReturn = Record<'since', Date> &
  Record<'days', number> &
  Record<'periodReturn', string> &
  Partial<Record<'annualized', string>>;

export type PerformanceStatistics = Record<'drawdown', PerformanceDrawdown> &
  Partial<Record<'annualizedTwr', PerformanceAnnualizedTwr>> &
  Partial<Record<'moneyWeighted', PerformanceMoneyWeightedReturn>> &
  Partial<Record<'volatility', PerformanceVolatility>>;

export type StatisticsOptions = Record<'moneyWeighted', boolean>;

const outputOf = (value: StatisticsDecimal) =>
  truncateToColumnScale(value).toFixed();

const solvedOutputOf = (value: StatisticsDecimal) =>
  value
    .toDecimalPlaces(DecimalColumn.SCALE, StatisticsDecimal.ROUND_HALF_EVEN)
    .toFixed();

const dayIndexOf = (date: Date, origin: Date) =>
  Math.round((date.getTime() - origin.getTime()) / MILLISECONDS_PER_DAY);

const wealthOf = ({ twr }: StatisticsPoint) => ONE.add(twr);

const annualizedGrowthOf = (growth: StatisticsDecimal, days: number) =>
  growth.isNegative()
    ? undefined
    : growth.pow(new StatisticsDecimal(DAYS_PER_YEAR).div(days)).sub(ONE);

const drawdownOf = (
  series: ReadonlyArray<StatisticsPoint>
): PerformanceDrawdown => {
  let peak = wealthOf(series[0]);
  let peakOn = series[0].date;
  let max = ZERO;
  let maxPeak = peak;
  let maxPeakOn: Date | undefined;
  let troughIndex = -1;

  series.forEach((point, index) => {
    const wealth = wealthOf(point);

    if (wealth.greaterThan(peak)) {
      peak = wealth;
      peakOn = point.date;

      return;
    }

    if (!peak.isPositive()) return;

    const decline = wealth.div(peak).sub(ONE);

    if (decline.lessThan(max)) {
      max = decline;
      maxPeak = peak;
      maxPeakOn = peakOn;
      troughIndex = index;
    }
  });

  const current = peak.isPositive()
    ? wealthOf(series[series.length - 1])
        .div(peak)
        .sub(ONE)
    : ZERO;

  if (troughIndex < 0 || maxPeakOn === undefined)
    return { max: outputOf(max), current: outputOf(current) };

  const recovery = series
    .slice(troughIndex + 1)
    .find((point) => wealthOf(point).greaterThanOrEqualTo(maxPeak));

  return {
    max: outputOf(max),
    current: outputOf(current),
    peakOn: maxPeakOn,
    troughOn: series[troughIndex].date,
    ...(recovery && { recoveredOn: recovery.date })
  };
};

const volatilityOf = (
  series: ReadonlyArray<StatisticsPoint>
): PerformanceVolatility | undefined => {
  const returns: Array<StatisticsDecimal> = [];
  let observedDays = 0;

  for (let index = 1; index < series.length; index++) {
    const previous = series[index - 1];
    const previousWealth = wealthOf(previous);

    if (new StatisticsDecimal(previous.value).isZero()) continue;

    if (!previousWealth.isPositive()) continue;

    returns.push(wealthOf(series[index]).div(previousWealth).sub(ONE));
    observedDays += dayIndexOf(series[index].date, previous.date);
  }

  if (returns.length < MIN_VOLATILITY_RETURNS || observedDays <= 0)
    return undefined;

  const count = new StatisticsDecimal(returns.length);
  const mean = returns.reduce((sum, value) => sum.add(value), ZERO).div(count);
  const variance = returns
    .reduce((sum, value) => sum.add(value.sub(mean).pow(2)), ZERO)
    .div(count.sub(ONE));
  const returnsPerYear = count.mul(DAYS_PER_YEAR).div(observedDays);

  return {
    annualized: outputOf(variance.sqrt().mul(returnsPerYear.sqrt())),
    observations: returns.length
  };
};

type MoneyWeightedFlows = {
  opening: StatisticsDecimal;
  closing: StatisticsDecimal;
  flows: ReadonlyArray<
    Record<'day', number> & Record<'amount', StatisticsDecimal>
  >;
  days: number;
};

const moneyWeightedFlowsOf = (
  series: ReadonlyArray<StatisticsPoint>
): MoneyWeightedFlows => {
  const first = series[0];
  const last = series[series.length - 1];

  return {
    opening: new StatisticsDecimal(first.value),
    closing: new StatisticsDecimal(last.value),
    flows: series
      .slice(1)
      .map(({ date, netContribution }) => ({
        day: dayIndexOf(date, first.date),
        amount: new StatisticsDecimal(netContribution)
      }))
      .filter(({ amount }) => !amount.isZero()),
    days: dayIndexOf(last.date, first.date)
  };
};

type Accumulation = Record<'terminal', StatisticsDecimal> &
  Record<'balances', ReadonlyArray<StatisticsDecimal>> &
  Record<'grewWhileInvested', boolean>;

const accumulate = (
  { opening, flows, days }: MoneyWeightedFlows,
  dailyGrowth: StatisticsDecimal
): Accumulation => {
  const balances: Array<StatisticsDecimal> = [opening];
  let balance = opening;
  let day = 0;
  let grewWhileInvested = false;

  const growTo = (target: number) => {
    if (target > day && balance.isPositive()) grewWhileInvested = true;

    if (target > day) balance = balance.mul(dailyGrowth.pow(target - day));

    day = target;
  };

  for (const flow of flows) {
    growTo(flow.day);
    balance = balance.add(flow.amount);
    balances.push(balance);
  }

  growTo(days);

  return { terminal: balance, balances, grewWhileInvested };
};

const excessOf = (flows: MoneyWeightedFlows, dailyGrowth: StatisticsDecimal) =>
  accumulate(flows, dailyGrowth).terminal.sub(flows.closing);

const growthGridOf = (days: number): Array<StatisticsDecimal> => {
  const ten = new StatisticsDecimal(10);
  const step = ten.pow(ONE.div(GROWTH_GRID_STEPS_PER_DECADE * days));
  const steps =
    (GROWTH_GRID_MAX_EXPONENT - GROWTH_GRID_MIN_EXPONENT) *
    GROWTH_GRID_STEPS_PER_DECADE;
  const grid = [
    ten.pow(new StatisticsDecimal(GROWTH_GRID_MIN_EXPONENT).div(days))
  ];

  for (let index = 1; index <= steps; index++)
    grid.push(grid[index - 1].mul(step));

  return grid;
};

type Bracket = Record<
  'lower' | 'upper' | 'lowerExcess' | 'upperExcess',
  StatisticsDecimal
>;

const bracketOf = (
  flows: MoneyWeightedFlows
): Bracket | StatisticsDecimal | undefined => {
  let lower: StatisticsDecimal | undefined;
  let lowerExcess: StatisticsDecimal | undefined;

  for (const growth of growthGridOf(flows.days)) {
    const excess = excessOf(flows, growth);

    if (excess.isZero()) return growth;

    if (
      lower !== undefined &&
      lowerExcess !== undefined &&
      lowerExcess.isNegative() !== excess.isNegative()
    )
      return { lower, upper: growth, lowerExcess, upperExcess: excess };

    lower = growth;
    lowerExcess = excess;
  }

  return undefined;
};

const rootWithin = (
  flows: MoneyWeightedFlows,
  bracket: Bracket
): StatisticsDecimal => {
  let { lower, upper, lowerExcess, upperExcess } = bracket;
  let estimate = lower;
  let retainedSide = 0;

  for (let step = 0; step < MAX_REFINEMENT_STEPS; step++) {
    const next = lower
      .mul(upperExcess)
      .sub(upper.mul(lowerExcess))
      .div(upperExcess.sub(lowerExcess));
    const excess = excessOf(flows, next);
    const hasConverged = next
      .sub(estimate)
      .abs()
      .lessThanOrEqualTo(ROOT_TOLERANCE);

    estimate = next;

    if (excess.isZero() || hasConverged) return estimate;

    if (excess.isNegative() === upperExcess.isNegative()) {
      upper = next;
      upperExcess = excess;

      if (retainedSide === -1) lowerExcess = lowerExcess.div(2);

      retainedSide = -1;
    } else {
      lower = next;
      lowerExcess = excess;

      if (retainedSide === 1) upperExcess = upperExcess.div(2);

      retainedSide = 1;
    }
  }

  return estimate;
};

const isUniqueRoot = (
  flows: MoneyWeightedFlows,
  dailyGrowth: StatisticsDecimal
) => {
  const { balances, grewWhileInvested } = accumulate(flows, dailyGrowth);
  const scale = [
    flows.opening,
    flows.closing,
    ...flows.flows.map(({ amount }) => amount)
  ].reduce(
    (largest, amount) => StatisticsDecimal.max(largest, amount.abs()),
    ZERO
  );
  const tolerance = scale.mul('1e-24');

  return (
    grewWhileInvested &&
    balances.every((balance) => balance.greaterThanOrEqualTo(tolerance.neg()))
  );
};

const moneyWeightedOf = (
  invested: ReadonlyArray<StatisticsPoint>
): PerformanceMoneyWeightedReturn | undefined => {
  const flows = moneyWeightedFlowsOf(invested);

  if (flows.days <= 0) return undefined;

  const bracket = bracketOf(flows);

  if (bracket === undefined) return undefined;

  const dailyGrowth =
    bracket instanceof StatisticsDecimal ? bracket : rootWithin(flows, bracket);

  if (!isUniqueRoot(flows, dailyGrowth)) return undefined;

  return {
    since: invested[0].date,
    days: flows.days,
    periodReturn: solvedOutputOf(dailyGrowth.pow(flows.days).sub(ONE)),
    ...(flows.days >= DAYS_PER_YEAR && {
      annualized: solvedOutputOf(dailyGrowth.pow(DAYS_PER_YEAR).sub(ONE))
    })
  };
};

const annualizedTwrOf = (
  invested: ReadonlyArray<StatisticsPoint>
): PerformanceAnnualizedTwr | undefined => {
  const first = invested[0];
  const last = invested[invested.length - 1];
  const days = dayIndexOf(last.date, first.date);
  const opening = wealthOf(first);

  if (days < DAYS_PER_YEAR || !opening.isPositive()) return undefined;

  const annualized = annualizedGrowthOf(wealthOf(last).div(opening), days);

  return (
    annualized && {
      since: first.date,
      days,
      annualized: outputOf(annualized)
    }
  );
};

export const performanceStatisticsOf = (
  series: ReadonlyArray<StatisticsPoint>,
  { moneyWeighted }: StatisticsOptions
): PerformanceStatistics | undefined => {
  if (series.length < 2) return undefined;

  if (dayIndexOf(series[series.length - 1].date, series[0].date) <= 0)
    return undefined;

  const firstInvested = series.findIndex(
    ({ value }) => !new StatisticsDecimal(value).isZero()
  );
  const invested = firstInvested < 0 ? [] : series.slice(firstInvested);
  const hasInvestedSpan = invested.length >= 2;
  const annualizedTwr = hasInvestedSpan ? annualizedTwrOf(invested) : undefined;
  const moneyWeightedReturn =
    moneyWeighted && hasInvestedSpan ? moneyWeightedOf(invested) : undefined;
  const volatility = volatilityOf(series);

  return {
    drawdown: drawdownOf(series),
    ...(annualizedTwr && { annualizedTwr }),
    ...(moneyWeightedReturn && { moneyWeighted: moneyWeightedReturn }),
    ...(volatility && { volatility })
  };
};
