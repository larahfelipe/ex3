import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { PORTFOLIO_DEFAULTS } from '@/test/fixtures/portfolios';
import { renderWithIntl } from '@/test/intl';
import { withQueryData } from '@/test/queries';

import { PortfolioSettingsButton } from './portfolio-settings-button';

const PORTFOLIO: Portfolio = {
  id: 'portfolio-1',
  name: 'Aposentadoria',
  baseCurrency: 'BRL',
  ...PORTFOLIO_DEFAULTS,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

describe('PortfolioSettingsButton', () => {
  it('names the button after the portfolio whose settings it opens, with the dialog closed', () => {
    const markup = renderWithIntl(
      withQueryData([], <PortfolioSettingsButton portfolio={PORTFOLIO} />)
    );

    assert.match(
      markup,
      /<button[^>]*aria-label="Abrir as configurações de Aposentadoria"/
    );
    assert.doesNotMatch(markup, /role="dialog"/);
  });
});
