import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildFifoOpenLots,
  estimateFixedIncomeTax,
  estimateFixedIncomeTaxByLots,
  FIXED_INCOME_QUOTE_SOURCE,
  fixedIncomeCurveSeries,
  fixedIncomeQuoteOf,
  fixedIncomeQuoteWithStatusOf,
  requiredEconomicIndexOf
} from './FixedIncomeCurve';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe('FixedIncomeCurve', () => {
  it('maps each indexer to the economic series it depends on', () => {
    assert.equal(requiredEconomicIndexOf('PREFIXED'), null);
    assert.equal(requiredEconomicIndexOf('CDI_PERCENT'), 'CDI');
    assert.equal(requiredEconomicIndexOf('CDI_PLUS'), 'CDI');
    assert.equal(requiredEconomicIndexOf('SELIC_PLUS'), 'SELIC');
    assert.equal(requiredEconomicIndexOf('IPCA_PLUS'), 'IPCA');
  });

  it('compounds prefixed 12% a.a. across 252 Brazilian business days to 1.12 within 1e-9', () => {
    const result = fixedIncomeQuoteWithStatusOf(
      {
        indexer: 'PREFIXED',
        rate: '12',
        issueDate: '2025-01-02',
        maturityDate: null
      },
      'BRL',
      day('2026-01-02'),
      {}
    );

    assert.ok(result.quote);
    assert.ok(Math.abs(Number(result.quote.price) - 1.12) < 1e-9);
    assert.deepEqual(result.status, {
      lastIndexDate: null,
      isPartial: false,
      isEstimated: false
    });
  });

  it('does not accrue prefixed titles on Carnaval or Corpus Christi and clamps at maturity', () => {
    const carnavalSeries = fixedIncomeCurveSeries(
      {
        indexer: 'PREFIXED',
        rate: '12',
        issueDate: '2025-02-28',
        maturityDate: null
      },
      day('2025-03-05'),
      {}
    );
    const byDate = new Map(
      carnavalSeries.map((point) => [
        point.timestamp.toISOString().slice(0, 10),
        point.price
      ])
    );

    assert.equal(byDate.get('2025-02-28'), '1');
    assert.equal(byDate.get('2025-03-03'), '1');
    assert.equal(byDate.get('2025-03-04'), '1');
    assert.ok(Number(byDate.get('2025-03-05')) > 1);

    const corpusSeries = fixedIncomeCurveSeries(
      {
        indexer: 'PREFIXED',
        rate: '12',
        issueDate: '2025-06-18',
        maturityDate: '2025-06-20'
      },
      day('2025-06-25'),
      {}
    );
    const corpusByDate = new Map(
      corpusSeries.map((point) => [
        point.timestamp.toISOString().slice(0, 10),
        point.price
      ])
    );

    assert.equal(
      corpusSeries.at(-1)?.timestamp.toISOString(),
      '2025-06-20T00:00:00.000Z'
    );
    assert.equal(
      corpusByDate.get('2025-06-19'),
      corpusByDate.get('2025-06-18')
    );
    assert.ok(
      Number(corpusByDate.get('2025-06-20')) >
        Number(corpusByDate.get('2025-06-19'))
    );
  });

  it('applies D-1 CDI accrual so evaluating on D with CDI published through D-1 produces positive dayChange', () => {
    const result = fixedIncomeQuoteWithStatusOf(
      {
        indexer: 'CDI_PERCENT',
        rate: '110',
        issueDate: '2026-01-05',
        maturityDate: null
      },
      'BRL',
      day('2026-01-07'),
      {
        CDI: [
          { date: day('2026-01-05'), value: '0.05' },
          { date: day('2026-01-06'), value: '0.05' }
        ]
      }
    );

    assert.ok(result.quote);
    assert.equal(result.quote.source, FIXED_INCOME_QUOTE_SOURCE);
    assert.equal(result.quote.currency, 'BRL');
    assert.equal(result.quote.previousClose, '1.00055');
    assert.equal(result.quote.price, '1.0011003025');
    assert.ok(Number(result.quote.price) > Number(result.quote.previousClose));
    assert.deepEqual(result.status, {
      lastIndexDate: '2026-01-06',
      isPartial: false,
      isEstimated: false
    });
  });

  it('marks CDI curves as partial and reports lastIndexDate when expected D-1 rates are missing', () => {
    const partial = fixedIncomeQuoteWithStatusOf(
      {
        indexer: 'CDI_PLUS',
        rate: '2',
        issueDate: '2026-01-05',
        maturityDate: null
      },
      'BRL',
      day('2026-01-08'),
      {
        CDI: [{ date: day('2026-01-05'), value: '0.05' }]
      }
    );

    assert.ok(partial.quote);
    assert.deepEqual(partial.status, {
      lastIndexDate: '2026-01-05',
      isPartial: true,
      isEstimated: false
    });

    const empty = fixedIncomeQuoteWithStatusOf(
      {
        indexer: 'SELIC_PLUS',
        rate: '0.5',
        issueDate: '2026-01-05',
        maturityDate: null
      },
      'BRL',
      day('2026-01-07'),
      { SELIC: [] }
    );

    assert.ok(empty.quote);
    assert.equal(empty.quote.price, '1');
    assert.deepEqual(empty.status, {
      lastIndexDate: null,
      isPartial: true,
      isEstimated: false
    });
  });

  it('estimates unpublished IPCA months from the latest published IPCA and flags isEstimated', () => {
    const result = fixedIncomeQuoteWithStatusOf(
      {
        indexer: 'IPCA_PLUS',
        rate: '6',
        issueDate: '2026-10-29',
        maturityDate: null
      },
      'BRL',
      day('2026-11-05'),
      {
        IPCA: [{ date: day('2026-10-01'), value: '0.5' }]
      }
    );

    assert.ok(result.quote);
    assert.ok(Number(result.quote.price) > 1.001);
    assert.deepEqual(result.status, {
      lastIndexDate: '2026-10-01',
      isPartial: false,
      isEstimated: true
    });

    const withoutIpca = fixedIncomeQuoteWithStatusOf(
      {
        indexer: 'IPCA_PLUS',
        rate: '6',
        issueDate: '2026-11-02',
        maturityDate: null
      },
      'BRL',
      day('2026-11-05'),
      { IPCA: [] }
    );

    assert.ok(withoutIpca.quote);
    assert.deepEqual(withoutIpca.status, {
      lastIndexDate: null,
      isPartial: true,
      isEstimated: false
    });
  });

  it('keeps fixedIncomeQuoteOf backward compatible', () => {
    const quote = fixedIncomeQuoteOf(
      {
        indexer: 'PREFIXED',
        rate: '12',
        issueDate: '2026-01-05',
        maturityDate: '2026-01-07'
      },
      'BRL',
      day('2026-01-12'),
      {}
    );

    assert.ok(quote);
    assert.equal(quote.timestamp.toISOString(), '2026-01-07T00:00:00.000Z');
  });

  it('estimates Brazilian regressive income tax by holding period and respects exemption', () => {
    const shortTerm = estimateFixedIncomeTax({
      marketValue: '1100',
      investedValue: '1000',
      isTaxExempt: false,
      since: day('2026-01-01'),
      asOf: day('2026-04-01')
    });

    assert.equal(shortTerm.taxRate, '0.225');
    assert.equal(shortTerm.estimatedTax, '22.5');
    assert.equal(shortTerm.netMarketValue, '1077.5');

    const longTerm = estimateFixedIncomeTax({
      marketValue: '1200',
      investedValue: '1000',
      isTaxExempt: false,
      since: day('2023-01-01'),
      asOf: day('2026-01-01')
    });

    assert.equal(longTerm.taxRate, '0.15');
    assert.equal(longTerm.estimatedTax, '30');
    assert.equal(longTerm.netMarketValue, '1170');

    const exempt = estimateFixedIncomeTax({
      marketValue: '1200',
      investedValue: '1000',
      isTaxExempt: true,
      since: day('2026-01-01'),
      asOf: day('2026-02-01')
    });

    assert.equal(exempt.taxRate, '0');
    assert.equal(exempt.estimatedTax, '0');
    assert.equal(exempt.netMarketValue, '1200');
  });

  it('computes FIFO multi-lot tax and uses acquisition date rather than ancient bond issueDate', () => {
    // Bond issued >720 days ago, single lot bought 30 days ago -> 22.5% and 30 holdingDays.
    const singleLot = buildFifoOpenLots([
      {
        type: 'BUY',
        currency: 'BRL',
        executedAt: day('2026-09-01'),
        quantity: '1000',
        unitPrice: '1',
        fees: '0',
        taxes: '0'
      }
    ]);
    const singleLotTax = estimateFixedIncomeTaxByLots({
      lots: singleLot,
      marketValue: '1100',
      investedValue: '1000',
      isTaxExempt: false,
      fallbackSince: day('2023-01-01'),
      asOf: day('2026-10-01')
    });

    assert.equal(singleLotTax.holdingDays, 30);
    assert.equal(singleLotTax.taxRate, '0.225');
    assert.equal(singleLotTax.estimatedTax, '22.5');
    assert.equal(singleLotTax.netMarketValue, '1077.5');

    // Multi-lot with partial FIFO redemption consuming the oldest lot.
    const multiLots = buildFifoOpenLots([
      {
        type: 'BUY',
        currency: 'BRL',
        executedAt: day('2024-01-01'),
        quantity: '500',
        unitPrice: '1',
        fees: '0',
        taxes: '0',
        sequence: 1n
      },
      {
        type: 'BUY',
        currency: 'BRL',
        executedAt: day('2025-08-27'),
        quantity: '1000',
        unitPrice: '1',
        fees: '0',
        taxes: '0',
        sequence: 2n
      },
      {
        type: 'SELL',
        currency: 'BRL',
        executedAt: day('2026-01-10'),
        quantity: '500',
        unitPrice: '1.1',
        fees: '0',
        taxes: '0',
        sequence: 3n
      },
      {
        type: 'BUY',
        currency: 'BRL',
        executedAt: day('2026-06-23'),
        quantity: '1000',
        unitPrice: '1.1',
        fees: '0',
        taxes: '0',
        sequence: 4n
      }
    ]);

    assert.equal(multiLots.length, 2);
    // Remaining lots at 2026-10-01:
    // Lot 1 (2025-08-27, 400d -> 17.5%): qty 1000, cost 1000, market 1200, gain 200 -> tax 35
    // Lot 2 (2026-06-23, 100d -> 22.5%): qty 1000, cost 1100, market 1200, gain 100 -> tax 22.5
    const multiTax = estimateFixedIncomeTaxByLots({
      lots: multiLots,
      marketValue: '2400',
      investedValue: '2100',
      isTaxExempt: false,
      fallbackSince: day('2023-01-01'),
      asOf: day('2026-10-01')
    });

    assert.equal(multiTax.estimatedTax, '57.5');
    assert.equal(multiTax.netMarketValue, '2342.5');
    assert.equal(multiTax.holdingDays, 250);
    assert.ok(Math.abs(Number(multiTax.taxRate) - 57.5 / 300) < 1e-12);
  });
});
