import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { LISTED_PORTFOLIOS_PAGE } from '@/hooks/use-portfolio';
import { queryKeys } from '@/lib/react-query';
import { PORTFOLIO_DEFAULTS } from '@/test/fixtures/portfolios';
import { renderWithIntl, textOf } from '@/test/intl';
import { withQueryData } from '@/test/queries';

import { PortfolioSwitcher } from './portfolio-switcher';

const portfolioNamed = (
  id: string,
  name: string,
  isMain = false
): Portfolio => ({
  id,
  name,
  baseCurrency: 'BRL',
  ...PORTFOLIO_DEFAULTS,
  isMain,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
});

const MAIN = portfolioNamed('portfolio-1', 'Ações BR', true);
const TRADING = portfolioNamed('portfolio-2', 'Trading');

const render = (
  portfolios: ReadonlyArray<Portfolio>,
  active: Portfolio,
  total = portfolios.length
) =>
  renderWithIntl(
    withQueryData(
      [
        [
          queryKeys.portfolioPage(LISTED_PORTFOLIOS_PAGE),
          {
            portfolios,
            pagination: { page: 1, limit: 100, total, totalPages: 1 }
          }
        ]
      ],
      <PortfolioSwitcher portfolio={active} />
    )
  );

describe('PortfolioSwitcher', () => {
  it('stays out of the way of an account with a single portfolio', () => {
    assert.equal(render([MAIN], MAIN), '');
  });

  it('shows the active portfolio in a field labelled as the portfolio', () => {
    const markup = render([MAIN, TRADING], TRADING);

    assert.match(markup, /<label[^>]*for="([^"]+)"[^>]*>Carteira<\/label>/);
    assert.match(markup, /role="combobox"/);
    assert.ok(textOf(markup).includes('Trading\u00a0· BRL'));
  });

  it('links to every portfolio when the account has more than it lists', () => {
    assert.ok(
      !textOf(render([MAIN, TRADING], MAIN)).includes('Todas as carteiras')
    );
    assert.match(
      render([MAIN, TRADING], MAIN, 101),
      /<a[^>]*href="\/portfolios"[^>]*>Todas as carteiras<\/a>/
    );
  });
});
