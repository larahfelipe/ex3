import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CreateAssetSchema } from './CreateAssetSchema';

const PORTFOLIO_ID = '11111111-1111-4111-8111-111111111111';

const validFixedIncome = {
  name: 'CDB Banco Exemplo 110% CDI',
  type: 'BOND' as const,
  indexer: 'CDI_PERCENT' as const,
  rate: '110',
  issueDate: '2026-01-05',
  applicationDate: '2026-02-01',
  maturityDate: '2028-01-05',
  liquidity: 'D+1',
  isTaxExempt: false
};

describe('CreateAssetSchema', () => {
  it('accepts up to 16-character alphanumeric symbols for fixed-income assets and defaults currency to BRL', () => {
    const parsed = CreateAssetSchema.safeParse({
      portfolioId: PORTFOLIO_ID,
      symbol: 'cdbitau110cdi28a',
      fixedIncome: validFixedIncome
    });

    assert.equal(parsed.success, true);

    if (parsed.success) {
      assert.equal(parsed.data.symbol, 'CDBITAU110CDI28A');
      assert.equal(parsed.data.fixedIncome?.currency, 'BRL');
      assert.equal(parsed.data.fixedIncome?.applicationDate, '2026-02-01');
    }
  });

  it('rejects a 7-character symbol when creating a non-fixed-income asset and rejects >16 characters for fixed income', () => {
    const nonFixed = CreateAssetSchema.safeParse({
      portfolioId: PORTFOLIO_ID,
      symbol: 'AAAAAAA'
    });

    assert.equal(nonFixed.success, false);

    const tooLongFixed = CreateAssetSchema.safeParse({
      portfolioId: PORTFOLIO_ID,
      symbol: 'A'.repeat(17),
      fixedIncome: validFixedIncome
    });

    assert.equal(tooLongFixed.success, false);
  });

  it('rejects rate equal to zero and non-BRL currency', () => {
    const zeroRate = CreateAssetSchema.safeParse({
      portfolioId: PORTFOLIO_ID,
      symbol: 'CDB110',
      fixedIncome: { ...validFixedIncome, rate: '0' }
    });

    assert.equal(zeroRate.success, false);

    const nonBrl = CreateAssetSchema.safeParse({
      portfolioId: PORTFOLIO_ID,
      symbol: 'CDB110',
      fixedIncome: { ...validFixedIncome, currency: 'USD' }
    });

    assert.equal(nonBrl.success, false);

    if (!nonBrl.success)
      assert.ok(
        nonBrl.error.issues.some(
          ({ message }) => message === 'Fixed-income currency must be BRL'
        )
      );
  });

  it('rejects maturityDate equal to or before issueDate, and applicationDate outside [issueDate, maturityDate)', () => {
    const equalMaturity = CreateAssetSchema.safeParse({
      portfolioId: PORTFOLIO_ID,
      symbol: 'CDB110',
      fixedIncome: {
        ...validFixedIncome,
        issueDate: '2026-01-05',
        applicationDate: null,
        maturityDate: '2026-01-05'
      }
    });

    assert.equal(equalMaturity.success, false);

    if (!equalMaturity.success)
      assert.ok(
        equalMaturity.error.issues.some(
          ({ message }) => message === 'Maturity date must be after issue date'
        )
      );

    const appBeforeIssue = CreateAssetSchema.safeParse({
      portfolioId: PORTFOLIO_ID,
      symbol: 'CDB110',
      fixedIncome: {
        ...validFixedIncome,
        issueDate: '2026-02-01',
        applicationDate: '2026-01-31'
      }
    });

    assert.equal(appBeforeIssue.success, false);

    if (!appBeforeIssue.success)
      assert.ok(
        appBeforeIssue.error.issues.some(
          ({ message }) =>
            message === 'Application date must not be before issue date'
        )
      );

    const appAtMaturity = CreateAssetSchema.safeParse({
      portfolioId: PORTFOLIO_ID,
      symbol: 'CDB110',
      fixedIncome: {
        ...validFixedIncome,
        applicationDate: '2028-01-05',
        maturityDate: '2028-01-05'
      }
    });

    assert.equal(appAtMaturity.success, false);

    if (!appAtMaturity.success)
      assert.ok(
        appAtMaturity.error.issues.some(
          ({ message }) =>
            message === 'Application date must be before maturity date'
        )
      );
  });

  it('uses custom validation messages for empty or overly long liquidity', () => {
    const emptyLiquidity = CreateAssetSchema.safeParse({
      portfolioId: PORTFOLIO_ID,
      symbol: 'CDB110',
      fixedIncome: { ...validFixedIncome, liquidity: '   ' }
    });

    assert.equal(emptyLiquidity.success, false);

    if (!emptyLiquidity.success)
      assert.ok(
        emptyLiquidity.error.issues.some(
          ({ message }) => message === 'Liquidity must not be empty'
        )
      );

    const longLiquidity = CreateAssetSchema.safeParse({
      portfolioId: PORTFOLIO_ID,
      symbol: 'CDB110',
      fixedIncome: { ...validFixedIncome, liquidity: 'x'.repeat(61) }
    });

    assert.equal(longLiquidity.success, false);

    if (!longLiquidity.success)
      assert.ok(
        longLiquidity.error.issues.some(
          ({ message }) =>
            message === 'Liquidity must have at most 60 characters'
        )
      );
  });
});
