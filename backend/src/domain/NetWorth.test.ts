import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseCalendarDay } from './CalendarDay';
import type { ConsolidatedPortfolioResult } from './ConsolidatedPortfolio';
import { calculateNetWorth } from './NetWorth';

const day = (value: string) => parseCalendarDay(value) as Date;

const baseConsolidated: ConsolidatedPortfolioResult = {
  overview: {
    baseCurrency: 'BRL',
    heldPositionCount: 2,
    portfolioCount: 2,
    totalValue: '50000',
    investedValue: '42000',
    profitLoss: '8000',
    profitLossPercent: '0.190476190476190476'
  },
  marketData: {
    valuedPositionCount: 2,
    missingQuotes: [],
    missingRates: [],
    isFallback: false,
    isStale: false
  },
  allocation: {
    baseCurrency: 'BRL',
    totalValue: '50000',
    byAsset: [],
    byType: [],
    bySector: [],
    byCurrency: []
  },
  concentration: {
    positionCount: 2
  },
  byPortfolio: [
    {
      id: 'p1',
      name: 'Brasil',
      baseCurrency: 'BRL',
      color: null,
      heldPositionCount: 1,
      totalValue: '30000',
      allocation: '0.6'
    },
    {
      id: 'p2',
      name: 'Exterior',
      baseCurrency: 'USD',
      color: null,
      heldPositionCount: 1,
      totalValue: '20000',
      allocation: '0.4'
    }
  ]
};

describe('calculateNetWorth', () => {
  it('subtracts converted liabilities from consolidated investments and partitions by kind', () => {
    const result = calculateNetWorth({
      currency: 'BRL',
      consolidated: baseConsolidated,
      liabilities: [
        {
          amount: '1500',
          settledAmount: '500',
          currency: 'BRL',
          dueDate: day('2026-04-05'),
          kind: 'ONE_TIME',
          creditCardId: null
        },
        {
          amount: '200',
          settledAmount: '0',
          currency: 'USD',
          dueDate: day('2026-04-20'),
          kind: 'INSTALLMENT',
          creditCardId: 'card-1'
        },
        {
          amount: '300',
          settledAmount: '0',
          currency: 'BRL',
          dueDate: day('2026-04-25'),
          kind: 'RECURRING',
          creditCardId: 'card-1'
        }
      ],
      exchangeRates: new Map([
        [
          'USD',
          {
            outcome: 'quoted',
            quote: {
              symbol: 'USDBRL',
              price: '5',
              currency: 'BRL',
              timestamp: new Date('2026-04-10T12:00:00Z'),
              source: 'yahoo'
            }
          }
        ]
      ]),
      today: day('2026-04-10')
    });

    assert.equal(result.isComplete, true);
    assert.equal(result.assets.total, '50000');
    assert.equal(result.liabilities.total, '2300');
    assert.equal(result.netWorth, '47700');
    assert.deepEqual(result.liabilities.overdue, { amount: '1000', count: 1 });
    assert.deepEqual(result.liabilities.creditCards, {
      amount: '1300',
      count: 2
    });
    assert.deepEqual(result.liabilities.byKind, {
      oneTime: { amount: '1000', count: 1 },
      installments: { amount: '1000', count: 1 },
      recurring: { amount: '300', count: 1 }
    });
  });

  it('flags incomplete results when a foreign liability lacks an exchange rate', () => {
    const result = calculateNetWorth({
      currency: 'BRL',
      consolidated: baseConsolidated,
      liabilities: [
        {
          amount: '100',
          settledAmount: '0',
          currency: 'EUR',
          dueDate: day('2026-04-15'),
          kind: 'ONE_TIME',
          creditCardId: null
        }
      ],
      exchangeRates: new Map(),
      today: day('2026-04-10')
    });

    assert.equal(result.isComplete, false);
    assert.equal(result.liabilities.unpricedCount, 1);
    assert.deepEqual(result.liabilities.unpricedCurrencies, ['EUR']);
    assert.equal(result.netWorth, '50000');
  });

  it('treats zero positions as zero assets so liabilities still produce negative net worth', () => {
    const emptyConsolidated: ConsolidatedPortfolioResult = {
      ...baseConsolidated,
      overview: {
        baseCurrency: 'BRL',
        heldPositionCount: 0,
        portfolioCount: 1
      },
      byPortfolio: []
    };

    const result = calculateNetWorth({
      currency: 'BRL',
      consolidated: emptyConsolidated,
      liabilities: [
        {
          amount: '450',
          settledAmount: '0',
          currency: 'BRL',
          dueDate: day('2026-04-15'),
          kind: 'ONE_TIME',
          creditCardId: null
        }
      ],
      exchangeRates: new Map(),
      today: day('2026-04-10')
    });

    assert.equal(result.isComplete, true);
    assert.equal(result.assets.total, '0');
    assert.equal(result.netWorth, '-450');
  });
});
