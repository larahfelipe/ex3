import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  addsUpToWhole,
  compareWithAssetTargets,
  compareWithTargets,
  splitContribution,
  splitContributionByAsset,
  type AssetTargetComparison,
  type TargetComparison
} from './AllocationTargets';
import type { PortfolioAllocation } from './PortfolioValuation';

const allocationOf = (
  allocation: Partial<PortfolioAllocation> & Pick<PortfolioAllocation, 'byType'>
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

  it('evaluates tolerance bands including the exact boundary', () => {
    const compared = compareWithTargets(PRICED_ALLOCATION, [
      { type: 'STOCK', share: '0.5', tolerance: '0.1' },
      { type: 'ETF', share: '0.3', tolerance: '0.05' },
      { type: 'BOND', share: '0.2', tolerance: '0.25' }
    ]);

    assert.deepEqual(
      compared.map(({ type, gap, tolerance, isOutsideBand }) => ({
        type,
        gap,
        tolerance,
        isOutsideBand
      })),
      [
        { type: 'BOND', gap: '0.2', tolerance: '0.25', isOutsideBand: false },
        {
          type: 'CRYPTO',
          gap: '-0.2',
          tolerance: undefined,
          isOutsideBand: undefined
        },
        { type: 'ETF', gap: '0.1', tolerance: '0.05', isOutsideBand: true },
        { type: 'STOCK', gap: '-0.1', tolerance: '0.1', isOutsideBand: false }
      ]
    );
  });
});

