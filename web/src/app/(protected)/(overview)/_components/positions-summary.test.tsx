import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { GetPortfolioPositionsResponseData } from '@/app/api/v1/portfolio';
import type { Portfolio } from '@/app/api/v1/portfolios';
import { FIRST_PAGE } from '@/lib/pagination';
import { queryKeys } from '@/lib/react-query';
import { DEFAULT_PORTFOLIO_SETTINGS } from '@/test/fixtures/portfolios';
import { renderWithIntl, textOf } from '@/test/intl';
import { withQueryData } from '@/test/queries';
import { withRouter } from '@/test/router';

import { PositionsSummary } from './positions-summary';

const PORTFOLIO: Portfolio = {
  id: 'portfolio-1',
  name: 'Principal',
  baseCurrency: 'BRL',
  ...DEFAULT_PORTFOLIO_SETTINGS,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

const HIDING: Portfolio = { ...PORTFOLIO, hideClosedPositions: true };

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
  status: 'open' | undefined,
  data: GetPortfolioPositionsResponseData
) =>
  renderWithIntl(
    withRouter(
      withQueryData(
        [
          [
            queryKeys.positions(portfolio.id, {
              page: FIRST_PAGE,
              pageSize: 10,
              status
            }),
            data
          ]
        ],
        <PositionsSummary portfolio={portfolio} onAddAsset={() => undefined} />
      )
    )
  );

describe('PositionsSummary', () => {
  it('keeps every amount in the value column below sm, the quantity and share under the name', () => {
    const { rowHeader, valueCell } = narrowCellsOf(
      render(PORTFOLIO, undefined, PRICED)
    );

    assert.doesNotMatch(rowHeader, /R\$/);
    assert.ok(textOf(rowHeader).endsWith('10 em carteira\u00a0· 25%'));
    assert.match(
      valueCell,
      /R\$\s1\.000,00<\/span><span class="text-xs sm:hidden">.*\+R\$\s200,00.*\+25%/
    );
  });

  it('lists every position, closed ones included, with the switch off, while the portfolio shows them', () => {
    const markup = render(
      PORTFOLIO,
      undefined,
      pageOf(['AAAA3', 'BBBB4'], { open: 1, closed: 1 })
    );
    const text = textOf(markup);

    assert.ok(text.includes('AAAA3'));
    assert.ok(text.includes('BBBB4'));
    assert.ok(!text.includes('ocultas.'));
    assert.match(
      markup,
      /<button type="button" role="switch" aria-checked="false"[^>]*id="([^"]+)"[^>]*>.*<label[^>]*for="\1"[^>]*>Ocultar posições encerradas<\/label>/
    );
  });

  it('asks for the open positions only and says how many closed ones it hides', () => {
    const markup = render(
      HIDING,
      'open',
      pageOf(['AAAA3'], { open: 1, closed: 2 })
    );
    const text = textOf(markup);

    assert.ok(text.includes('AAAA3'));
    assert.ok(
      text.includes(
        '2 posições encerradas ocultas. Elas continuam no histórico e nos cálculos.'
      )
    );
    assert.match(markup, /role="switch" aria-checked="true"/);
  });

  it('leaves the switch out and says nothing about hiding while no position is closed', () => {
    const markup = render(
      HIDING,
      'open',
      pageOf(['AAAA3'], { open: 1, closed: 0 })
    );

    assert.ok(!textOf(markup).includes('ocult'));
    assert.doesNotMatch(markup, /role="switch"/);
  });

  it('explains that every position is closed instead of calling the portfolio empty', () => {
    const markup = render(HIDING, 'open', pageOf([], { open: 0, closed: 3 }));
    const text = textOf(markup);

    assert.ok(
      text.includes(
        'As 3 posições encerradas estão ocultas. Elas continuam no histórico e nos cálculos.'
      )
    );
    assert.ok(!text.includes('Adicionar ativo'));
    assert.match(markup, /<button[^>]*>Mostrar posições encerradas<\/button>/);
    assert.doesNotMatch(markup, /status=all/);
  });

  it('still offers to add an asset to a portfolio with no position at all', () => {
    const text = textOf(
      render(HIDING, 'open', pageOf([], { open: 0, closed: 0 }))
    );

    assert.ok(!text.includes('encerradas'));
    assert.ok(text.includes('Adicionar ativo'));
  });
});
