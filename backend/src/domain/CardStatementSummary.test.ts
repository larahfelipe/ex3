import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseCalendarDay } from './CalendarDay';
import {
  cardLimitUsageOf,
  summarizeCardStatements,
  summarizeStatementPayments
} from './CardStatementSummary';
import type { Expense } from './models';

const day = (value: string) => parseCalendarDay(value) as Date;

const bill = (overrides: Partial<Expense>): Expense => ({
  id: '00000000-0000-4000-8000-000000000001',
  description: 'Compra',
  category: 'SHOPPING',
  subcategory: null,
  amount: '100',
  currency: 'BRL',
  entryDate: '2026-11-01',
  dueDate: '2026-12-10',
  paymentMethod: 'CREDIT_CARD',
  account: null,
  notes: null,
  settledAmount: '0',
  outstandingAmount: '100',
  settledOn: null,
  cancelledAt: null,
  kind: 'ONE_TIME',
  status: 'PENDING',
  installmentPlanId: null,
  installmentNumber: null,
  installmentCount: null,
  recurringExpenseId: null,
  occurrenceDate: null,
  isCustomized: false,
  originalDueDate: '2026-11-20',
  creditCardId: 'card-1',
  creditCard: null,
  createdAt: new Date('2026-11-20T00:00:00Z'),
  updatedAt: new Date('2026-11-20T00:00:00Z'),
  ...overrides
});

describe('CardStatementSummary', () => {
  it('groups card bills into statements with closed, open, overdue, and paid statuses', () => {
    const statements = summarizeCardStatements({
      cycle: { closingDay: 3, dueDay: 10 },
      today: day('2026-12-05'),
      expenses: [
        bill({
          id: '1',
          dueDate: '2026-11-10',
          amount: '200',
          settledAmount: '200',
          outstandingAmount: '0',
          status: 'PAID'
        }),
        bill({
          id: '2',
          dueDate: '2026-12-10',
          amount: '150',
          outstandingAmount: '150',
          status: 'PENDING'
        }),
        bill({
          id: '3',
          dueDate: '2026-12-10',
          amount: '50',
          outstandingAmount: '50',
          status: 'PENDING'
        }),
        bill({
          id: '4',
          dueDate: '2027-01-10',
          amount: '300',
          outstandingAmount: '300',
          status: 'PENDING'
        })
      ]
    });

    assert.equal(statements.length, 3);
    assert.equal(statements[0].month, '2027-01');
    assert.equal(statements[0].status, 'OPEN');
    assert.equal(statements[1].month, '2026-12');
    assert.equal(statements[1].status, 'CLOSED');
    assert.equal(statements[1].totalAmount, '200');
    assert.equal(statements[1].itemCount, 2);
    assert.equal(statements[2].month, '2026-11');
    assert.equal(statements[2].status, 'PAID');
  });

  it('computes committed, available, and usage ratio across normal, zero, over-limit, and null credit limits', () => {
    const normal = cardLimitUsageOf(
      '1000',
      [
        { outstandingAmount: '350', currency: 'BRL' },
        { outstandingAmount: '250', currency: 'BRL' },
        { outstandingAmount: '999', currency: 'USD' }
      ],
      'BRL'
    );

    assert.equal(normal.committedLimit, '600');
    assert.equal(normal.availableLimit, '400');
    assert.equal(normal.limitUsageRatio, '0.6');

    const zeroCommitted = cardLimitUsageOf('1000', [], 'BRL');

    assert.equal(zeroCommitted.committedLimit, '0');
    assert.equal(zeroCommitted.availableLimit, '1000');
    assert.equal(zeroCommitted.limitUsageRatio, '0');

    const overLimit = cardLimitUsageOf(
      '1000',
      [{ outstandingAmount: '1250', currency: 'BRL' }],
      'BRL'
    );

    assert.equal(overLimit.committedLimit, '1250');
    assert.equal(overLimit.availableLimit, '0');
    assert.equal(overLimit.limitUsageRatio, '1.25');

    const noLimit = cardLimitUsageOf(
      null,
      [{ outstandingAmount: '300', currency: 'BRL' }],
      'BRL'
    );

    assert.equal(noLimit.committedLimit, '300');
    assert.equal(noLimit.availableLimit, null);
    assert.equal(noLimit.limitUsageRatio, null);

    const zeroLimit = cardLimitUsageOf(
      '0',
      [{ outstandingAmount: '100', currency: 'BRL' }],
      'BRL'
    );

    assert.equal(zeroLimit.availableLimit, '0');
    assert.equal(zeroLimit.limitUsageRatio, '0');
  });

  it('summarizes statement payments per currency without adding across currencies', () => {
    const singleCurrency = summarizeStatementPayments([
      { currency: 'BRL', amount: '900' },
      { currency: 'BRL', amount: '300' }
    ]);

    assert.equal(singleCurrency.paidCount, 2);
    assert.equal(singleCurrency.currency, 'BRL');
    assert.equal(singleCurrency.totalPaid, '1200');
    assert.deepEqual(singleCurrency.totalsByCurrency, [
      { currency: 'BRL', totalPaid: '1200', paidCount: 2 }
    ]);

    const mixedCurrencies = summarizeStatementPayments([
      { currency: 'USD', amount: '100' },
      { currency: 'BRL', amount: '500' },
      { currency: 'BRL', amount: '250' }
    ]);

    assert.equal(mixedCurrencies.paidCount, 3);
    assert.equal(mixedCurrencies.currency, null);
    assert.equal(mixedCurrencies.totalPaid, null);
    assert.deepEqual(mixedCurrencies.totalsByCurrency, [
      { currency: 'BRL', totalPaid: '750', paidCount: 2 },
      { currency: 'USD', totalPaid: '100', paidCount: 1 }
    ]);
  });
});
