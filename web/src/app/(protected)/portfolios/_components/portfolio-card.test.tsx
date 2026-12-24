import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { GetPortfolioOverviewResponseData } from '@/app/api/v1/portfolio';
import type { Portfolio } from '@/app/api/v1/portfolios';
import { queryKeys } from '@/lib/react-query';
import { PORTFOLIO_DEFAULTS } from '@/test/fixtures/portfolios';
import { nbsp, renderWithIntl, textOf } from '@/test/intl';
import { withQueryData } from '@/test/queries';
import { withRouter } from '@/test/router';

import { PortfolioCard } from './portfolio-card';

const PORTFOLIO: Portfolio = {
  id: 'portfolio-1',
  name: 'Aposentadoria',
  baseCurrency: 'BRL',
  ...PORTFOLIO_DEFAULTS,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

const OVERVIEW: GetPortfolioOverviewResponseData = {
  baseCurrency: 'BRL',
  heldPositionCount: 4,
  totalValue: '12500',
  investedValue: '10000',
  profitLoss: '2500',
  profitLossPercent: '0.25',
  dayChange: '125',
  dayChangePercent: '0.01',
  marketData: {
    valuedPositionCount: 4,
    missingQuotes: [],
    missingRates: [],
    isFallback: false,
    isStale: false
  }
};

const noop = () => undefined;

describe('PortfolioCard', () => {
  const render = (
    portfolio: Portfolio,
    {
      isActive = false,
      isSole = false,
      overview = OVERVIEW
    }: Partial<{
      isActive: boolean;
      isSole: boolean;
      overview: GetPortfolioOverviewResponseData;
    }> = {}
  ) =>
    renderWithIntl(
      withRouter(
        withQueryData(
          [[queryKeys.portfolioOverview(portfolio.id), overview]],
          <ul>
            <PortfolioCard
              portfolio={portfolio}
              isActive={isActive}
              isSole={isSole}
              soleNoteId="sole-note"
              onActivate={noop}
              onConfigure={noop}
              onMakeMain={noop}
              onDelete={noop}
            />
          </ul>
        )
      )
    );

  it('shows the value, the return, the day change and the open positions of the portfolio', () => {
    const text = textOf(render(PORTFOLIO));

    assert.ok(text.includes(nbsp('R$ 12.500,00')));
    assert.ok(text.includes('Resultado'));
    assert.ok(text.includes(nbsp('R$ 2.500,00')));
    assert.ok(text.includes('Hoje'));
    assert.ok(text.includes('Posições4'));
  });

  it('keeps only the total when the portfolio holds nothing', () => {
    const text = textOf(
      render(PORTFOLIO, {
        overview: {
          baseCurrency: 'BRL',
          heldPositionCount: 0,
          marketData: { ...OVERVIEW.marketData, valuedPositionCount: 0 }
        }
      })
    );

    assert.ok(text.includes('Sem posições'));
    assert.ok(!text.includes('Resultado'));
  });

  it('summarizes the settings that change how the portfolio shows', () => {
    const plain = textOf(render(PORTFOLIO));

    assert.ok(plain.includes('Moeda-base BRL'));
    assert.ok(!plain.includes('Encerradas ocultas'));
    assert.ok(!plain.includes('Fora da consolidação'));

    const markup = render({
      ...PORTFOLIO,
      description: 'Longo prazo, sem resgates',
      color: 'violet',
      hideClosedPositions: true,
      includeInConsolidated: false
    });
    const text = textOf(markup);

    assert.ok(text.includes('Longo prazo, sem resgates'));
    assert.ok(text.includes('Encerradas ocultas'));
    assert.ok(text.includes('Fora da consolidação'));
    assert.match(markup, /class="[^"]*bg-chart-4/);
  });

  it('offers to use an inactive portfolio and says where the active one is used', () => {
    assert.match(render(PORTFOLIO), /aria-label="Usar Aposentadoria"/);

    const active = render(PORTFOLIO, { isActive: true });

    assert.doesNotMatch(active, /aria-label="Usar Aposentadoria"/);
    assert.ok(textOf(active).includes('Ativa'));
    assert.ok(textOf(active).includes('Em uso na visão geral e nos ativos'));
  });

  it('marks the main portfolio with a starred badge and leaves the others unmarked', () => {
    const main = render({ ...PORTFOLIO, isMain: true });

    assert.match(
      main,
      /<span class="[^"]*text-primary"><svg[^>]*lucide-star[^>]*>.*?<\/svg>Principal<\/span>/
    );
    assert.ok(!textOf(render(PORTFOLIO)).includes('Principal'));
  });

  it("gathers the portfolio's actions in one menu named after it", () => {
    const markup = render(PORTFOLIO);

    assert.match(
      markup,
      /<button[^>]*aria-label="Ações de Aposentadoria"[^>]*aria-haspopup="menu"|<button[^>]*aria-haspopup="menu"[^>]*aria-label="Ações de Aposentadoria"/
    );
    assert.doesNotMatch(markup, /aria-label="Configurar Aposentadoria"/);
  });
});
