import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type {
  GetPortfolioPositionsResponseData,
  PositionListingParams
} from '@/app/api/v1/portfolio';
import type { Portfolio } from '@/app/api/v1/portfolios';
import { FIRST_PAGE } from '@/lib/pagination';
import { queryKeys } from '@/lib/react-query';
import { DEFAULT_PORTFOLIO_SETTINGS } from '@/test/fixtures/portfolios';
import { renderWithIntl, textOf } from '@/test/intl';
import { withQueryData } from '@/test/queries';
import { withRouter } from '@/test/router';

import { PositionsTable, positionStatusOf } from './positions-table';

const PORTFOLIO: Portfolio = {
  id: 'portfolio-1',
  name: 'Principal',
  baseCurrency: 'BRL',
  ...DEFAULT_PORTFOLIO_SETTINGS,
  hideClosedPositions: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

const LISTING: PositionListingParams = {
  page: FIRST_PAGE,
  pageSize: 10,
  sortBy: 'symbol',
  sortOrder: 'asc'
};

const pageOf = (
  symbols: ReadonlyArray<string>,
  statusCounts: GetPortfolioPositionsResponseData['statusCounts']
): GetPortfolioPositionsResponseData => ({
  page: FIRST_PAGE,
  pageSize: 10,
  total: symbols.length,
  totalPages: symbols.length === 0 ? 0 : 1,
  statusCounts,
  items: symbols.map((symbol) => ({
    symbol,
    name: `${symbol} SA`,
    quantity: '10',
    baseCurrency: 'BRL'
  }))
});

const noop = () => undefined;

const PRICED: GetPortfolioPositionsResponseData = {
  ...pageOf(['AAAA3'], { open: 1, closed: 0 }),
  items: [
    {
      symbol: 'AAAA3',
      name: 'AAAA3 SA',
      quantity: '10',
      baseCurrency: 'BRL',
      marketValue: '1000',
      profitLoss: '200',
      profitLossPercent: '0.25',
      allocation: '0.25'
    }
  ]
};

const narrowCellsOf = (markup: string) => {
  const [, rowHeader = ''] =
    /<th[^>]*scope="row"[^>]*>(.*?)<\/th>/.exec(markup) ?? [];
  const [, valueCell = ''] =
    /<td[^>]*>((?:(?!<\/td>).)*R\$\s1\.000,00(?:(?!<\/td>).)*)<\/td>/.exec(
      markup
    ) ?? [];

  return { rowHeader, valueCell };
};

const render = (
  portfolio: Portfolio,
  search: string,
  listing: PositionListingParams,
  data: GetPortfolioPositionsResponseData
) =>
  renderWithIntl(
    withRouter(
      withQueryData(
        [[queryKeys.positions(portfolio.id, listing), data]],
        <PositionsTable
          portfolio={portfolio}
          onAddAsset={noop}
          onAddTransaction={noop}
          onDeleteAsset={noop}
        />
      ),
      search
    )
  );

describe('positionStatusOf', () => {
  it('lists every position by default while the portfolio shows the closed ones', () => {
    const status = positionStatusOf(undefined, false);

    assert.equal(status.choice, 'all');
    assert.equal(status.filter, undefined);
    assert.equal(status.isRefined, false);
    assert.equal(status.paramFor('all'), undefined);
    assert.equal(status.paramFor('open'), 'open');
  });

  it('lists the open positions by default while the portfolio hides the closed ones', () => {
    const status = positionStatusOf(undefined, true);

    assert.equal(status.choice, 'open');
    assert.equal(status.filter, 'open');
    assert.equal(status.isRefined, false);
    assert.equal(status.paramFor('open'), undefined);
    assert.equal(status.paramFor('all'), 'all');
  });

  it('follows an explicit choice over the portfolio default', () => {
    const all = positionStatusOf('all', true);

    assert.equal(all.filter, undefined);
    assert.equal(all.isRefined, true);

    const closed = positionStatusOf('closed', true);

    assert.equal(closed.filter, 'closed');
    assert.equal(closed.isRefined, true);

    assert.equal(positionStatusOf('open', true).isRefined, false);
    assert.equal(positionStatusOf('all', false).isRefined, false);
  });
});

describe('PositionsTable', () => {
  it('keeps every amount in the value column below sm, the quantity and share under the name', () => {
    const { rowHeader, valueCell } = narrowCellsOf(
      render(PORTFOLIO, '', { ...LISTING, status: 'open' }, PRICED)
    );

    assert.doesNotMatch(rowHeader, /R\$/);
    assert.ok(textOf(rowHeader).endsWith('10 em carteira\u00a0· 25%'));
    assert.match(
      valueCell,
      /R\$\s1\.000,00<\/span><span class="text-xs sm:hidden">.*\+R\$\s200,00.*\+25%.*<span class="[^"]*max-sm:hidden xl:hidden">10 em carteira<span class="md:hidden">\u00a0· 25%/
    );
  });

  it('asks for the open positions and says how many closed ones the settings hide', () => {
    const markup = render(
      PORTFOLIO,
      '',
      { ...LISTING, status: 'open' },
      pageOf(['AAAA3'], { open: 1, closed: 2 })
    );
    const text = textOf(markup);

    assert.ok(text.includes('AAAA3'));
    assert.ok(
      text.includes(
        '2 posições encerradas ocultas pelas configurações da carteira'
      )
    );
    assert.ok(text.includes('Mostrar encerradas'));
    assert.ok(!text.includes('Limpar'));
  });

  it('shows every position once the closed ones are asked for, without the note', () => {
    const text = textOf(
      render(
        PORTFOLIO,
        'status=all',
        LISTING,
        pageOf(['AAAA3', 'BBBB4', 'CCCC3'], { open: 1, closed: 2 })
      )
    );

    assert.ok(text.includes('BBBB4'));
    assert.ok(!text.includes('ocultas'));
    assert.ok(text.includes('Limpar'));
  });

  it('explains that every position is closed instead of calling the portfolio empty', () => {
    const text = textOf(
      render(
        PORTFOLIO,
        '',
        { ...LISTING, status: 'open' },
        pageOf([], { open: 0, closed: 3 })
      )
    );

    assert.ok(text.includes('Todas as posições estão encerradas'));
    assert.ok(!text.includes('Nenhum ativo nesta carteira'));
  });

  it('keeps listing everything for a portfolio that shows its closed positions', () => {
    const text = textOf(
      render(
        { ...PORTFOLIO, hideClosedPositions: false },
        '',
        LISTING,
        pageOf(['AAAA3', 'BBBB4'], { open: 1, closed: 1 })
      )
    );

    assert.ok(text.includes('BBBB4'));
    assert.ok(!text.includes('ocultas'));
  });
});
