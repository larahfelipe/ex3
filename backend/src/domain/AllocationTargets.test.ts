import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  addsUpToWhole,
  compareWithAssetTargets,
  compareWithTargets,
  splitContribution,
  splitContributionByAsset,
  sumAssetTargetsByClass,
  type TargetComparison
} from './AllocationTargets';
import type { PortfolioAllocation } from './PortfolioValuation';
import { ValuationDecimal } from './PositionValuation';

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

describe('sumAssetTargetsByClass', () => {
  it('sums each class in class code order and tells whether it is whole', () => {
    assert.deepEqual(
      sumAssetTargetsByClass([
        { type: 'STOCK', share: '0.6' },
        { type: 'REIT', share: '1' },
        { type: 'STOCK', share: '0.3' },
        { type: 'ETF', share: '0.5' },
        { type: 'ETF', share: '0.5' }
      ]),
      [
        { type: 'ETF', targetSum: '1', addsUpToWhole: true },
        { type: 'REIT', targetSum: '1', addsUpToWhole: true },
        { type: 'STOCK', targetSum: '0.9', addsUpToWhole: false }
      ]
    );
    assert.deepEqual(sumAssetTargetsByClass([]), []);
  });
});

const CLASS_ALLOCATION = allocationOf({
  totalValue: '10000',
  byType: [
    { type: 'REIT', marketValue: '2000', allocation: '0.2' },
    { type: 'STOCK', marketValue: '8000', allocation: '0.8' }
  ],
  byAsset: [
    {
      symbol: 'HGLG11',
      name: 'CSHG Logistica',
      type: 'REIT',
      marketValue: '2000',
      allocation: '0.2'
    },
    {
      symbol: 'ITUB4',
      name: 'Itau Unibanco',
      type: 'STOCK',
      marketValue: '4000',
      allocation: '0.4'
    },
    {
      symbol: 'PETR4',
      name: 'Petrobras',
      type: 'STOCK',
      marketValue: '3000',
      allocation: '0.3'
    },
    {
      symbol: 'VALE3',
      name: 'Vale',
      type: 'STOCK',
      marketValue: '1000',
      allocation: '0.1'
    }
  ]
});

const STOCK_PLAN = [
  {
    instrumentId: 'i1',
    symbol: 'ITUB4',
    type: 'STOCK',
    share: '0.5',
    tolerance: '0.05'
  },
  {
    instrumentId: 'i2',
    symbol: 'PETR4',
    type: 'STOCK',
    share: '0.3',
    tolerance: '0.04'
  },
  {
    instrumentId: 'i3',
    symbol: 'WEGE3',
    name: 'WEG',
    type: 'STOCK',
    share: '0.2',
    tolerance: '0.25'
  }
] as const;

