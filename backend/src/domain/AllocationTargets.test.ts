import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  addsUpToWhole,
  compareWithTargets,
  splitContribution,
  type TargetComparison
} from './AllocationTargets';
import type { PortfolioAllocation } from './PortfolioValuation';

const allocationOf = (
  allocation: Pick<PortfolioAllocation, 'totalValue' | 'byType'>
): PortfolioAllocation => ({
  baseCurrency: 'BRL',
  byAsset: [],
  bySector: [],
  byCurrency: [],
  ...allocation
});

const PRICED_ALLOCATION = allocationOf({
  totalValue: '10000',
  byType: [
    { type: 'CRYPTO', marketValue: '2000', allocation: '0.2' },
    { type: 'ETF', marketValue: '2000', allocation: '0.2' },
    { type: 'STOCK', marketValue: '6000', allocation: '0.6' }
  ]
});

const PLAN = [
  { type: 'STOCK', share: '0.5' },
  { type: 'ETF', share: '0.3' },
  { type: 'BOND', share: '0.2' }
] as const;

describe('addsUpToWhole', () => {
  it('accepts shares that add up to exactly 1', () => {
    assert.equal(addsUpToWhole(['0.3333', '0.3333', '0.3334']), true);
    assert.equal(addsUpToWhole(['1']), true);
  });

  it('refuses shares that fall short of 1 or pass it', () => {
    assert.equal(addsUpToWhole(['0.5', '0.4999']), false);
    assert.equal(addsUpToWhole(['0.5', '0.5001']), false);
    assert.equal(addsUpToWhole([]), false);
  });
});

describe('compareWithTargets', () => {
  it('compares every planned and held class with its target, a held class outside the plan counting as a target of 0', () => {
    assert.deepEqual(compareWithTargets(PRICED_ALLOCATION, PLAN), [
      {
        type: 'BOND',
        target: '0.2',
        marketValue: '0',
        allocation: '0',
        gap: '0.2',
        gapValue: '2000'
      },
      {
        type: 'CRYPTO',
        target: '0',
        marketValue: '2000',
        allocation: '0.2',
        gap: '-0.2',
        gapValue: '-2000'
      },
      {
        type: 'ETF',
        target: '0.3',
        marketValue: '2000',
        allocation: '0.2',
        gap: '0.1',
        gapValue: '1000'
      },
      {
        type: 'STOCK',
        target: '0.5',
        marketValue: '6000',
        allocation: '0.6',
        gap: '-0.1',
        gapValue: '-1000'
      }
    ]);
  });

  it('leaves the shares and gaps out while a position has no value', () => {
    assert.deepEqual(
      compareWithTargets(
        allocationOf({
          byType: [{ type: 'ETF', marketValue: '100' }, { type: 'STOCK' }]
        }),
        [
          { type: 'STOCK', share: '0.6' },
          { type: 'BOND', share: '0.4' }
        ]
      ),
      [
        { type: 'BOND', target: '0.4', marketValue: '0' },
        { type: 'ETF', target: '0', marketValue: '100' },
        { type: 'STOCK', target: '0.6' }
      ]
    );
  });

  it('leaves the shares and gaps out of a portfolio worth nothing', () => {
    assert.deepEqual(
      compareWithTargets(allocationOf({ totalValue: '0', byType: [] }), [
        { type: 'STOCK', share: '1' }
      ]),
      [{ type: 'STOCK', target: '1', marketValue: '0' }]
    );
  });
});

describe('splitContribution', () => {
  const comparison = compareWithTargets(PRICED_ALLOCATION, PLAN);

  it('splits an amount across the classes below target in proportion to what each lacks after it, to the minor unit', () => {
    const split = splitContribution(comparison, PRICED_ALLOCATION, '1000');

    assert.deepEqual(split, {
      baseCurrency: 'BRL',
      amount: '1000',
      totalValue: '10000',
      totalValueAfter: '11000',
      byType: [
        {
          type: 'BOND',
          target: '0.2',
          marketValue: '0',
          contribution: '628.57',
          marketValueAfter: '628.57',
          allocationAfter: '0.057142727272727272'
        },
        {
          type: 'CRYPTO',
          target: '0',
          marketValue: '2000',
          contribution: '0',
          marketValueAfter: '2000',
          allocationAfter: '0.181818181818181818'
        },
        {
          type: 'ETF',
          target: '0.3',
          marketValue: '2000',
          contribution: '371.43',
          marketValueAfter: '2371.43',
          allocationAfter: '0.215584545454545454'
        },
        {
          type: 'STOCK',
          target: '0.5',
          marketValue: '6000',
          contribution: '0',
          marketValueAfter: '6000',
          allocationAfter: '0.545454545454545454'
        }
      ]
    });
  });

  it('splits the first amount of a portfolio worth nothing by the targets alone', () => {
    const targets: Array<TargetComparison> = [
      { type: 'BOND', target: '0.4', marketValue: '0' },
      { type: 'STOCK', target: '0.6', marketValue: '0' }
    ];

    assert.deepEqual(
      splitContribution(
        targets,
        { baseCurrency: 'BRL', totalValue: '0' },
        '100.01'
      ).byType.map(({ type, contribution, allocationAfter }) => ({
        type,
        contribution,
        allocationAfter
      })),
      [
        {
          type: 'BOND',
          contribution: '40',
          allocationAfter: '0.399960003999600039'
        },
        {
          type: 'STOCK',
          contribution: '60.01',
          allocationAfter: '0.60003999600039996'
        }
      ]
    );
  });

  it('gives each leftover minor unit to the largest remainder, and a tie to the first class', () => {
    const contributionsOf = (
      targets: Array<TargetComparison>,
      amount: string
    ) =>
      splitContribution(
        targets,
        { baseCurrency: 'JPY', totalValue: '0' },
        amount
      ).byType.map(({ contribution }) => contribution);

    assert.deepEqual(
      contributionsOf(
        [
          { type: 'BOND', target: '0.3333', marketValue: '0' },
          { type: 'ETF', target: '0.3333', marketValue: '0' },
          { type: 'STOCK', target: '0.3334', marketValue: '0' }
        ],
        '1000'
      ),
      ['333', '333', '334']
    );
    assert.deepEqual(
      contributionsOf(
        [
          { type: 'ETF', target: '0.5', marketValue: '0' },
          { type: 'STOCK', target: '0.5', marketValue: '0' }
        ],
        '1001'
      ),
      ['501', '500']
    );
  });

  it('leaves the split out while a position has no value', () => {
    assert.deepEqual(
      splitContribution(
        [
          { type: 'BOND', target: '0.4', marketValue: '0' },
          { type: 'STOCK', target: '0.6' }
        ],
        { baseCurrency: 'BRL' },
        '500'
      ),
      {
        baseCurrency: 'BRL',
        amount: '500',
        byType: [
          { type: 'BOND', target: '0.4', marketValue: '0' },
          { type: 'STOCK', target: '0.6' }
        ]
      }
    );
  });
});
