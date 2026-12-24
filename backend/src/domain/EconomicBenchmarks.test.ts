import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  applyRealReturnDeflation,
  buildEconomicIndexCloses,
  ECONOMIC_BENCHMARK_PREFIX,
  economicBenchmarkOf,
  isEconomicBenchmark,
  parseEconomicBenchmark,
  parseExplicitEconomicBenchmark
} from './EconomicBenchmarks';
import { fixedIncomeCurveSeries } from './FixedIncomeCurve';
import type { PortfolioPerformance } from './PortfolioPerformance';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe('EconomicBenchmarks', () => {
  it('identifies and parses explicit series: prefixed and bare macroeconomic benchmark symbols', () => {
    assert.equal(ECONOMIC_BENCHMARK_PREFIX, 'series:');
    assert.equal(isEconomicBenchmark('CDI'), true);
    assert.equal(isEconomicBenchmark('SELIC'), true);
    assert.equal(isEconomicBenchmark('IPCA'), true);
    assert.equal(isEconomicBenchmark('BOVA11'), false);

    assert.equal(parseExplicitEconomicBenchmark('series:CDI'), 'CDI');
    assert.equal(parseExplicitEconomicBenchmark('SERIES:selic'), 'SELIC');
    assert.equal(parseExplicitEconomicBenchmark('series:ipca'), 'IPCA');
    assert.equal(parseExplicitEconomicBenchmark('CDI'), null);
    assert.equal(parseExplicitEconomicBenchmark('series:UNKNOWN'), null);

    assert.equal(parseEconomicBenchmark('series:CDI'), 'CDI');
    assert.equal(parseEconomicBenchmark('CDI'), 'CDI');
    assert.equal(parseEconomicBenchmark('selic'), 'SELIC');
    assert.equal(parseEconomicBenchmark('BOVA11'), null);
  });

  it('builds a cumulative daily index series for CDI', () => {
    const benchmark = economicBenchmarkOf(
      'CDI',
      [
        { date: day('2026-01-02'), value: '0.05' },
        { date: day('2026-01-05'), value: '0.05' }
      ],
      day('2026-01-02'),
      day('2026-01-06')
    );

    assert.equal(benchmark.symbol, 'CDI');
    assert.equal(benchmark.currency, 'BRL');
    assert.equal(benchmark.closes[0].price, '100');
    assert.equal(benchmark.closes.at(-1)?.price, '100.05');
  });

  it('matches intra-month IPCA business-day pro-rata identically with FixedIncomeCurve', () => {
    const ipcaPoints = [
      { date: day('2025-02-01'), value: '0.72' },
      { date: day('2025-03-01'), value: '0.56' }
    ];
    const benchmarkCloses = buildEconomicIndexCloses(
      'IPCA',
      ipcaPoints,
      day('2025-02-27'),
      day('2025-03-08')
    );
    const fixedIncomeSeries = fixedIncomeCurveSeries(
      {
        indexer: 'IPCA_PLUS',
        rate: '0',
        issueDate: '2025-02-27',
        maturityDate: null
      },
      day('2025-03-07'),
      { IPCA: ipcaPoints }
    );

    assert.equal(benchmarkCloses.length, fixedIncomeSeries.length);

    for (let index = 0; index < benchmarkCloses.length; index += 1) {
      assert.equal(
        benchmarkCloses[index].timestamp.getTime(),
        fixedIncomeSeries[index].timestamp.getTime()
      );
      const benchmarkRatio = Number(benchmarkCloses[index].price) / 100;
      const curveRatio = Number(fixedIncomeSeries[index].price);

      assert.ok(Math.abs(benchmarkRatio - curveRatio) < 1e-12);
    }
  });

  it('deflates nominal TWR by accumulated IPCA for published months without marking as estimated', () => {
    const performance: PortfolioPerformance = {
      baseCurrency: 'BRL',
      from: day('2026-01-01'),
      to: day('2026-02-01'),
      series: [
        {
          date: day('2026-01-01'),
          value: '1000',
          investedValue: '1000',
          netContribution: '0',
          twr: '0'
        },
        {
          date: day('2026-01-31'),
          value: '1100',
          investedValue: '1000',
          netContribution: '0',
          twr: '0.1'
        }
      ],
      summary: {
        valueChange: '100',
        valueChangePercent: '0.1',
        netContribution: '0',
        investmentGain: '100',
        twr: '0.1'
      },
      statistics: {
        drawdown: { max: '0', current: '0' },
        moneyWeighted: {
          since: day('2026-01-01'),
          days: 30,
          periodReturn: '0.1'
        }
      }
    };

    const deflated = applyRealReturnDeflation(performance, [
      { date: day('2026-01-01'), value: '1' }
    ]);

    assert.equal(deflated.realReturn, true);
    assert.equal(deflated.inflationAvailable, true);
    assert.equal(deflated.inflationAvailableThrough, '2026-01');
    assert.equal(deflated.inflationEstimated, false);
    assert.equal(deflated.series[0].twr, '0');
    assert.ok(
      Math.abs(Number(deflated.series[1].twr) - (1.1 / 1.01 - 1)) < 1e-9
    );
    assert.equal(deflated.summary?.twr, deflated.series[1].twr);
    assert.deepEqual(deflated.statistics, {
      drawdown: { max: '0', current: '0' }
    });
  });

  it('computes real return for 1W/1M windows using latest published IPCA fallback and flags inflationEstimated', () => {
    const performance: PortfolioPerformance = {
      baseCurrency: 'BRL',
      from: day('2026-11-03'),
      to: day('2026-11-10'),
      series: [
        {
          date: day('2026-11-03'),
          value: '1000',
          investedValue: '1000',
          netContribution: '0',
          twr: '0'
        },
        {
          date: day('2026-11-10'),
          value: '1020',
          investedValue: '1000',
          netContribution: '0',
          twr: '0.02'
        }
      ],
      summary: {
        valueChange: '20',
        valueChangePercent: '0.02',
        netContribution: '0',
        investmentGain: '20',
        twr: '0.02'
      }
    };

    const deflated = applyRealReturnDeflation(performance, [
      { date: day('2026-09-01'), value: '0.44' },
      { date: day('2026-10-01'), value: '0.56' }
    ]);

    assert.equal(deflated.realReturn, true);
    assert.equal(deflated.inflationAvailable, true);
    assert.equal(deflated.inflationAvailableThrough, '2026-10');
    assert.equal(deflated.inflationEstimated, true);
    assert.ok(Number(deflated.series[1].twr) < 0.02);
    assert.ok(Number(deflated.series[1].twr) > 0.018);

    const unavailable = applyRealReturnDeflation(performance, []);

    assert.equal(unavailable.inflationAvailable, false);
    assert.equal(unavailable.inflationAvailableThrough, null);
    assert.equal(unavailable.inflationEstimated, false);
  });
});
