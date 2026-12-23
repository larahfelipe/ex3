import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { GetConsolidatedPortfolioResponseData } from '@/app/api/v1/portfolio';
import { queryKeys } from '@/lib/react-query';
import { nbsp, renderWithIntl } from '@/test/intl';
import { withQueryData } from '@/test/queries';
import { withRouter } from '@/test/router';

import { ConsolidatedView } from './consolidated-view';

const CONSOLIDATED: GetConsolidatedPortfolioResponseData = {
  overview: {
    baseCurrency: 'BRL',
    heldPositionCount: 1,
    portfolioCount: 1,
    totalValue: '1000',
    investedValue: '800',
    profitLoss: '200',
    profitLossPercent: '0.25'
  },
  marketData: {
    valuedPositionCount: 1,
    missingQuotes: [],
    missingRates: [],
    isFallback: false,
    isStale: false
  },
  allocation: {
    baseCurrency: 'BRL',
    totalValue: '1000',
    byAsset: [
      {
        symbol: 'AAAA3',
        name: 'AAAA3 SA',
        type: 'STOCK',
        marketValue: '1000',
        allocation: '1'
      }
    ],
    byType: [{ type: 'STOCK', marketValue: '1000', allocation: '1' }],
    bySector: [],
    byCurrency: []
  },
  concentration: { positionCount: 1 },
  byPortfolio: [],
  excludedPortfolios: [],
  income: { trailingFrom: '2025-12-23', byCurrency: [] }
};

const render = () =>
  renderWithIntl(
    withRouter(
      withQueryData(
        [[queryKeys.consolidatedPortfolio(null), CONSOLIDATED]],
        <ConsolidatedView />
      )
    )
  );

describe('ConsolidatedView', () => {
  it('stacks each class value under its share below sm, and gives it its own column from sm', () => {
    const markup = render();
    const value = nbsp('R$ 1.000,00').replace(/[$.]/g, '\\$&');

    assert.match(
      markup,
      new RegExp(
        `>Ações</th><td[^>]*>100%<span class="block text-xs text-muted-foreground sm:hidden">${value}</span></td><td class="[^"]*max-sm:hidden[^"]*">${value}</td>`
      )
    );
    assert.match(
      markup,
      /<th[^>]*class="[^"]*max-sm:hidden[^"]*"[^>]*>Valor<\/th><\/tr><\/thead>/
    );
  });
});
