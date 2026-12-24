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

import { PositionsTable } from './positions-table';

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

  it('asks for the open positions with the switch on, and says how many closed ones it hides', () => {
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
        '2 posições encerradas ocultas. Elas continuam no histórico e nos cálculos.'
      )
    );
    assert.match(
      markup,
      /<button type="button" role="switch" aria-checked="true"[^>]*id="([^"]+)"[^>]*>.*<label[^>]*for="\1"[^>]*>Ocultar posições encerradas<\/label>/
    );
    assert.ok(!text.includes('Limpar'));
  });

  it('follows the saved switch over a status left in an old link', () => {
    for (const search of ['status=all', 'status=closed']) {
      const text = textOf(
        render(
          PORTFOLIO,
          search,
          { ...LISTING, status: 'open' },
          pageOf(['AAAA3'], { open: 1, closed: 2 })
        )
      );

      assert.ok(text.includes('AAAA3'), search);
      assert.ok(text.includes('2 posições encerradas ocultas'), search);
      assert.ok(!text.includes('Limpar'), search);
    }
  });

  it('explains that every position is closed and offers to show them, instead of calling the portfolio empty', () => {
    const markup = render(
      PORTFOLIO,
      '',
      { ...LISTING, status: 'open' },
      pageOf([], { open: 0, closed: 3 })
    );
    const text = textOf(markup);

    assert.ok(text.includes('Todas as posições estão encerradas'));
    assert.ok(!text.includes('Nenhum ativo nesta carteira'));
    assert.match(markup, /<button[^>]*>Mostrar posições encerradas<\/button>/);
  });

  it('keeps listing everything, with the switch off, for a portfolio that shows its closed positions', () => {
    const markup = render(
      { ...PORTFOLIO, hideClosedPositions: false },
      '',
      LISTING,
      pageOf(['AAAA3', 'BBBB4'], { open: 1, closed: 1 })
    );
    const text = textOf(markup);

    assert.ok(text.includes('BBBB4'));
    assert.ok(!text.includes('ocultas'));
    assert.match(markup, /role="switch" aria-checked="false"/);
  });
});
