import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { fixedIncomeQuoteWithStatusOf } from '@/domain/FixedIncomeCurve';
import type { EconomicSeriesPoint, FixedIncomeSpec } from '@/domain/models';
import { GetEconomicSeriesService } from '@/services/market-data';

import {
  quoteFixedIncomePositions,
  type PricedPosition
} from './QuotedHoldings';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const LATE_NIGHT_BRT = new Date('2026-12-04T02:46:00.000Z');

describe('quoteFixedIncomePositions', () => {
  it('evaluates fixed-income curves on the Brazilian calendar day during late-night BRT', async () => {
    const prefixedSpec: FixedIncomeSpec = {
      instrumentId: 'bond-pre',
      indexer: 'PREFIXED',
      rate: '12',
      issueDate: '2026-11-03',
      applicationDate: null,
      maturityDate: null,
      liquidity: null,
      isTaxExempt: false
    };
    const cdiSpec: FixedIncomeSpec = {
      instrumentId: 'bond-cdi',
      indexer: 'CDI_PERCENT',
      rate: '100',
      issueDate: '2026-12-01',
      applicationDate: null,
      maturityDate: null,
      liquidity: null,
      isTaxExempt: false
    };
    const positions: Array<PricedPosition> = [
      {
        instrumentId: 'bond-pre',
        symbol: 'PRE2028',
        name: 'Prefixado 12%',
        type: 'BOND',
        market: null,
        currency: 'BRL',
        sector: null,
        fixedIncomeSpec: prefixedSpec,
        quantity: '1000',
        averageCost: '1',
        investedValue: '1000',
        ledgerCurrency: 'BRL'
      },
      {
        instrumentId: 'bond-cdi',
        symbol: 'CDBCDI',
        name: 'CDB 100% CDI',
        type: 'BOND',
        market: null,
        currency: 'BRL',
        sector: null,
        fixedIncomeSpec: cdiSpec,
        quantity: '1000',
        averageCost: '1',
        investedValue: '1000',
        ledgerCurrency: 'BRL'
      }
    ];

    const cdiPoints: Array<EconomicSeriesPoint> = [
      {
        id: 'cdi-1',
        series: 'CDI',
        date: day('2026-12-01'),
        value: '0.05',
        source: 'bcb-sgs',
        createdAt: day('2026-12-01')
      },
      {
        id: 'cdi-2',
        series: 'CDI',
        date: day('2026-12-02'),
        value: '0.05',
        source: 'bcb-sgs',
        createdAt: day('2026-12-02')
      }
    ];
    const requestedToDates: Array<Date> = [];
    const economicSeriesService = GetEconomicSeriesService.create(
      {
        getPoints: async ({ to }) => {
          requestedToDates.push(to);

          return cdiPoints;
        },
        recordPoints: async () => 0,
        getSync: async () => null,
        recordSync: async () => undefined
      },
      {
        getSeries: async () => ({ outcome: 'quoted', points: [] })
      },
      () => LATE_NIGHT_BRT
    );

    const { quotes } = await quoteFixedIncomePositions(
      positions,
      LATE_NIGHT_BRT,
      economicSeriesService
    );

    assert.deepEqual(
      requestedToDates.map((date) => date.toISOString()),
      ['2026-12-04T00:00:00.000Z']
    );

    const preLookup = quotes.get('PRE2028');
    const cdiLookup = quotes.get('CDBCDI');
    const expectedDec3Pre = fixedIncomeQuoteWithStatusOf(
      prefixedSpec,
      'BRL',
      day('2026-12-03'),
      {}
    );
    const dec4Pre = fixedIncomeQuoteWithStatusOf(
      prefixedSpec,
      'BRL',
      day('2026-12-04'),
      {}
    );

    assert.equal(preLookup?.outcome, 'quoted');
    assert.equal(
      preLookup.quote.timestamp.toISOString(),
      '2026-12-03T00:00:00.000Z'
    );
    assert.equal(preLookup.quote.price, expectedDec3Pre.quote?.price);
    assert.notEqual(preLookup.quote.price, dec4Pre.quote?.price);

    assert.equal(cdiLookup?.outcome, 'quoted');
    assert.equal(
      cdiLookup.quote.timestamp.toISOString(),
      '2026-12-03T00:00:00.000Z'
    );
  });
});
