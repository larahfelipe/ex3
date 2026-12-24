import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  consolidatePortfolios,
  resolveDefaultBaseCurrency
} from './ConsolidatedPortfolio';
import type { QuoteLookup } from './MarketDataProvider';

const NOW = new Date('2026-12-01T12:00:00.000Z');

const quoted = (price: string, currency = 'BRL'): QuoteLookup => ({
  outcome: 'quoted',
  quote: {
    price,
    previousClose: price,
    currency,
    timestamp: NOW,
    source: 'test'
  }
});

describe('resolveDefaultBaseCurrency', () => {
  it('picks the most frequent base currency across portfolios', () => {
    assert.equal(
      resolveDefaultBaseCurrency([
        { baseCurrency: 'BRL' },
        { baseCurrency: 'USD' },
        { baseCurrency: 'USD' }
      ]),
      'USD'
    );
  });

  it('breaks frequency ties deterministically in alphabetical order', () => {
    assert.equal(
      resolveDefaultBaseCurrency([
        { baseCurrency: 'USD' },
        { baseCurrency: 'BRL' }
      ]),
      'BRL'
    );
    assert.equal(
      resolveDefaultBaseCurrency([
        { baseCurrency: 'USD' },
        { baseCurrency: 'EUR' },
        { baseCurrency: 'USD' },
        { baseCurrency: 'EUR' }
      ]),
      'EUR'
    );
  });

  it('falls back to BRL when there are no portfolios', () => {
    assert.equal(resolveDefaultBaseCurrency([]), 'BRL');
  });
});

