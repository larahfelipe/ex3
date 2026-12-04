import { Prisma } from '@prisma/client';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseCalendarDay } from '@/domain/CalendarDay';

import {
  recordExpensePaymentInTx,
  type PayableExpense
} from './ExpensePaymentHelpers';

const day = (value: string) => parseCalendarDay(value) as Date;
const NOW = new Date('2026-12-03T12:00:00.000Z');

const makeExpense = (
  overrides: Partial<PayableExpense> = {}
): PayableExpense => ({
  id: 'exp-1',
  amount: new Prisma.Decimal('1000'),
  currency: 'BRL',
  cancelledAt: null,
  settledOn: null,
  payments: [],
  ...overrides
});

const makeTx = () => {
  const createdPayments: Array<Record<string, unknown>> = [];
  const updatedExpenses: Array<Record<string, unknown>> = [];
  const recordedEvents: Array<Record<string, unknown>> = [];

  const client = {
    expensePayment: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        createdPayments.push(data);

        return {
          id: 'pay-1',
          expenseId: data.expenseId as string,
          amount: new Prisma.Decimal(data.amount as string),
          discount: new Prisma.Decimal(data.discount as string),
          fees: new Prisma.Decimal(data.fees as string),
          paidOn: data.paidOn as Date,
          method: (data.method as string | null) ?? null,
          notes: (data.notes as string | null) ?? null,
          voidedAt: null,
          userId: data.userId as string,
          createdAt: NOW,
          updatedAt: NOW
        };
      }
    },
    expense: {
      update: async ({
        where,
        data
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        updatedExpenses.push({ where, data });

        return {};
      }
    },
    financeEvent: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        recordedEvents.push(data);

        return {};
      }
    }
  } as unknown as Prisma.TransactionClient;

  return { client, createdPayments, updatedExpenses, recordedEvents };
};

describe('recordExpensePaymentInTx', () => {
  it('records payment, updates settled fields, and appends PAYMENT_RECORDED event', async () => {
    const tx = makeTx();
    const outcome = await recordExpensePaymentInTx(tx.client, {
      expense: makeExpense(),
      userId: 'user-1',
      entry: {
        amount: '1000',
        discount: '0',
        fees: '0',
        paidOn: day('2026-12-03'),
        method: 'PIX',
        notes: 'Fatura dez'
      }
    });

    assert.equal(outcome.outcome, 'written');
    assert.equal(outcome.payment.id, 'pay-1');
    assert.equal(outcome.payment.amount, '1000');
    assert.equal(tx.createdPayments.length, 1);
    assert.equal(tx.updatedExpenses.length, 1);
    assert.deepEqual(tx.updatedExpenses[0].data, {
      settledAmount: '1000',
      settledOn: day('2026-12-03')
    });
    assert.equal(tx.recordedEvents.length, 1);
    assert.equal(tx.recordedEvents[0].type, 'PAYMENT_RECORDED');
    assert.equal(tx.recordedEvents[0].recordType, 'EXPENSE');
    assert.equal(tx.recordedEvents[0].recordId, 'exp-1');
  });

  it('refuses cancelled, already-settled, imprecise, and over-settling payments', async () => {
    const tx = makeTx();
    const entry = {
      amount: '500',
      discount: '0',
      fees: '0',
      paidOn: day('2026-12-03'),
      method: null,
      notes: null
    };

    assert.deepEqual(
      await recordExpensePaymentInTx(tx.client, {
        expense: makeExpense({ cancelledAt: NOW }),
        userId: 'user-1',
        entry
      }),
      { outcome: 'cancelled' }
    );
    assert.deepEqual(
      await recordExpensePaymentInTx(tx.client, {
        expense: makeExpense({ settledOn: day('2026-12-01') }),
        userId: 'user-1',
        entry
      }),
      { outcome: 'already-settled' }
    );
    assert.deepEqual(
      await recordExpensePaymentInTx(tx.client, {
        expense: makeExpense(),
        userId: 'user-1',
        entry: { ...entry, amount: '10.123' }
      }),
      { outcome: 'imprecise-amount', field: 'amount' }
    );
    assert.deepEqual(
      await recordExpensePaymentInTx(tx.client, {
        expense: makeExpense({
          payments: [
            {
              amount: new Prisma.Decimal('700'),
              discount: new Prisma.Decimal('0'),
              paidOn: day('2026-12-01'),
              voidedAt: null
            }
          ]
        }),
        userId: 'user-1',
        entry
      }),
      { outcome: 'exceeds-outstanding' }
    );
    assert.equal(tx.createdPayments.length, 0);
    assert.equal(tx.recordedEvents.length, 0);
  });
});
