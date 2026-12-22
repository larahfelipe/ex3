import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { GetPortfolioAllocationResponseData } from '@/app/api/v1/portfolio';
import { formatOf } from '@/i18n/format';

import { percentsOf, tolerancesOf } from './allocation-targets-dialog';

const ALLOCATION = {
  baseCurrency: 'BRL',
  totalValue: '1000',
  byAsset: [],
  byType: [],
  bySector: [],
  byCurrency: [],
  targets: [
    { type: 'STOCK', target: '0.3334', tolerance: '0.025', marketValue: '0' },
    { type: 'REIT', target: '0.6666', marketValue: '0' },
    { type: 'ETF', target: '0', marketValue: '0' }
  ]
} satisfies GetPortfolioAllocationResponseData;

describe('AllocationTargetsDialog prefill', () => {
  it("writes the saved targets in the locale's decimal format", () => {
    const pt = formatOf('pt-BR');
    const en = formatOf('en-US');

    assert.equal(percentsOf(ALLOCATION, pt).STOCK, '33,34');
    assert.equal(percentsOf(ALLOCATION, pt).REIT, '66,66');
    assert.equal(tolerancesOf(ALLOCATION, pt).STOCK, '2,5');
    assert.equal(percentsOf(ALLOCATION, en).STOCK, '33.34');
    assert.equal(tolerancesOf(ALLOCATION, en).STOCK, '2.5');
  });

  it('leaves a class without a target, or with a target of 0, empty', () => {
    const pt = formatOf('pt-BR');

    assert.equal(percentsOf(ALLOCATION, pt).ETF, '');
    assert.equal(percentsOf(ALLOCATION, pt).CRYPTO, '');
    assert.equal(tolerancesOf(ALLOCATION, pt).REIT, '');
  });
});