describe('compareWithAssetTargets', () => {
  it('measures each asset of a planned class against its share of the class, leaving unplanned classes out', () => {
    assert.deepEqual(
      compareWithAssetTargets(CLASS_ALLOCATION, STOCK_PLAN, [
        { type: 'STOCK', share: '0.7' },
        { type: 'REIT', share: '0.3' }
      ]),
      {
        assetTargetClasses: [
          { type: 'STOCK', targetSum: '1', addsUpToWhole: true }
        ],
        assetTargets: [
          {
            symbol: 'ITUB4',
            name: 'Itau Unibanco',
            type: 'STOCK',
            target: '0.5',
            marketValue: '4000',
            allocation: '0.4',
            classAllocation: '0.5',
            gap: '0',
            gapValue: '0',
            tolerance: '0.05',
            isOutsideBand: false,
            portfolioTarget: '0.35'
          },
          {
            symbol: 'PETR4',
            name: 'Petrobras',
            type: 'STOCK',
            target: '0.3',
            marketValue: '3000',
            allocation: '0.3',
            classAllocation: '0.375',
            gap: '-0.075',
            gapValue: '-600',
            tolerance: '0.04',
            isOutsideBand: true,
            portfolioTarget: '0.21'
          },
          {
            symbol: 'VALE3',
            name: 'Vale',
            type: 'STOCK',
            target: '0',
            marketValue: '1000',
            allocation: '0.1',
            classAllocation: '0.125',
            gap: '-0.125',
            gapValue: '-1000',
            portfolioTarget: '0'
          },
          {
            symbol: 'WEGE3',
            name: 'WEG',
            type: 'STOCK',
            target: '0.2',
            marketValue: '0',
            allocation: '0',
            classAllocation: '0',
            gap: '0.2',
            gapValue: '1600',
            tolerance: '0.25',
            isOutsideBand: false,
            portfolioTarget: '0.14'
          }
        ]
      }
    );
  });

  it('gives no portfolio target without class targets, and a zero one to a class the class plan leaves out', () => {
    const withoutClassPlan = compareWithAssetTargets(
      CLASS_ALLOCATION,
      STOCK_PLAN
    );
    const withoutStock = compareWithAssetTargets(CLASS_ALLOCATION, STOCK_PLAN, [
      { type: 'REIT', share: '1' }
    ]);

    assert.ok(
      withoutClassPlan.assetTargets.every(
        (item) => !('portfolioTarget' in item)
      )
    );
    assert.deepEqual(
      withoutStock.assetTargets.map(({ portfolioTarget }) => portfolioTarget),
      ['0', '0', '0', '0']
    );
  });

  it('compares a fully quoted class while another class lacks a quote, and omits gaps in a class that lacks one', () => {
    const { assetTargets } = compareWithAssetTargets(
      allocationOf({
        byType: [{ type: 'REIT', marketValue: '2000' }, { type: 'STOCK' }],
        byAsset: [
          {
            symbol: 'HGLG11',
            name: 'CSHG Logistica',
            type: 'REIT',
            marketValue: '2000'
          },
          {
            symbol: 'ITUB4',
            name: 'Itau Unibanco',
            type: 'STOCK',
            marketValue: '500'
          },
          { symbol: 'PETR4', name: 'Petrobras', type: 'STOCK' }
        ]
      }),
      [
        { instrumentId: 'i1', symbol: 'HGLG11', type: 'REIT', share: '1' },
        {
          instrumentId: 'i2',
          symbol: 'PETR4',
          type: 'STOCK',
          share: '0.6',
          tolerance: '0.05'
        },
        { instrumentId: 'i3', symbol: 'WEGE3', type: 'STOCK', share: '0.4' }
      ]
    );

    assert.deepEqual(assetTargets, [
      {
        symbol: 'HGLG11',
        name: 'CSHG Logistica',
        type: 'REIT',
        target: '1',
        marketValue: '2000',
        classAllocation: '1',
        gap: '0',
        gapValue: '0'
      },
      {
        symbol: 'ITUB4',
        name: 'Itau Unibanco',
        type: 'STOCK',
        target: '0',
        marketValue: '500'
      },
      {
        symbol: 'PETR4',
        name: 'Petrobras',
        type: 'STOCK',
        target: '0.6',
        tolerance: '0.05'
      },
      {
        symbol: 'WEGE3',
        name: 'WEGE3',
        type: 'STOCK',
        target: '0.4',
        marketValue: '0'
      }
    ]);
  });

  it('reports a class whose targets no longer add up, as after an asset changes class', () => {
    const { assetTargets, assetTargetClasses } = compareWithAssetTargets(
      CLASS_ALLOCATION,
      [
        { instrumentId: 'i1', symbol: 'ITUB4', type: 'STOCK', share: '0.5' },
        { instrumentId: 'i2', symbol: 'PETR4', type: 'STOCK', share: '0.3' },
        { instrumentId: 'i3', symbol: 'BOVA11', type: 'ETF', share: '0.2' }
      ]
    );

    assert.deepEqual(assetTargetClasses, [
      { type: 'ETF', targetSum: '0.2', addsUpToWhole: false },
      { type: 'STOCK', targetSum: '0.8', addsUpToWhole: false }
    ]);
    assert.deepEqual(assetTargets[0], {
      symbol: 'BOVA11',
      name: 'BOVA11',
      type: 'ETF',
      target: '0.2',
      marketValue: '0',
      allocation: '0'
    });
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
  const ALLOCATION = allocationOf({
    totalValue: '10000',
    byType: [
      { type: 'CRYPTO', marketValue: '2000', allocation: '0.2' },
      { type: 'REIT', marketValue: '2000', allocation: '0.2' },
      { type: 'STOCK', marketValue: '6000', allocation: '0.6' }
    ],
    byAsset: [
      {
        symbol: 'BTC',
        name: 'Bitcoin',
        type: 'CRYPTO',
        marketValue: '2000',
        allocation: '0.2'
      },
      {
        symbol: 'HGLG11',
        name: 'CSHG Logistica',
        type: 'REIT',
        marketValue: '1200',
        allocation: '0.12'
      },
      {
        symbol: 'XPML11',
        name: 'XP Malls',
        type: 'REIT',
        marketValue: '800',
        allocation: '0.08'
      },
      {
        symbol: 'ITUB4',
        name: 'Itau Unibanco',
        type: 'STOCK',
        marketValue: '3000',
        allocation: '0.3'
      },
      {
        symbol: 'PETR4',
        name: 'Petrobras',
        type: 'STOCK',
        marketValue: '2000',
        allocation: '0.2'
      },
      {
        symbol: 'VALE3',
        name: 'Vale',
        type: 'STOCK',
        marketValue: '1000',
        allocation: '0.1'
      }
    ]
  });
  const CLASS_PLAN = [
    { type: 'STOCK', share: '0.6' },
    { type: 'REIT', share: '0.3' },
    { type: 'CRYPTO', share: '0.1' }
  ] as const;
  const ASSET_PLAN = [
    { instrumentId: 'i1', symbol: 'HGLG11', type: 'REIT', share: '0.5' },
    { instrumentId: 'i2', symbol: 'XPML11', type: 'REIT', share: '0.5' },
    { instrumentId: 'i3', symbol: 'ITUB4', type: 'STOCK', share: '0.5' },
    { instrumentId: 'i4', symbol: 'PETR4', type: 'STOCK', share: '0.3' },
    {
      instrumentId: 'i5',
      symbol: 'WEGE3',
      name: 'WEG',
      type: 'STOCK',
      share: '0.2'
    }
  ] as const;

  const splitOf = (
    allocation: PortfolioAllocation,
    amount: string,
    classPlan: ReadonlyArray<{ type: string; share: string }> = CLASS_PLAN,
    assetPlan: Parameters<typeof compareWithAssetTargets>[1] = ASSET_PLAN
  ) =>
    splitContributionByAsset(
      compareWithTargets(allocation, classPlan as typeof CLASS_PLAN),
      compareWithAssetTargets(
        allocation,
        assetPlan,
        classPlan as typeof CLASS_PLAN
      ).assetTargets,
      allocation,
      amount
    );

  it('splits across the classes first, then each class part across its assets by their shortfall within the class', () => {
    const split = splitOf(ALLOCATION, '2000');

    assert.deepEqual(
      split.byType.map(({ type, contribution }) => [type, contribution]),
      [
        ['CRYPTO', '0'],
        ['REIT', '1142.86'],
        ['STOCK', '857.14']
      ]
    );
    assert.equal(split.totalValueAfter, '12000');
    assert.deepEqual(split.byAsset, [
      {
        symbol: 'HGLG11',
        name: 'CSHG Logistica',
        type: 'REIT',
        target: '0.5',
        marketValue: '1200',
        contribution: '371.43',
        marketValueAfter: '1571.43',
        allocationAfter: '0.1309525',
        classAllocationAfter: '0.5'
      },
      {
        symbol: 'XPML11',
        name: 'XP Malls',
        type: 'REIT',
        target: '0.5',
        marketValue: '800',
        contribution: '771.43',
        marketValueAfter: '1571.43',
        allocationAfter: '0.1309525',
        classAllocationAfter: '0.5'
      },
      {
        symbol: 'ITUB4',
        name: 'Itau Unibanco',
        type: 'STOCK',
        target: '0.5',
        marketValue: '3000',
        contribution: '197.8',
        marketValueAfter: '3197.8',
        allocationAfter: '0.266483333333333333',
        classAllocationAfter: '0.466346027644178185'
      },
      {
        symbol: 'PETR4',
        name: 'Petrobras',
        type: 'STOCK',
        target: '0.3',
        marketValue: '2000',
        contribution: '26.37',
        marketValueAfter: '2026.37',
        allocationAfter: '0.168864166666666666',
        classAllocationAfter: '0.295512414796839498'
      },
      {
        symbol: 'VALE3',
        name: 'Vale',
        type: 'STOCK',
        target: '0',
        marketValue: '1000',
        contribution: '0',
        marketValueAfter: '1000',
        allocationAfter: '0.083333333333333333',
        classAllocationAfter: '0.14583339409724754'
      },
      {
        symbol: 'WEGE3',
        name: 'WEG',
        type: 'STOCK',
        target: '0.2',
        marketValue: '0',
        contribution: '632.97',
        marketValueAfter: '632.97',
        allocationAfter: '0.0527475',
        classAllocationAfter: '0.092308163461734775'
      }
    ]);
  });

  it('adds every class part up to the amount it got, leftover minor units going to the largest remainders', () => {
    const split = splitOf(
      allocationOf({
        totalValue: '0',
        byType: [],
        byAsset: []
      }),
      '10',
      [{ type: 'STOCK', share: '1' }],
      [
        { instrumentId: 'a', symbol: 'A', type: 'STOCK', share: '0.3333' },
        { instrumentId: 'b', symbol: 'B', type: 'STOCK', share: '0.3333' },
        { instrumentId: 'c', symbol: 'C', type: 'STOCK', share: '0.3334' }
      ]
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

  it('gives nothing to the assets of a class that gets nothing, including one the class plan leaves out', () => {
    const overweightStock = splitOf(ALLOCATION, '100', [
      { type: 'STOCK', share: '0.4' },
      { type: 'REIT', share: '0.4' },
      { type: 'CRYPTO', share: '0.2' }
    ]);
    const stockLeftOut = splitOf(ALLOCATION, '100', [
      { type: 'REIT', share: '0.5' },
      { type: 'CRYPTO', share: '0.5' }
    ]);

    for (const split of [overweightStock, stockLeftOut]) {
      assert.deepEqual(
        split.byAsset
          ?.filter(({ type }) => type === 'STOCK')
          .map(({ contribution }) => contribution),
        ['0', '0', '0', '0']
      );
      assert.equal(
        sumOfContributions(split.byAsset ?? []),
        split.byType.find(({ type }) => type === 'REIT')?.contribution
      );
    }
  });

  it('keeps a class without asset targets whole, in the class split only', () => {
    const split = splitOf(ALLOCATION, '2000');

    assert.ok(split.byAsset?.every(({ type }) => type !== 'CRYPTO'));
  });

  it('omits every amount while any position lacks a quote', () => {
    assert.deepEqual(
      splitOf(
        allocationOf({
          byType: [{ type: 'REIT', marketValue: '2000' }, { type: 'STOCK' }],
          byAsset: [
            {
              symbol: 'HGLG11',
              name: 'CSHG Logistica',
              type: 'REIT',
              marketValue: '2000'
            },
            { symbol: 'ITUB4', name: 'Itau Unibanco', type: 'STOCK' }
          ]
        }),
        '1000',
        [
          { type: 'STOCK', share: '0.5' },
          { type: 'REIT', share: '0.5' }
        ],
        [{ instrumentId: 'i1', symbol: 'ITUB4', type: 'STOCK', share: '1' }]
      ),
      {
        baseCurrency: 'BRL',
        amount: '1000',
        byType: [
          { type: 'REIT', target: '0.5', marketValue: '2000' },
          { type: 'STOCK', target: '0.5' }
        ],
        byAsset: [
          {
            symbol: 'ITUB4',
            name: 'Itau Unibanco',
            type: 'STOCK',
            target: '1'
          }
        ]
      }
    );
  });
});

const sumOfContributions = (
  parts: ReadonlyArray<Partial<Record<'contribution', string>>>
) =>
  parts
    .reduce(
      (total, { contribution }) => total.add(contribution ?? 0),
      new ValuationDecimal(0)
    )
    .toFixed();
