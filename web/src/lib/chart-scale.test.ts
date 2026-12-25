import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { roundCeilingOf } from './chart-scale';

describe('the top of a chart’s axis', () => {
  it('rounds up to a figure that is easy to read', () => {
    assert.equal(roundCeilingOf(1234.5), 1500);
    assert.equal(roundCeilingOf(7536.04), 8000);
    assert.equal(roundCeilingOf(9100), 10_000);
    assert.equal(roundCeilingOf(0.27), 0.3);
  });

  it('keeps a figure that is already round', () => {
    for (const amount of [0.3, 1, 12, 500, 1000, 80_000_000])
      assert.equal(roundCeilingOf(amount), amount);
  });

  it('never cuts the tallest column and never leaves it under half the height', () => {
    for (let amount = 0.01; amount < 1e9; amount *= 1.037) {
      const ceiling = roundCeilingOf(amount);

      assert.ok(ceiling >= amount, `${ceiling} is under ${amount}`);
      assert.ok(amount / ceiling > 0.5, `${amount} is lost under ${ceiling}`);
    }
  });

  it('has no height without a positive amount', () => {
    assert.equal(roundCeilingOf(0), 0);
    assert.equal(roundCeilingOf(-5), 0);
    assert.equal(roundCeilingOf(Number.NaN), 0);
  });
});