describe('consolidatePortfolios', () => {
  it('merges duplicate symbols across portfolios and computes per-portfolio share', () => {
    const quotes = new Map<string, QuoteLookup>([
      [
        'PETR4',
        {
          outcome: 'quoted',
          quote: {
            price: '40',
            previousClose: '38',
            currency: 'BRL',
            timestamp: NOW,
            source: 'test'
          }
        }
      ],
      [
        'VOO',
        {
          outcome: 'quoted',
          quote: {
            price: '100',
            previousClose: '100',
            currency: 'USD',
            timestamp: NOW,
            source: 'test'
          }
        }
      ]
    ]);
    const exchangeRates = new Map<string, QuoteLookup>([
      [
        'USD',
        {
          outcome: 'quoted',
          quote: {
            price: '5',
            currency: 'BRL',
            timestamp: NOW,
            source: 'test'
          }
        }
      ]
    ]);

    const result = consolidatePortfolios({
      currency: 'BRL',
      quotes,
      exchangeRates,
      now: NOW,
      portfolios: [
        {
          id: 'p1',
          name: 'Brasil',
          baseCurrency: 'BRL',
          color: 'teal',
          positions: [
            {
              symbol: 'PETR4',
              name: 'Petrobras',
              type: 'STOCK',
              sector: 'Energy',
              currency: 'BRL',
              quantity: '10',
              averageCost: '30',
              investedValue: '300',
              ledgerCurrency: 'BRL'
            }
          ]
        },
        {
          id: 'p2',
          name: 'Global',
          baseCurrency: 'USD',
          color: null,
          positions: [
            {
              symbol: 'PETR4',
              name: 'Petrobras',
              type: 'STOCK',
              sector: 'Energy',
              currency: 'BRL',
              quantity: '5',
              averageCost: '35',
              investedValue: '175',
              ledgerCurrency: 'BRL'
            },
            {
              symbol: 'VOO',
              name: 'Vanguard S&P 500',
              type: 'ETF',
              sector: null,
              currency: 'USD',
              quantity: '2',
              averageCost: '90',
              investedValue: '180',
              ledgerCurrency: 'USD'
            }
          ]
        }
      ]
    });

    assert.equal(result.overview.portfolioCount, 2);
    assert.equal(result.overview.totalValue, '1600');
    assert.equal(result.overview.investedValue, '1375');
    assert.equal(result.overview.profitLoss, '225');
    assert.equal(result.allocation.byAsset.length, 2);
    assert.deepEqual(
      result.allocation.byAsset.map(({ symbol, marketValue }) => [
        symbol,
        marketValue
      ]),
      [
        ['PETR4', '600'],
        ['VOO', '1000']
      ]
    );
    assert.equal(result.byPortfolio[0].allocation, '0.25');
    assert.equal(result.byPortfolio[1].allocation, '0.75');
    assert.deepEqual(
      result.byPortfolio.map(({ color }) => color),
      ['teal', null]
    );
    assert.deepEqual(result.concentration, {
      largestPosition: {
        symbol: 'VOO',
        name: 'Vanguard S&P 500',
        allocation: '0.625'
      },
      topFiveShare: '1',
      hhi: '0.53125',
      positionCount: 2
    });
  });

  it('computes concentration metrics for a single asset', () => {
    const result = consolidatePortfolios({
      currency: 'BRL',
      quotes: new Map([['ITUB4', quoted('30')]]),
      exchangeRates: new Map(),
      now: NOW,
      portfolios: [
        {
          id: 'p1',
          name: 'Brasil',
          baseCurrency: 'BRL',
          color: null,
          positions: [
            {
              symbol: 'ITUB4',
              name: 'Itau Unibanco',
              type: 'STOCK',
              sector: 'Financials',
              currency: 'BRL',
              quantity: '10',
              averageCost: '25',
              investedValue: '250',
              ledgerCurrency: 'BRL'
            }
          ]
        }
      ]
    });

    assert.deepEqual(result.concentration, {
      largestPosition: {
        symbol: 'ITUB4',
        name: 'Itau Unibanco',
        allocation: '1'
      },
      topFiveShare: '1',
      hhi: '1',
      positionCount: 1
    });
  });

  it('computes top-five share and HHI across six assets and breaks largest-position ties alphabetically', () => {
    const allocations: ReadonlyArray<[string, string, string]> = [
      ['PETR4', 'Petrobras', '300'],
      ['VALE3', 'Vale', '250'],
      ['ITUB4', 'Itau', '150'],
      ['BBDC4', 'Bradesco', '120'],
      ['WEGE3', 'WEG', '100'],
      ['ABEV3', 'Ambev', '80']
    ];
    const result = consolidatePortfolios({
      currency: 'BRL',
      quotes: new Map(
        allocations.map(([symbol, , value]) => [symbol, quoted(value)])
      ),
      exchangeRates: new Map(),
      now: NOW,
      portfolios: [
        {
          id: 'p1',
          name: 'Brasil',
          baseCurrency: 'BRL',
          color: null,
          positions: allocations.map(([symbol, name, value]) => ({
            symbol,
            name,
            type: 'STOCK' as const,
            sector: null,
            currency: 'BRL',
            quantity: '1',
            averageCost: value,
            investedValue: value,
            ledgerCurrency: 'BRL'
          }))
        }
      ]
    });

    assert.deepEqual(result.concentration, {
      largestPosition: {
        symbol: 'PETR4',
        name: 'Petrobras',
        allocation: '0.3'
      },
      topFiveShare: '0.92',
      hhi: '0.2058',
      positionCount: 6
    });

    const fourEqual = consolidatePortfolios({
      currency: 'BRL',
      quotes: new Map([
        ['ZETA', quoted('100')],
        ['BETA', quoted('100')],
        ['ALPHA', quoted('100')],
        ['GAMMA', quoted('100')]
      ]),
      exchangeRates: new Map(),
      now: NOW,
      portfolios: [
        {
          id: 'p1',
          name: 'Equal',
          baseCurrency: 'BRL',
          color: null,
          positions: ['ZETA', 'BETA', 'ALPHA', 'GAMMA'].map((symbol) => ({
            symbol,
            name: symbol,
            type: 'STOCK' as const,
            sector: null,
            currency: 'BRL',
            quantity: '1',
            averageCost: '100',
            investedValue: '100',
            ledgerCurrency: 'BRL'
          }))
        }
      ]
    });

    assert.deepEqual(fourEqual.concentration, {
      largestPosition: {
        symbol: 'ALPHA',
        name: 'ALPHA',
        allocation: '0.25'
      },
      topFiveShare: '1',
      hhi: '0.25',
      positionCount: 4
    });
  });

  it('omits concentration ratios when any asset lacks a quote', () => {
    const result = consolidatePortfolios({
      currency: 'BRL',
      quotes: new Map<string, QuoteLookup>([
        ['PETR4', quoted('40')],
        ['VALE3', { outcome: 'not-found' }]
      ]),
      exchangeRates: new Map(),
      now: NOW,
      portfolios: [
        {
          id: 'p1',
          name: 'Brasil',
          baseCurrency: 'BRL',
          color: null,
          positions: [
            {
              symbol: 'PETR4',
              name: 'Petrobras',
              type: 'STOCK',
              sector: 'Energy',
              currency: 'BRL',
              quantity: '10',
              averageCost: '30',
              investedValue: '300',
              ledgerCurrency: 'BRL'
            },
            {
              symbol: 'VALE3',
              name: 'Vale',
              type: 'STOCK',
              sector: 'Materials',
              currency: 'BRL',
              quantity: '10',
              averageCost: '50',
              investedValue: '500',
              ledgerCurrency: 'BRL'
            }
          ]
        }
      ]
    });

    assert.deepEqual(result.concentration, { positionCount: 2 });
  });
});
