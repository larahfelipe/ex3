import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type {
  GetPortfolioAllocationResponseData,
  InstrumentType
} from '@/app/api/v1/portfolio';
import type { Portfolio } from '@/app/api/v1/portfolios';
import { formatOf } from '@/i18n/format';
import { queryKeys } from '@/lib/react-query';
import { DEFAULT_PORTFOLIO_SETTINGS } from '@/test/fixtures/portfolios';
import { nbsp, renderWithIntl, textOf } from '@/test/intl';
import { withQueryData } from '@/test/queries';

import { AllocationChart } from './allocation-chart';
import {
  assetClassSectionsOf,
  incompleteAssetClassesOf,
  selectAllocationGroups
} from './allocation-groups';
import {
  assetTargetClassGroupsOf,
  classTotalsOf,
  evenPercentsOf,
  initialValuesOf
} from './asset-allocation-targets-schema';
import { ContributionResult } from './contribution-split-dialog';

const PORTFOLIO: Portfolio = {
  id: '0b6f3c8e-1d2a-4f5b-9c7e-2a3b4c5d6e7f',
  name: 'Longo prazo',
  baseCurrency: 'BRL',
  ...DEFAULT_PORTFOLIO_SETTINGS,
  createdAt: '2026-01-02T12:00:00.000Z',
  updatedAt: '2026-01-02T12:00:00.000Z'
};

const TYPE_LABELS: Partial<Record<InstrumentType, string>> = {
  STOCK: 'Ações',
  REIT: 'Fundos imobiliários',
  ETF: 'ETFs'
};

const LABELS = {
  typeOf: (type: InstrumentType) => TYPE_LABELS[type] ?? type,
  currencyNameOf: (currency: string) => currency,
  noSector: 'Sem setor',
  noCurrency: 'Moeda desconhecida'
};

const HOLDINGS = {
  baseCurrency: 'BRL',
  totalValue: '10000',
  byAsset: [
    {
      symbol: 'AAAA3',
      name: 'Alfa',
      type: 'STOCK',
      marketValue: '4000',
      allocation: '0.4'
    },
    {
      symbol: 'BBBB3',
      name: 'Beta',
      type: 'STOCK',
      marketValue: '2000',
      allocation: '0.2'
    },
    {
      symbol: 'CCCC11',
      name: 'Gama',
      type: 'REIT',
      marketValue: '3000',
      allocation: '0.3'
    },
    {
      symbol: 'DDDD11',
      name: 'Delta',
      type: 'ETF',
      marketValue: '1000',
      allocation: '0.1'
    }
  ],
  byType: [
    { type: 'STOCK', marketValue: '6000', allocation: '0.6' },
    { type: 'REIT', marketValue: '3000', allocation: '0.3' },
    { type: 'ETF', marketValue: '1000', allocation: '0.1' }
  ],
  bySector: [],
  byCurrency: []
} satisfies GetPortfolioAllocationResponseData;

const CLASS_TARGETS = {
  targets: [
    { type: 'STOCK', target: '0.5', allocation: '0.6', gap: '-0.1' },
    { type: 'REIT', target: '0.4', allocation: '0.3', gap: '0.1' },
    { type: 'ETF', target: '0.1', allocation: '0.1', gap: '0' }
  ]
} satisfies Partial<GetPortfolioAllocationResponseData>;

const ASSET_TARGETS = [
  {
    symbol: 'EEEE3',
    name: 'Épsilon',
    type: 'STOCK',
    target: '0.2',
    allocation: '0',
    classAllocation: '0',
    gap: '0.2',
    gapValue: '1200',
    portfolioTarget: '0.1'
  },
  {
    symbol: 'AAAA3',
    name: 'Alfa',
    type: 'STOCK',
    target: '0.5',
    marketValue: '4000',
    allocation: '0.4',
    classAllocation: '0.666666666666666666',
    gap: '-0.166666666666666666',
    gapValue: '-1000',
    portfolioTarget: '0.25'
  },
  {
    symbol: 'BBBB3',
    name: 'Beta',
    type: 'STOCK',
    target: '0.3',
    marketValue: '2000',
    allocation: '0.2',
    classAllocation: '0.333333333333333333',
    gap: '-0.033333333333333333',
    gapValue: '-200',
    portfolioTarget: '0.15'
  },
  {
    symbol: 'CCCC11',
    name: 'Gama',
    type: 'REIT',
    target: '1',
    marketValue: '3000',
    allocation: '0.3',
    classAllocation: '1',
    gap: '0',
    gapValue: '0',
    portfolioTarget: '0.4'
  }
] satisfies GetPortfolioAllocationResponseData['assetTargets'];

