import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CreateTransactionSchema } from './CreateTransactionSchema';
import { UpdateTransactionSchema } from './UpdateTransactionSchema';

const BASE_CREATE = {
  portfolioId: 'c0ffee00-0000-4000-8000-000000000001',
  assetSymbol: 'PETR4',
  currency: 'BRL',
  executedAt: '2026-01-15T12:00:00.000Z'
};

const BASE_UPDATE = {
  id: 'c0ffee00-0000-4000-8000-000000000002',
  currency: 'BRL',
  executedAt: '2026-01-15T12:00:00.000Z'
};

describe('TransactionEntrySchema', () => {
  it('rejects TRANSFER_IN with zero unit price', () => {
    const createResult = CreateTransactionSchema.safeParse({
      ...BASE_CREATE,
      type: 'TRANSFER_IN',
      quantity: '10',
      unitPrice: '0'
    });
    const updateResult = UpdateTransactionSchema.safeParse({
      ...BASE_UPDATE,
      type: 'TRANSFER_IN',
      quantity: '10',
      unitPrice: '0'
    });

    assert.equal(createResult.success, false);
    assert.deepEqual(
      createResult.error.issues.map(({ path, message }) => ({ path, message })),
      [
        {
          path: ['unitPrice'],
          message: 'Transaction unit price must be greater than zero'
        }
      ]
    );
    assert.equal(updateResult.success, false);
  });

  it('accepts TRANSFER_IN with positive unit price and allows zero price on BONUS, SPLIT, and TRANSFER_OUT', () => {
    for (const entry of [
      { type: 'TRANSFER_IN', quantity: '10', unitPrice: '25.5' },
      { type: 'TRANSFER_OUT', quantity: '5', unitPrice: '0' },
      { type: 'BONUS', quantity: '2', unitPrice: '0' },
      { type: 'SPLIT', quantity: '2', unitPrice: '0' },
      { type: 'SPLIT', quantity: '0.1', unitPrice: '0' }
    ]) {
      const parsed = CreateTransactionSchema.safeParse({
        ...BASE_CREATE,
        ...entry
      });

      assert.equal(parsed.success, true, JSON.stringify(entry));
    }
  });

  it('normalizes fractionProceeds into unitPrice on reverse splits and strips the alias field', () => {
    const parsedFromAlias = CreateTransactionSchema.parse({
      ...BASE_CREATE,
      type: 'SPLIT',
      quantity: '0.1',
      fractionProceeds: '35.5'
    });
    const parsedWithZeroUnitPrice = UpdateTransactionSchema.parse({
      ...BASE_UPDATE,
      type: 'SPLIT',
      quantity: '0.25',
      unitPrice: '0',
      fractionProceeds: '40'
    });
    const parsedFromUnitPrice = CreateTransactionSchema.parse({
      ...BASE_CREATE,
      type: 'SPLIT',
      quantity: '0.25',
      unitPrice: '40'
    });

    assert.equal(parsedFromAlias.unitPrice, '35.5');
    assert.equal('fractionProceeds' in parsedFromAlias, false);
    assert.equal(parsedWithZeroUnitPrice.unitPrice, '40');
    assert.equal('fractionProceeds' in parsedWithZeroUnitPrice, false);
    assert.equal(parsedFromUnitPrice.unitPrice, '40');
  });

  it('rejects fractionProceeds on forward splits and non-split transactions', () => {
    const forwardSplit = CreateTransactionSchema.safeParse({
      ...BASE_CREATE,
      type: 'SPLIT',
      quantity: '2',
      fractionProceeds: '10'
    });
    const forwardSplitUnitPrice = CreateTransactionSchema.safeParse({
      ...BASE_CREATE,
      type: 'SPLIT',
      quantity: '2',
      unitPrice: '10'
    });
    const buyWithProceeds = CreateTransactionSchema.safeParse({
      ...BASE_CREATE,
      type: 'BUY',
      quantity: '10',
      unitPrice: '30',
      fractionProceeds: '5'
    });
    const conflictingProceeds = CreateTransactionSchema.safeParse({
      ...BASE_CREATE,
      type: 'SPLIT',
      quantity: '0.1',
      unitPrice: '20',
      fractionProceeds: '30'
    });

    assert.equal(forwardSplit.success, false);
    assert.equal(forwardSplitUnitPrice.success, false);
    assert.equal(buyWithProceeds.success, false);
    assert.equal(conflictingProceeds.success, false);
  });

  it('requires unitPrice on non-split transactions', () => {
    const missingUnitPrice = CreateTransactionSchema.safeParse({
      ...BASE_CREATE,
      type: 'BUY',
      quantity: '10'
    });

    assert.equal(missingUnitPrice.success, false);
    assert.equal(missingUnitPrice.error.issues[0]?.path.join('.'), 'unitPrice');
  });
});
