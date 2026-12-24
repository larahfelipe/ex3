import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { PORTFOLIO_DEFAULTS } from '@/test/fixtures/portfolios';

import { arrangedPortfolios, isSameOrder, movedOrder } from './portfolio-order';

const portfolioWith = (id: string): Portfolio => ({
  id,
  name: id,
  baseCurrency: 'BRL',
  ...PORTFOLIO_DEFAULTS,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
});

const idsOf = (portfolios: ReadonlyArray<Portfolio>) =>
  portfolios.map(({ id }) => id);

describe('movedOrder', () => {
  it('swaps a portfolio with its neighbour in the direction asked', () => {
    assert.deepEqual(movedOrder(['a', 'b', 'c'], 'b', 'up'), ['b', 'a', 'c']);
    assert.deepEqual(movedOrder(['a', 'b', 'c'], 'b', 'down'), ['a', 'c', 'b']);
  });

  it('keeps the order when the portfolio is already at that end or is not listed', () => {
    const order = ['a', 'b', 'c'];

    assert.equal(movedOrder(order, 'a', 'up'), order);
    assert.equal(movedOrder(order, 'c', 'down'), order);
    assert.equal(movedOrder(order, 'z', 'up'), order);
  });
});

describe('arrangedPortfolios', () => {
  const [a, b, c] = ['a', 'b', 'c'].map(portfolioWith);

  it('keeps the saved order until something moves', () => {
    assert.deepEqual(idsOf(arrangedPortfolios([a, b, c], null)), [
      'a',
      'b',
      'c'
    ]);
  });

  it('follows the moved order, leaves out a portfolio gone since and puts a new one last', () => {
    const d = portfolioWith('d');

    assert.deepEqual(idsOf(arrangedPortfolios([a, b, c], ['c', 'a', 'b'])), [
      'c',
      'a',
      'b'
    ]);
    assert.deepEqual(idsOf(arrangedPortfolios([a, c, d], ['c', 'b', 'a'])), [
      'c',
      'a',
      'd'
    ]);
  });
});

describe('isSameOrder', () => {
  it('compares the position of every portfolio', () => {
    assert.equal(isSameOrder(['a', 'b'], ['a', 'b']), true);
    assert.equal(isSameOrder(['a', 'b'], ['b', 'a']), false);
    assert.equal(isSameOrder(['a', 'b'], ['a', 'b', 'c']), false);
  });
});
