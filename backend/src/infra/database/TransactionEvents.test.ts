import { Prisma } from '@prisma/client';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { changesBetween, snapshotOf } from './TransactionEvents';

const ENTRY = {
  type: 'BUY',
  quantity: '10.50',
  unitPrice: new Prisma.Decimal('25.000'),
  fees: '0',
  taxes: new Prisma.Decimal(0),
  currency: 'BRL',
  executedAt: new Date('2026-01-05T10:00:00-03:00'),
  broker: null,
  notes: 'First purchase'
} as const;

const SNAPSHOT = {
  type: 'BUY',
  quantity: '10.5',
  unitPrice: '25',
  fees: '0',
  taxes: '0',
  currency: 'BRL',
  executedAt: '2026-01-05T13:00:00.000Z',
  broker: null,
  notes: 'First purchase'
} as const;

describe('snapshotOf', () => {
  it('writes amounts in their shortest form and the time in UTC, as a request or a stored row gives them', () => {
    assert.deepEqual(snapshotOf(ENTRY), SNAPSHOT);
  });
});

describe('changesBetween', () => {
  it('lists each changed field with its old and new value, and no other', () => {
    assert.deepEqual(
      changesBetween(SNAPSHOT, {
        ...SNAPSHOT,
        notes: null,
        type: 'SELL',
        broker: 'XP'
      }),
      {
        type: { from: 'BUY', to: 'SELL' },
        broker: { from: null, to: 'XP' },
        notes: { from: 'First purchase', to: null }
      }
    );
  });

  it('finds no change between two spellings of the same values', () => {
    const respelled = snapshotOf({
      ...ENTRY,
      quantity: new Prisma.Decimal('10.5'),
      unitPrice: '25',
      executedAt: new Date('2026-01-05T13:00:00Z')
    });

    assert.deepEqual(changesBetween(SNAPSHOT, respelled), {});
  });
});
