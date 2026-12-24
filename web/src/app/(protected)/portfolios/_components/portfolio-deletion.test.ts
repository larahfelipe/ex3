import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { PORTFOLIO_DEFAULTS } from '@/test/fixtures/portfolios';

import { deletionConsequenceOf } from './portfolio-deletion';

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

const MAIN = portfolioNamed('portfolio-1', 'Principal', true);
const TRADING = portfolioNamed('portfolio-2', 'Trading');
const RETIREMENT = portfolioNamed('portfolio-3', 'Aposentadoria');
const LISTED = [MAIN, TRADING, RETIREMENT];

describe('deletionConsequenceOf', () => {
  it('names the next portfolio in the listed order as the new main one', () => {
    assert.deepEqual(deletionConsequenceOf(MAIN, LISTED, TRADING.id), {
      kind: 'mainSuccessor',
      name: 'Trading',
      isShownNext: false
    });
    assert.deepEqual(
      deletionConsequenceOf(MAIN, [MAIN, RETIREMENT, TRADING], TRADING.id),
      { kind: 'mainSuccessor', name: 'Aposentadoria', isShownNext: false }
    );
  });

  it('says the new main portfolio shows next when the main one is the active one', () => {
    assert.deepEqual(deletionConsequenceOf(MAIN, LISTED, MAIN.id), {
      kind: 'mainSuccessor',
      name: 'Trading',
      isShownNext: true
    });
  });

  it('names the main portfolio as the one the app falls back to after the active one goes', () => {
    assert.deepEqual(deletionConsequenceOf(TRADING, LISTED, TRADING.id), {
      kind: 'activeFallback',
      name: 'Principal'
    });
  });

  it('still announces the fallback, without a name, from a page that does not list the main portfolio', () => {
    assert.deepEqual(
      deletionConsequenceOf(RETIREMENT, [TRADING, RETIREMENT], RETIREMENT.id),
      { kind: 'activeFallback', name: null }
    );
  });

  it('adds nothing when the deleted portfolio is neither main nor active', () => {
    assert.equal(deletionConsequenceOf(RETIREMENT, LISTED, TRADING.id), null);
    assert.equal(deletionConsequenceOf(RETIREMENT, LISTED, null), null);
  });
});