const PLANNED: GetPortfolioAllocationResponseData = {
  ...HOLDINGS,
  ...CLASS_TARGETS,
  assetTargets: ASSET_TARGETS,
  assetTargetClasses: [
    { type: 'REIT', targetSum: '1', addsUpToWhole: true },
    { type: 'STOCK', targetSum: '1', addsUpToWhole: true }
  ]
};

const renderChart = (allocation: GetPortfolioAllocationResponseData) =>
  renderWithIntl(
    withQueryData(
      [[queryKeys.allocation(PORTFOLIO.id), allocation]],
      <AllocationChart portfolio={PORTFOLIO} />
    )
  );

describe('asset targets within each class', () => {
  it('orders the asset view by class share, then by share within the class, with the unheld planned asset in its class', () => {
    const groups = selectAllocationGroups(PLANNED, 'asset', LABELS);

    assert.deepEqual(
      groups.map(({ key, classKey, isPlanned }) => [key, classKey, isPlanned]),
      [
        ['AAAA3', 'STOCK', true],
        ['BBBB3', 'STOCK', true],
        ['EEEE3', 'STOCK', true],
        ['CCCC11', 'REIT', true],
        ['DDDD11', 'ETF', false]
      ]
    );
    assert.deepEqual(
      groups.map(({ allocation }) => allocation),
      ['0.4', '0.2', '0', '0.3', '0.1']
    );
    assert.equal(groups.at(2)?.marketValue, '0');
    assert.equal(groups.at(2)?.isHeld, false);
    assert.equal(groups.at(0)?.portfolioTarget, '0.25');
    assert.equal(groups.at(4)?.target, undefined);
  });

  it('keeps the share order across all assets while no asset target is set', () => {
    assert.deepEqual(
      selectAllocationGroups(
        { ...HOLDINGS, ...CLASS_TARGETS },
        'asset',
        LABELS
      ).map(({ key, classKey }) => [key, classKey]),
      [
        ['AAAA3', undefined],
        ['CCCC11', undefined],
        ['BBBB3', undefined],
        ['DDDD11', undefined]
      ]
    );
  });

  it('sections the assets by class with its share, its class target and whether its plan adds up', () => {
    const broken = {
      ...PLANNED,
      assetTargetClasses: [
        { type: 'REIT', targetSum: '1', addsUpToWhole: true },
        { type: 'STOCK', targetSum: '0.8', addsUpToWhole: false }
      ]
    } satisfies GetPortfolioAllocationResponseData;
    const sections = assetClassSectionsOf(
      broken,
      selectAllocationGroups(broken, 'asset', LABELS)
    );

    assert.deepEqual(
      sections.map(
        ({
          key,
          allocation,
          classTarget,
          isPlanned,
          addsUpToWhole,
          groups
        }) => [
          key,
          allocation,
          classTarget,
          isPlanned,
          addsUpToWhole,
          groups.map((group) => group.key)
        ]
      ),
      [
        ['STOCK', '0.6', '0.5', true, false, ['AAAA3', 'BBBB3', 'EEEE3']],
        ['REIT', '0.3', '0.4', true, true, ['CCCC11']],
        ['ETF', '0.1', '0.1', false, true, ['DDDD11']]
      ]
    );
    assert.deepEqual(incompleteAssetClassesOf(broken), ['STOCK']);
    assert.deepEqual(incompleteAssetClassesOf(PLANNED), []);
  });

  it('shows each asset against its class, its share of the portfolio target, and a class without a plan as unplanned', () => {
    const text = textOf(renderChart(PLANNED));

    assert.ok(
      text.includes(
        [
          'Ações60% da carteira\u00a0· meta 50%',
          `AAAA3Alfa${nbsp('R$ 4.000,00')}`,
          'Hoje 66,67% de AçõesMeta 50% de Ações≈ 25% da carteira',
          `-16,67 p.p.${nbsp('-R$ 1.000,00')}`
        ].join('')
      )
    );
    assert.ok(
      text.includes(
        `EEEE3Épsilon${nbsp('R$ 0,00')}Hoje 0% de AçõesMeta 20% de Ações`
      )
    );
    assert.ok(
      text.includes(
        `ETFs10% da carteira\u00a0· meta 10%Sem metas por ativoDDDD11Delta${nbsp('R$ 1.000,00')}10% da carteiraSem meta`
      )
    );
    assert.ok(
      text.includes(
        'A maior posição, AAAA3, é 40% da carteira; as 3 maiores somam 90%.'
      )
    );
    assert.ok(text.includes('Dividir um aporte'));
    assert.ok(!text.includes('não somam 100%'));
  });

  it('flags a class whose asset targets no longer add up and withholds the split by asset', () => {
    const text = textOf(
      renderChart({
        ...PLANNED,
        assetTargetClasses: [
          { type: 'REIT', targetSum: '1', addsUpToWhole: true },
          { type: 'STOCK', targetSum: '0.8', addsUpToWhole: false }
        ]
      })
    );

    assert.ok(text.includes('Metas somam 80%'));
    assert.ok(
      text.includes(
        'As metas por ativo de Ações não somam 100%, então a divisão de aportes por ativo fica indisponível.'
      )
    );
    assert.ok(!text.includes('Dividir um aporte'));
  });

  it('asks for class targets before splitting a contribution by asset', () => {
    const text = textOf(
      renderChart({
        ...HOLDINGS,
        assetTargets: ASSET_TARGETS.map(
          ({
            symbol,
            name,
            type,
            target,
            allocation,
            classAllocation,
            gap
          }) => ({
            symbol,
            name,
            type,
            target,
            allocation,
            classAllocation,
            gap
          })
        ),
        assetTargetClasses: PLANNED.assetTargetClasses
      })
    );

    assert.ok(
      text.includes(
        'Para dividir um aporte por ativo, defina também as metas por classe'
      )
    );
    assert.ok(!text.includes('Dividir um aporte'));
    assert.ok(!text.includes('≈'));
  });
});

