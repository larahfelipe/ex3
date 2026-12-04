import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { UpdateAssetSchema } from './UpdateAssetSchema';

const PORTFOLIO_ID = '11111111-1111-4111-8111-111111111111';

describe('UpdateAssetSchema', () => {
  it('accepts symbol rename and up to 16-char oldSymbol for fixed-income assets', () => {
    const rename = UpdateAssetSchema.safeParse({
      portfolioId: PORTFOLIO_ID,
      oldSymbol: 'PETR4',
      newSymbol: 'VALE3'
    });

    assert.equal(rename.success, true);

    const fixedUpdate = UpdateAssetSchema.safeParse({
      portfolioId: PORTFOLIO_ID,
      oldSymbol: 'cdbitau110cdi28a',
      fixedIncome: {
        indexer: 'IPCA_PLUS',
        rate: '6.5',
        issueDate: '2026-01-05',
        applicationDate: '2026-02-01',
        maturityDate: '2030-01-05',
        liquidity: 'No vencimento',
        isTaxExempt: true
      }
    });

    assert.equal(fixedUpdate.success, true);

    if (fixedUpdate.success) {
      assert.equal(fixedUpdate.data.oldSymbol, 'CDBITAU110CDI28A');
      assert.equal(fixedUpdate.data.fixedIncome?.rate, '6.5');
    }
  });

  it('rejects empty update, simultaneous newSymbol and fixedIncome, and empty fixedIncome object', () => {
    assert.equal(
      UpdateAssetSchema.safeParse({
        portfolioId: PORTFOLIO_ID,
        oldSymbol: 'CDB110'
      }).success,
      false
    );

    assert.equal(
      UpdateAssetSchema.safeParse({
        portfolioId: PORTFOLIO_ID,
        oldSymbol: 'CDB110',
        newSymbol: 'VALE3',
        fixedIncome: { rate: '12' }
      }).success,
      false
    );

    assert.equal(
      UpdateAssetSchema.safeParse({
        portfolioId: PORTFOLIO_ID,
        oldSymbol: 'CDB110',
        fixedIncome: {}
      }).success,
      false
    );
  });

  it('enforces the same rate, liquidity, and date ordering validations on fixed-income updates', () => {
    assert.equal(
      UpdateAssetSchema.safeParse({
        portfolioId: PORTFOLIO_ID,
        oldSymbol: 'CDB110',
        fixedIncome: { rate: '0' }
      }).success,
      false
    );

    const emptyLiquidity = UpdateAssetSchema.safeParse({
      portfolioId: PORTFOLIO_ID,
      oldSymbol: 'CDB110',
      fixedIncome: { liquidity: '' }
    });

    assert.equal(emptyLiquidity.success, false);

    if (!emptyLiquidity.success)
      assert.ok(
        emptyLiquidity.error.issues.some(
          ({ message }) => message === 'Liquidity must not be empty'
        )
      );

    assert.equal(
      UpdateAssetSchema.safeParse({
        portfolioId: PORTFOLIO_ID,
        oldSymbol: 'CDB110',
        fixedIncome: {
          issueDate: '2026-03-01',
          maturityDate: '2026-03-01'
        }
      }).success,
      false
    );

    assert.equal(
      UpdateAssetSchema.safeParse({
        portfolioId: PORTFOLIO_ID,
        oldSymbol: 'CDB110',
        fixedIncome: {
          issueDate: '2026-03-01',
          applicationDate: '2026-02-28'
        }
      }).success,
      false
    );

    assert.equal(
      UpdateAssetSchema.safeParse({
        portfolioId: PORTFOLIO_ID,
        oldSymbol: 'CDB110',
        fixedIncome: {
          applicationDate: '2027-01-01',
          maturityDate: '2027-01-01'
        }
      }).success,
      false
    );
  });
});
