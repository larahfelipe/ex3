import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { translatorOf } from '@/i18n/translator';
import { PORTFOLIO_DEFAULTS } from '@/test/fixtures/portfolios';
import { renderWithIntl, textOf } from '@/test/intl';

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

const noop = () => undefined;

const schema = portfolioFormSchemaFor(translatorOf('pt-BR', 'validation'));

const VALID_INPUT = portfolioFormDefaultsOf({ kind: 'create' }, null);

describe('portfolio settings form', () => {
  it('starts a new portfolio with the suggested colour, no default comparison, not main, the closed positions shown and inside the consolidation', () => {
    assert.deepEqual(portfolioFormDefaultsOf({ kind: 'create' }, 'teal'), {
      name: '',
      description: '',
      color: 'teal',
      baseCurrency: 'BRL',
      benchmark: 'none',
      isMain: false,
      hideClosedPositions: false,
      includeInConsolidated: true
    });

    assert.equal(
      portfolioFormDefaultsOf({ kind: 'create' }, null).color,
      'none'
    );
  });

  it('edits a portfolio from its saved settings, with an empty description, no colour and no comparison when none is saved', () => {
    assert.deepEqual(
      portfolioFormDefaultsOf({ kind: 'edit', portfolio: PORTFOLIO }, 'teal'),
      {
        name: 'Aposentadoria',
        description: '',
        color: 'none',
        baseCurrency: 'BRL',
        benchmark: 'none',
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
            benchmark: 'series:CDI',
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
        benchmark: 'series:CDI',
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
      benchmark: null,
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

  it('sends the default comparison in the API format, and none to clear it', () => {
    const benchmarkOf = (benchmark: string) =>
      schema.parse({ ...VALID_INPUT, name: 'Reserva', benchmark }).benchmark;

    assert.equal(benchmarkOf('series:cdi'), 'series:CDI');
    assert.equal(benchmarkOf('bova11'), 'BOVA11');
    assert.equal(benchmarkOf('none'), null);
    assert.equal(benchmarkOf(''), null);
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