describe('asset targets form', () => {
  const format = formatOf('pt-BR');

  it('groups the held and planned assets by class, largest class first, with each share of its class', () => {
    assert.deepEqual(assetTargetClassGroupsOf(PLANNED), [
      {
        type: 'STOCK',
        allocation: '0.6',
        classTarget: '0.5',
        entries: [
          {
            symbol: 'AAAA3',
            name: 'Alfa',
            isHeld: true,
            classAllocation: '0.666666666666666666'
          },
          {
            symbol: 'BBBB3',
            name: 'Beta',
            isHeld: true,
            classAllocation: '0.333333333333333333'
          },
          { symbol: 'EEEE3', name: 'Épsilon', isHeld: false }
        ]
      },
      {
        type: 'REIT',
        allocation: '0.3',
        classTarget: '0.4',
        entries: [
          { symbol: 'CCCC11', name: 'Gama', isHeld: true, classAllocation: '1' }
        ]
      },
      {
        type: 'ETF',
        allocation: '0.1',
        classTarget: '0.1',
        entries: [
          {
            symbol: 'DDDD11',
            name: 'Delta',
            isHeld: true,
            classAllocation: '1.000000'
          }
        ]
      }
    ]);
  });

  it('sums each class on its own and tells an empty class from a planned one', () => {
    const groups = assetTargetClassGroupsOf(PLANNED);

    assert.deepEqual(
      classTotalsOf(
        groups,
        { AAAA3: '50', BBBB3: '30,5', EEEE3: 'abc', CCCC11: '100', DDDD11: '' },
        format
      ),
      [
        { type: 'STOCK', hasValues: true, units: 8050n },
        { type: 'REIT', hasValues: true, units: 10000n },
        { type: 'ETF', hasValues: false, units: 0n }
      ]
    );
  });

  it('splits 100% evenly to the cent, giving the cents left over to the first assets', () => {
    assert.deepEqual(evenPercentsOf(['A', 'B', 'C'], format), {
      A: '33,34',
      B: '33,33',
      C: '33,33'
    });
    assert.deepEqual(evenPercentsOf(['A', 'B', 'C'], formatOf('en-US')), {
      A: '33.34',
      B: '33.33',
      C: '33.33'
    });
    assert.deepEqual(evenPercentsOf(['A', 'B'], format), { A: '50', B: '50' });
    assert.deepEqual(evenPercentsOf([], format), {});
  });

  it("fills the saved targets in the locale's decimal format and leaves an asset outside the plan empty", () => {
    const allocation = {
      ...PLANNED,
      assetTargets: [
        {
          symbol: 'AAAA3',
          name: 'Alfa',
          type: 'STOCK',
          target: '0.3333',
          tolerance: '0.05',
          allocation: '0.4'
        },
        {
          symbol: 'BBBB3',
          name: 'Beta',
          type: 'STOCK',
          target: '0',
          allocation: '0.2'
        }
      ]
    } satisfies GetPortfolioAllocationResponseData;

    assert.deepEqual(initialValuesOf(['AAAA3', 'BBBB3'], allocation, format), {
      percents: { AAAA3: '33,33', BBBB3: '' },
      tolerances: { AAAA3: '5', BBBB3: '' }
    });
  });
});

