import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { InstrumentLimits } from '@/config/Constants';
import { PORTFOLIO_DESCRIPTION_MAX_LENGTH } from '@/domain/models';

import { CreatePortfolioSchema } from './CreatePortfolioSchema';
import { UpdatePortfolioSchema } from './UpdatePortfolioSchema';

const PORTFOLIO_ID = 'c0ffee00-0000-4000-8000-000000000001';
const VALID = { name: 'Retirement', baseCurrency: 'BRL' };

describe('portfolio settings schemas', () => {
  it('defaults a new portfolio to no description, colour or benchmark, listing closed positions, joining the consolidation and leaving the main one as it is', () => {
    assert.deepEqual(CreatePortfolioSchema.parse(VALID), {
      ...VALID,
      description: null,
      color: null,
      hideClosedPositions: false,
      includeInConsolidated: true,
      benchmark: null,
      isMain: false
    });
  });

  it('trims the description and accepts one of exactly the maximum length', () => {
    const atLimit = 'd'.repeat(PORTFOLIO_DESCRIPTION_MAX_LENGTH);

    assert.equal(
      CreatePortfolioSchema.parse({ ...VALID, description: '  Kids  ' })
        .description,
      'Kids'
    );
    assert.equal(
      CreatePortfolioSchema.parse({ ...VALID, description: ` ${atLimit} ` })
        .description,
      atLimit
    );
  });

  it('rejects a blank or too long description, an unknown colour and a non-boolean setting', () => {
    for (const attributes of [
      { description: '   ' },
      { description: 'd'.repeat(PORTFOLIO_DESCRIPTION_MAX_LENGTH + 1) },
      { color: 'red' },
      { color: 'Teal' },
      { hideClosedPositions: 'true' },
      { includeInConsolidated: 0 }
    ]) {
      assert.equal(
        CreatePortfolioSchema.safeParse({ ...VALID, ...attributes }).success,
        false,
        JSON.stringify(attributes)
      );
      assert.equal(
        UpdatePortfolioSchema.safeParse({
          portfolioId: PORTFOLIO_ID,
          ...attributes
        }).success,
        false,
        JSON.stringify(attributes)
      );
    }
  });

  it('changes only the settings sent, without filling in the creation defaults', () => {
    assert.deepEqual(
      UpdatePortfolioSchema.parse({
        portfolioId: PORTFOLIO_ID,
        hideClosedPositions: true
      }),
      { portfolioId: PORTFOLIO_ID, hideClosedPositions: true }
    );
    assert.deepEqual(
      UpdatePortfolioSchema.parse({
        portfolioId: PORTFOLIO_ID,
        description: null,
        color: null
      }),
      { portfolioId: PORTFOLIO_ID, description: null, color: null }
    );
  });

  it('takes the main role on creation or update, and never gives it up on an update', () => {
    assert.equal(
      CreatePortfolioSchema.parse({ ...VALID, isMain: true }).isMain,
      true
    );
    assert.deepEqual(
      UpdatePortfolioSchema.parse({ portfolioId: PORTFOLIO_ID, isMain: true }),
      { portfolioId: PORTFOLIO_ID, isMain: true }
    );

    for (const isMain of [false, 'true', null])
      assert.equal(
        UpdatePortfolioSchema.safeParse({ portfolioId: PORTFOLIO_ID, isMain })
          .success,
        false,
        String(isMain)
      );
  });

  it('stores the benchmark as the performance chart sends it, and clears it with null', () => {
    for (const [benchmark, expected] of [
      ['series:cdi', 'series:CDI'],
      [' ^bvsp ', '^BVSP'],
      [
        'B'.repeat(InstrumentLimits.FIXED_INCOME_SYMBOL_MAX_LENGTH),
        'B'.repeat(InstrumentLimits.FIXED_INCOME_SYMBOL_MAX_LENGTH)
      ]
    ])
      assert.equal(
        CreatePortfolioSchema.parse({ ...VALID, benchmark }).benchmark,
        expected
      );

    assert.deepEqual(
      UpdatePortfolioSchema.parse({
        portfolioId: PORTFOLIO_ID,
        benchmark: null
      }),
      { portfolioId: PORTFOLIO_ID, benchmark: null }
    );

    for (const benchmark of [
      'series:GOLD',
      'B'.repeat(InstrumentLimits.FIXED_INCOME_SYMBOL_MAX_LENGTH + 1),
      '',
      7
    ])
      assert.equal(
        UpdatePortfolioSchema.safeParse({
          portfolioId: PORTFOLIO_ID,
          benchmark
        }).success,
        false,
        JSON.stringify(benchmark)
      );
  });

  it('treats a false setting as a change and refuses an update without any attribute', () => {
    assert.equal(
      UpdatePortfolioSchema.safeParse({
        portfolioId: PORTFOLIO_ID,
        includeInConsolidated: false
      }).success,
      true
    );
    assert.equal(
      UpdatePortfolioSchema.safeParse({ portfolioId: PORTFOLIO_ID }).success,
      false
    );
  });
});
