import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  MIN_VOLATILITY_RETURNS,
  performanceStatisticsOf,
  type StatisticsPoint
} from './PerformanceStatistics';

const ORIGIN = Date.UTC(2024, 0, 1);
const MILLISECONDS_PER_DAY = 86_400_000;

const pointOn = (
  dayIndex: number,
  value: string,
  twr: string,
  netContribution = '0'
): StatisticsPoint => ({
  date: new Date(ORIGIN + dayIndex * MILLISECONDS_PER_DAY),
  value,
  netContribution,
  twr
});

const dayOf = (dayIndex: number) =>
  new Date(ORIGIN + dayIndex * MILLISECONDS_PER_DAY);

const MONEY_WEIGHTED = { moneyWeighted: true };

describe('performanceStatisticsOf', () => {
  it('needs two points on different days', () => {
    assert.equal(
      performanceStatisticsOf([pointOn(0, '100', '0')], MONEY_WEIGHTED),
      undefined
    );
    assert.equal(performanceStatisticsOf([], MONEY_WEIGHTED), undefined);
  });

  it('matches the time-weighted return when no money moves', () => {
    const statistics = performanceStatisticsOf(
      [
        pointOn(0, '100', '0'),
        pointOn(1, '110', '0.1'),
        pointOn(2, '99', '-0.01'),
        pointOn(3, '121', '0.21')
      ],
      MONEY_WEIGHTED
    );

    assert.deepEqual(statistics?.moneyWeighted, {
      since: dayOf(0),
      days: 3,
      periodReturn: '0.21'
    });
    assert.equal(statistics?.annualizedTwr, undefined);
  });

  it('solves the money-weighted return of a mid-period contribution', () => {
    const statistics = performanceStatisticsOf(
      [
        pointOn(0, '1000', '0'),
        pointOn(365, '2100', '0.1', '1000'),
        pointOn(730, '2310', '0.21')
      ],
      MONEY_WEIGHTED
    );

    assert.deepEqual(statistics?.moneyWeighted, {
      since: dayOf(0),
      days: 730,
      periodReturn: '0.21',
      annualized: '0.1'
    });
    assert.deepEqual(statistics?.annualizedTwr, {
      since: dayOf(0),
      days: 730,
      annualized: '0.1'
    });
  });

  it('tells a well-timed return from a badly timed contribution', () => {
    const statistics = performanceStatisticsOf(
      [
        pointOn(0, '1000', '0'),
        pointOn(365, '2500', '0.5', '1000'),
        pointOn(730, '2000', '0.2')
      ],
      MONEY_WEIGHTED
    );

    assert.equal(statistics?.moneyWeighted?.periodReturn, '0');
    assert.equal(statistics?.moneyWeighted?.annualized, '0');
    assert.equal(statistics?.annualizedTwr?.annualized, '0.095445115010332226');
  });

  it('counts a distribution as money taken out, not as a loss', () => {
    const statistics = performanceStatisticsOf(
      [
        pointOn(0, '1000', '0'),
        pointOn(365, '1000', '0.1', '-100'),
        pointOn(730, '1100', '0.21')
      ],
      MONEY_WEIGHTED
    );

    assert.equal(statistics?.moneyWeighted?.annualized, '0.1');
  });

  it('leaves the money-weighted return out when it is not unique', () => {
    const statistics = performanceStatisticsOf(
      [
        pointOn(0, '100', '0'),
        pointOn(365, '0', '1.3', '-230'),
        pointOn(730, '132', '1.3', '132'),
        pointOn(1095, '0', '-1')
      ],
      MONEY_WEIGHTED
    );

    assert.notEqual(statistics, undefined);
    assert.equal(statistics?.moneyWeighted, undefined);
  });

  it('leaves the money-weighted return out when asked to', () => {
    const statistics = performanceStatisticsOf(
      [pointOn(0, '100', '0'), pointOn(1, '110', '0.1')],
      { moneyWeighted: false }
    );

    assert.equal(statistics?.moneyWeighted, undefined);
    assert.deepEqual(statistics?.drawdown, { max: '0', current: '0' });
  });

  it('finds the deepest decline from a peak and when it recovered', () => {
    const statistics = performanceStatisticsOf(
      [
        pointOn(0, '100', '0'),
        pointOn(1, '110', '0.1'),
        pointOn(2, '88', '-0.12'),
        pointOn(3, '105', '0.05'),
        pointOn(4, '110', '0.1'),
        pointOn(5, '100', '0')
      ],
      MONEY_WEIGHTED
    );

    assert.deepEqual(statistics?.drawdown, {
      max: '-0.2',
      current: '-0.090909090909090909',
      peakOn: dayOf(1),
      troughOn: dayOf(2),
      recoveredOn: dayOf(4)
    });
  });

  it('leaves the recovery out while the decline lasts', () => {
    const statistics = performanceStatisticsOf(
      [
        pointOn(0, '100', '0'),
        pointOn(1, '80', '-0.2'),
        pointOn(2, '90', '-0.1')
      ],
      MONEY_WEIGHTED
    );

    assert.deepEqual(statistics?.drawdown, {
      max: '-0.2',
      current: '-0.1',
      peakOn: dayOf(0),
      troughOn: dayOf(1)
    });
  });

  it('annualizes the volatility of the observed returns', () => {
    const series = Array.from({ length: MIN_VOLATILITY_RETURNS + 1 }, (_, i) =>
      i % 2 === 0 ? pointOn(i, '100', '0') : pointOn(i, '102', '0.02')
    );

    assert.deepEqual(
      performanceStatisticsOf(series, MONEY_WEIGHTED)?.volatility,
      { annualized: '0.388182387905705532', observations: 20 }
    );
  });

  it('leaves the volatility out with too few returns', () => {
    const series = Array.from({ length: MIN_VOLATILITY_RETURNS }, (_, i) =>
      pointOn(i, '100', '0')
    );

    assert.equal(
      performanceStatisticsOf(series, MONEY_WEIGHTED)?.volatility,
      undefined
    );
  });

  it('skips the days that start from an empty portfolio', () => {
    const series = [
      pointOn(0, '0', '0'),
      ...Array.from({ length: MIN_VOLATILITY_RETURNS }, (_, i) =>
        pointOn(i + 1, '100', '0')
      )
    ];

    assert.equal(
      performanceStatisticsOf(series, MONEY_WEIGHTED)?.volatility,
      undefined
    );
  });

  it('starts the annual figures on the first day something is held', () => {
    const statistics = performanceStatisticsOf(
      [
        pointOn(0, '0', '0'),
        pointOn(30, '1000', '0', '1000'),
        pointOn(395, '1100', '0.1')
      ],
      MONEY_WEIGHTED
    );

    assert.deepEqual(statistics?.moneyWeighted, {
      since: dayOf(30),
      days: 365,
      periodReturn: '0.1',
      annualized: '0.1'
    });
    assert.deepEqual(statistics?.annualizedTwr, {
      since: dayOf(30),
      days: 365,
      annualized: '0.1'
    });
  });

  it('leaves the annual figures out under a year of holding', () => {
    const statistics = performanceStatisticsOf(
      [
        pointOn(0, '0', '0'),
        pointOn(30, '1000', '0', '1000'),
        pointOn(380, '1100', '0.1')
      ],
      MONEY_WEIGHTED
    );

    assert.equal(statistics?.annualizedTwr, undefined);
    assert.equal(statistics?.moneyWeighted?.annualized, undefined);
    assert.equal(statistics?.moneyWeighted?.days, 350);
  });

  it('leaves the return figures out when nothing was ever held', () => {
    const statistics = performanceStatisticsOf(
      [pointOn(0, '0', '0'), pointOn(1, '0', '0')],
      MONEY_WEIGHTED
    );

    assert.deepEqual(statistics, { drawdown: { max: '0', current: '0' } });
  });
});
