import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { GetPortfolioOverviewResponseData } from '@/app/api/v1/portfolio';
import type { Portfolio } from '@/app/api/v1/portfolios';
import { translatorOf } from '@/i18n/translator';
import { queryKeys } from '@/lib/react-query';
import { PORTFOLIO_DEFAULTS } from '@/test/fixtures/portfolios';
import { nbsp, renderWithIntl, textOf } from '@/test/intl';
import { withQueryData } from '@/test/queries';
import { withRouter } from '@/test/router';

import { PortfolioCard } from './portfolio-card';
import { PortfolioColorPicker } from './portfolio-color-picker';
import {
  portfolioFormDefaultsOf,
  portfolioFormSchemaFor,
  portfolioUpdateOf
} from './portfolio-form-dialog';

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

const schema = portfolioFormSchemaFor(translatorOf('pt-BR', 'validation'));

const VALID_INPUT = portfolioFormDefaultsOf({ kind: 'create' }, null);

describe('portfolio settings form', () => {
  it('starts a new portfolio with the suggested colour, not main, the closed positions shown and inside the consolidation', () => {
    assert.deepEqual(portfolioFormDefaultsOf({ kind: 'create' }, 'teal'), {
      name: '',
      description: '',
      color: 'teal',
      baseCurrency: 'BRL',
      isMain: false,
      hideClosedPositions: false,
      includeInConsolidated: true
    });

    assert.equal(
      portfolioFormDefaultsOf({ kind: 'create' }, null).color,
      'none'
    );
  });

  it('edits a portfolio from its saved settings, with an empty description and no colour when none is saved', () => {
    assert.deepEqual(
      portfolioFormDefaultsOf({ kind: 'edit', portfolio: PORTFOLIO }, 'teal'),
      {
        name: 'Aposentadoria',
        description: '',
        color: 'none',
        baseCurrency: 'BRL',
        isMain: false,
        hideClosedPositions: false,
        includeInConsolidated: true
      }
    );

    assert.deepEqual(
      portfolioFormDefaultsOf(
        {
          kind: 'edit',
          portfolio: {
            ...PORTFOLIO,
            description: 'Longo prazo',
            color: 'violet',
            isMain: true,
            hideClosedPositions: true,
            includeInConsolidated: false
          }
        },
        'teal'
      ),
      {
        name: 'Aposentadoria',
        description: 'Longo prazo',
        color: 'violet',
        baseCurrency: 'BRL',
        isMain: true,
        hideClosedPositions: true,
        includeInConsolidated: false
      }
    );
  });

  it('asks for the main role only when an edit gives it to a portfolio that lacks it', () => {
    const draft = schema.parse({ ...VALID_INPUT, name: 'Aposentadoria' });
    const MAIN = { ...PORTFOLIO, isMain: true };

    assert.equal('isMain' in portfolioUpdateOf(draft, PORTFOLIO), false);
    assert.equal(
      portfolioUpdateOf({ ...draft, isMain: true }, PORTFOLIO).isMain,
      true
    );
    assert.equal(
      'isMain' in portfolioUpdateOf({ ...draft, isMain: true }, MAIN),
      false
    );
    assert.deepEqual(portfolioUpdateOf(draft, PORTFOLIO), {
      portfolioId: 'portfolio-1',
      name: 'Aposentadoria',
      description: null,
      color: null,
      baseCurrency: 'BRL',
      hideClosedPositions: false,
      includeInConsolidated: true
    });
  });

  it('sends a trimmed description, and none for a blank one', () => {
    const parse = (description: string) =>
      schema.parse({ ...VALID_INPUT, name: 'Reserva', description })
        .description;

    assert.equal(parse('  Reserva de emergência  '), 'Reserva de emergência');
    assert.equal(parse('   '), null);
    assert.equal(parse(''), null);
  });

  it('rejects a description longer than 280 characters once trimmed', () => {
    const at = (length: number) =>
      schema.safeParse({
        ...VALID_INPUT,
        name: 'Reserva',
        description: ` ${'a'.repeat(length)} `
      });

    assert.equal(at(280).success, true);

    const tooLong = at(281);

    assert.equal(tooLong.success, false);
    assert.deepEqual(
      tooLong.error?.issues.map(({ path, message }) => ({ path, message })),
      [{ path: ['description'], message: 'Use no máximo 280 caracteres' }]
    );
  });

  it('sends a palette colour as is and no colour for anything else', () => {
    const colorOf = (color: string) =>
      schema.parse({ ...VALID_INPUT, name: 'Reserva', color }).color;

    assert.equal(colorOf('fuchsia'), 'fuchsia');
    assert.equal(colorOf('none'), null);
    assert.equal(colorOf('crimson'), null);
  });
});

describe('PortfolioColorPicker', () => {
  const render = (selected: string) =>
    renderWithIntl(
      <PortfolioColorPicker
        selected={selected}
        registration={{
          name: 'color',
          onChange: () => Promise.resolve(),
          onBlur: () => Promise.resolve(),
          ref: noop
        }}
      />
    );

  it('offers no colour and each of the ten palette colours as named radio options', () => {
    const markup = render('teal');
    const radios = [...markup.matchAll(/<input[^>]*type="radio"[^>]*>/g)];

    assert.equal(radios.length, 11);
    assert.deepEqual(
      radios.map(([radio]) => /value="([^"]+)"/.exec(radio)?.[1]),
      [
        'none',
        'orange',
        'sky',
        'emerald',
        'violet',
        'amber',
        'rose',
        'teal',
        'indigo',
        'lime',
        'fuchsia'
      ]
    );

    const text = textOf(markup);

    assert.ok(text.includes('Sem cor'));
    assert.ok(text.includes('Verde-azulado'));
    assert.ok(text.includes('Selecionada: Verde-azulado.'));
  });

  it('names the absence of a colour as the selection', () => {
    assert.ok(textOf(render('none')).includes('Selecionada: Sem cor.'));
  });
});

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