describe('contribution split by asset', () => {
  it('splits by class first, then lists the assets of each class with their target and share of the class after', () => {
    const text = textOf(
      renderWithIntl(
        <ContributionResult
          split={{
            baseCurrency: 'BRL',
            amount: '1000',
            totalValue: '10000',
            totalValueAfter: '11000',
            byType: [
              {
                type: 'STOCK',
                target: '0.5',
                marketValue: '6000',
                contribution: '0',
                marketValueAfter: '6000',
                allocationAfter: '0.545454545454545454'
              },
              {
                type: 'REIT',
                target: '0.4',
                marketValue: '3000',
                contribution: '900',
                marketValueAfter: '3900',
                allocationAfter: '0.354545454545454545'
              },
              {
                type: 'ETF',
                target: '0.1',
                marketValue: '1000',
                contribution: '100',
                marketValueAfter: '1100',
                allocationAfter: '0.1'
              }
            ],
            byAsset: [
              {
                symbol: 'AAAA3',
                name: 'Alfa',
                type: 'STOCK',
                target: '0.5',
                marketValue: '4000',
                contribution: '0',
                marketValueAfter: '4000',
                allocationAfter: '0.363636363636363636',
                classAllocationAfter: '0.666666666666666666'
              },
              {
                symbol: 'CCCC11',
                name: 'Gama',
                type: 'REIT',
                target: '1',
                marketValue: '3000',
                contribution: '900',
                marketValueAfter: '3900',
                allocationAfter: '0.354545454545454545',
                classAllocationAfter: '1'
              }
            ]
          }}
        />
      )
    );

    assert.ok(text.includes(`Divisão de ${nbsp('R$ 1.000,00')} por ativo`));
    assert.ok(
      text.includes(
        [
          `Fundos imobiliáriosMeta 40%${nbsp('R$ 900,00')}35,45%`,
          `CCCC11GamaMeta 100% de Fundos imobiliários${nbsp('R$ 900,00')}100%`,
          `ETFsMeta 10%${nbsp('R$ 100,00')}10%`,
          'Sem metas por ativo nesta classe: o valor fica com a classe.',
          `AçõesMeta 50%${nbsp('R$ 0,00')}54,55%`,
          `AAAA3AlfaMeta 50% de Ações${nbsp('R$ 0,00')}66,67%`
        ].join('')
      )
    );
    assert.ok(text.includes('primeiro entre as classes'));
  });
});