describe('compareWithAssetTargets', () => {
  const ASSET_ALLOCATION = allocationOf({
    totalValue: '10000',
    byType: [],
    byAsset: [
      {
        symbol: 'ITUB4',
        name: 'Itau Unibanco',
        marketValue: '6000',
        allocation: '0.6'
      },
      {
        symbol: 'PETR4',
        name: 'Petrobras',
        marketValue: '2500',
        allocation: '0.25'
      },
      {
        symbol: 'VALE3',
        name: 'Vale',
        marketValue: '1500',
        allocation: '0.15'
      }
    ]
  });

  it('compares held and targeted assets, handling untargeted holdings, unheld targets, and tolerance bands', () => {
    assert.deepEqual(
      compareWithAssetTargets(ASSET_ALLOCATION, [
        {
          instrumentId: 'i1',
          symbol: 'ITUB4',
          share: '0.5',
          tolerance: '0.1'
        },
        {
          instrumentId: 'i2',
          symbol: 'PETR4',
          share: '0.3',
          tolerance: '0.04'
        },
        {
          instrumentId: 'i3',
          symbol: 'WEGE3',
          name: 'WEG',
          share: '0.2',
          tolerance: '0.25'
        }
      ]),
      [
        {
          symbol: 'ITUB4',
          name: 'Itau Unibanco',
          target: '0.5',
          marketValue: '6000',
          allocation: '0.6',
          gap: '-0.1',
          gapValue: '-1000',
          tolerance: '0.1',
          isOutsideBand: false
        },
        {
          symbol: 'PETR4',
          name: 'Petrobras',
          target: '0.3',
          marketValue: '2500',
          allocation: '0.25',
          gap: '0.05',
          gapValue: '500',
          tolerance: '0.04',
          isOutsideBand: true
        },
        {
          symbol: 'VALE3',
          name: 'Vale',
          target: '0',
          marketValue: '1500',
          allocation: '0.15',
          gap: '-0.15',
          gapValue: '-1500'
        },
        {
          symbol: 'WEGE3',
          name: 'WEG',
          target: '0.2',
          marketValue: '0',
          allocation: '0',
          gap: '0.2',
          gapValue: '2000',
          tolerance: '0.25',
          isOutsideBand: false
        }
      ]
    );
  });

  it('falls back to symbol as name and omits gaps while any asset lacks a quote', () => {
    assert.deepEqual(
      compareWithAssetTargets(
        allocationOf({
          byType: [],
          byAsset: [
            { symbol: 'ITUB4', name: 'Itau Unibanco', marketValue: '500' },
            { symbol: 'PETR4', name: 'Petrobras' }
          ]
        }),
        [
          {
            instrumentId: 'i1',
            symbol: 'PETR4',
            share: '0.6',
            tolerance: '0.05'
          },
          { instrumentId: 'i2', symbol: 'WEGE3', share: '0.4' }
        ]
      ),
      [
        {
          symbol: 'ITUB4',
          name: 'Itau Unibanco',
          target: '0',
          marketValue: '500'
        },
        {
          symbol: 'PETR4',
          name: 'Petrobras',
          target: '0.6',
          tolerance: '0.05'
        },
        {
          symbol: 'WEGE3',
          name: 'WEGE3',
          target: '0.4',
          marketValue: '0'
        }
      ]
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

describe('splitContributionByAsset', () => {
  it('splits contribution proportionally to asset shortfall without overshooting overweight assets', () => {
    const comparison: Array<AssetTargetComparison> = [
      { symbol: 'ITUB4', name: 'Itau', target: '0.5', marketValue: '6000' },
      {
        symbol: 'PETR4',
        name: 'Petrobras',
        target: '0.3',
        marketValue: '2000'
      },
      { symbol: 'VALE3', name: 'Vale', target: '0', marketValue: '2000' },
      { symbol: 'WEGE3', name: 'WEG', target: '0.2', marketValue: '0' }
    ];

    assert.deepEqual(
      splitContributionByAsset(
        comparison,
        { baseCurrency: 'BRL', totalValue: '10000' },
        '1000'
      ),
      {
        baseCurrency: 'BRL',
        amount: '1000',
        totalValue: '10000',
        totalValueAfter: '11000',
        byType: [],
        byAsset: [
          {
            symbol: 'ITUB4',
            name: 'Itau',
            target: '0.5',
            marketValue: '6000',
            contribution: '0',
            marketValueAfter: '6000',
            allocationAfter: '0.545454545454545454'
          },
          {
            symbol: 'PETR4',
            name: 'Petrobras',
            target: '0.3',
            marketValue: '2000',
            contribution: '371.43',
            marketValueAfter: '2371.43',
            allocationAfter: '0.215584545454545454'
          },
          {
            symbol: 'VALE3',
            name: 'Vale',
            target: '0',
            marketValue: '2000',
            contribution: '0',
            marketValueAfter: '2000',
            allocationAfter: '0.181818181818181818'
          },
          {
            symbol: 'WEGE3',
            name: 'WEG',
            target: '0.2',
            marketValue: '0',
            contribution: '628.57',
            marketValueAfter: '628.57',
            allocationAfter: '0.057142727272727272'
          }
        ]
      }
    );
  });

  it('rounds asset splits to minor units using largest remainders', () => {
    const split = splitContributionByAsset(
      [
        { symbol: 'A', name: 'Asset A', target: '0.3333', marketValue: '0' },
        { symbol: 'B', name: 'Asset B', target: '0.3333', marketValue: '0' },
        { symbol: 'C', name: 'Asset C', target: '0.3334', marketValue: '0' }
      ],
      { baseCurrency: 'BRL', totalValue: '0' },
      '10'
    );

    assert.deepEqual(
      split.byAsset?.map(({ symbol, contribution }) => [symbol, contribution]),
      [
        ['A', '3.33'],
        ['B', '3.33'],
        ['C', '3.34']
      ]
    );
  });

  it('omits asset split amounts while any asset lacks a quote', () => {
    assert.deepEqual(
      splitContributionByAsset(
        [
          { symbol: 'ITUB4', name: 'Itau', target: '0.5', marketValue: '500' },
          { symbol: 'PETR4', name: 'Petrobras', target: '0.5' }
        ],
        { baseCurrency: 'BRL' },
        '1000'
      ),
      {
        baseCurrency: 'BRL',
        amount: '1000',
        byType: [],
        byAsset: [
          { symbol: 'ITUB4', name: 'Itau', target: '0.5', marketValue: '500' },
          { symbol: 'PETR4', name: 'Petrobras', target: '0.5' }
        ]
      }
    );
  });
});
