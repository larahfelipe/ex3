import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseCalendarDay } from './CalendarDay';
import {
  incomeOutstandingOf,
  incomeStatusOf,
  projectCashFlow,
  settleIncomeReceipts,
  type CashFlowIncomeRow
} from './FinanceIncome';

const day = (value: string) => parseCalendarDay(value) as Date;

describe('FinanceIncome', () => {
  it('derives income status, outstanding amount, and receipt settlement', () => {
    const today = day('2026-12-02');

    assert.equal(incomeOutstandingOf('5000', '1500'), '3500');
    assert.equal(
      incomeStatusOf(
        {
          amount: '5000',
          receivedAmount: '5000',
          expectedDate: day('2026-12-05'),
          receivedOn: day('2026-12-02'),
          cancelledAt: null
        },
        today
      ),
      'RECEIVED'
    );
    assert.equal(
      incomeStatusOf(
        {
          amount: '5000',
          receivedAmount: '0',
          expectedDate: day('2026-12-01'),
          receivedOn: null,
          cancelledAt: null
        },
        today
      ),
      'OVERDUE'
    );
    assert.equal(
      incomeStatusOf(
        {
          amount: '5000',
          receivedAmount: '0',
          expectedDate: day('2026-12-05'),
          receivedOn: null,
          cancelledAt: null
        },
        today
      ),
      'EXPECTED'
    );

    const partial = settleIncomeReceipts('3200', [
      { amount: '1500', receivedOn: day('2026-11-20'), voidedAt: null },
      {
        amount: '1700',
        receivedOn: day('2026-12-05'),
        voidedAt: new Date('2026-12-06T00:00:00.000Z')
      }
    ]);

    assert.equal(partial.outcome, 'settled');
    assert.equal(partial.receivedAmount, '1500');
    assert.equal(partial.outstandingAmount, '1700');
    assert.equal(partial.receivedOn?.getTime(), day('2026-11-20').getTime());

    const empty = settleIncomeReceipts('3200', [
      {
        amount: '1500',
        receivedOn: day('2026-11-20'),
        voidedAt: new Date('2026-12-01T00:00:00.000Z')
      }
    ]);

    assert.equal(empty.outcome, 'settled');
    assert.equal(empty.receivedAmount, '0');
    assert.equal(empty.receivedOn, null);

    const over = settleIncomeReceipts('1000', [
      { amount: '600', receivedOn: day('2026-11-20'), voidedAt: null },
      { amount: '500', receivedOn: day('2026-12-01'), voidedAt: null }
    ]);

    assert.equal(over.outcome, 'over-received');
  });

  it('projects monthly net balance, savings rate, and cumulative cash flow', () => {
    const projection = projectCashFlow({
      currency: 'BRL',
      today: day('2026-12-02'),
      todayFormatted: '2026-12-02',
      monthCount: 2,
      incomes: [
        {
          amount: '10000',
          receivedAmount: '10000',
          expectedDate: day('2026-12-05'),
          receivedOn: day('2026-12-05'),
          cancelledAt: null,
          category: 'SALARY'
        },
        {
          amount: '10000',
          receivedAmount: '0',
          expectedDate: day('2027-01-05'),
          receivedOn: null,
          cancelledAt: null,
          category: 'SALARY'
        }
      ],
      receipts: [{ amount: '10000', receivedOn: day('2026-12-05') }],
      expenses: [
        {
          amount: '6000',
          settledAmount: '2000',
          dueDate: day('2026-12-10'),
          cancelledAt: null
        },
        {
          amount: '8000',
          settledAmount: '0',
          dueDate: day('2027-01-10'),
          cancelledAt: null
        }
      ],
      payments: [{ amount: '2000', fees: '0', paidOn: day('2026-12-02') }]
    });

    assert.equal(projection.startsFromZero, true);
    assert.deepEqual(projection.overdueCarryIn, {
      income: '0',
      expenses: '0',
      net: '0'
    });

    assert.equal(projection.months[0].month, '2026-12');
    assert.equal(projection.months[0].receivedIncome, '10000');
    assert.equal(projection.months[0].netPlanned, '4000');
    assert.equal(projection.months[0].savingsRate, '0.4');
    assert.equal(projection.months[0].cumulativeProjected, '4000');

    assert.equal(projection.months[1].month, '2027-01');
    assert.equal(projection.months[1].netPlanned, '2000');
    assert.equal(projection.months[1].savingsRate, '0.2');
    assert.equal(projection.months[1].cumulativeProjected, '6000');

    assert.equal(projection.totals.netPlanned, '6000');
    assert.equal(projection.totals.savingsRate, '0.3');
  });

  it('leaves investment withdrawals out of the savings rate and counts refunds against spending', () => {
    const incomeOf = (
      amount: string,
      category: CashFlowIncomeRow['category']
    ): CashFlowIncomeRow => ({
      amount,
      receivedAmount: '0',
      expectedDate: day('2026-12-05'),
      receivedOn: null,
      cancelledAt: null,
      category
    });
    const projection = projectCashFlow({
      currency: 'BRL',
      today: day('2026-12-02'),
      todayFormatted: '2026-12-02',
      monthCount: 2,
      incomes: [
        incomeOf('10000', 'SALARY'),
        incomeOf('5000', 'INVESTMENT_WITHDRAWAL'),
        incomeOf('500', 'REFUND')
      ],
      receipts: [],
      expenses: [
        {
          amount: '12000',
          settledAmount: '0',
          dueDate: day('2026-12-10'),
          cancelledAt: null
        }
      ],
      payments: []
    });

    assert.equal(projection.months[0].plannedIncome, '15500');
    assert.equal(projection.months[0].netPlanned, '3500');
    assert.equal(projection.months[0].savingsRate, '-0.15');
    assert.equal(projection.months[1].savingsRate, null);
    assert.equal(projection.totals.netPlanned, '3500');
    assert.equal(projection.totals.savingsRate, '-0.15');
  });

  it('has no savings rate when the only income is a withdrawal or a refund', () => {
    const projection = projectCashFlow({
      currency: 'BRL',
      today: day('2026-12-02'),
      todayFormatted: '2026-12-02',
      monthCount: 1,
      incomes: [
        {
          amount: '2000',
          receivedAmount: '0',
          expectedDate: day('2026-12-05'),
          receivedOn: null,
          cancelledAt: null,
          category: 'INVESTMENT_WITHDRAWAL'
        },
        {
          amount: '100',
          receivedAmount: '0',
          expectedDate: day('2026-12-06'),
          receivedOn: null,
          cancelledAt: null,
          category: 'REFUND'
        }
      ],
      receipts: [],
      expenses: [],
      payments: []
    });

    assert.equal(projection.months[0].plannedIncome, '2100');
    assert.equal(projection.months[0].savingsRate, null);
    assert.equal(projection.totals.savingsRate, null);
  });

  it('attributes partial income receipts to the calendar month each receipt was received', () => {
    const projection = projectCashFlow({
      currency: 'BRL',
      today: day('2026-11-10'),
      todayFormatted: '2026-11-10',
      monthCount: 2,
      incomes: [
        {
          amount: '3200',
          receivedAmount: '3200',
          expectedDate: day('2026-11-15'),
          receivedOn: day('2026-12-05'),
          cancelledAt: null,
          category: 'SALARY'
        }
      ],
      receipts: [
        { amount: '1500', receivedOn: day('2026-11-20') },
        { amount: '1700', receivedOn: day('2026-12-05') }
      ],
      expenses: [],
      payments: []
    });

    assert.equal(projection.months[0].month, '2026-11');
    assert.equal(projection.months[0].plannedIncome, '3200');
    assert.equal(projection.months[0].receivedIncome, '1500');
    assert.equal(projection.months[0].netRealized, '1500');

    assert.equal(projection.months[1].month, '2026-12');
    assert.equal(projection.months[1].plannedIncome, '0');
    assert.equal(projection.months[1].receivedIncome, '1700');
    assert.equal(projection.months[1].netRealized, '1700');

    assert.equal(projection.totals.receivedIncome, '3200');
  });

  it('carries prior-month open overdue balances into overdueCarryIn and cumulativeProjected while ignoring settled or cancelled items', () => {
    const projection = projectCashFlow({
      currency: 'BRL',
      today: day('2026-12-05'),
      todayFormatted: '2026-12-05',
      monthCount: 2,
      incomes: [
        {
          amount: '1000',
          receivedAmount: '300',
          expectedDate: day('2026-11-15'),
          receivedOn: day('2026-11-15'),
          cancelledAt: null,
          category: 'SALARY'
        },
        {
          amount: '500',
          receivedAmount: '500',
          expectedDate: day('2026-11-10'),
          receivedOn: day('2026-11-10'),
          cancelledAt: null,
          category: 'SALARY'
        },
        {
          amount: '800',
          receivedAmount: '0',
          expectedDate: day('2026-11-20'),
          receivedOn: null,
          cancelledAt: new Date('2026-11-21T00:00:00.000Z'),
          category: 'SALARY'
        },
        {
          amount: '5000',
          receivedAmount: '0',
          expectedDate: day('2026-12-10'),
          receivedOn: null,
          cancelledAt: null,
          category: 'SALARY'
        },
        {
          amount: '5000',
          receivedAmount: '0',
          expectedDate: day('2027-01-10'),
          receivedOn: null,
          cancelledAt: null,
          category: 'SALARY'
        }
      ],
      receipts: [],
      expenses: [
        {
          amount: '1500',
          settledAmount: '500',
          dueDate: day('2026-11-20'),
          cancelledAt: null
        },
        {
          amount: '600',
          settledAmount: '600',
          dueDate: day('2026-11-05'),
          cancelledAt: null
        },
        {
          amount: '900',
          settledAmount: '0',
          dueDate: day('2026-11-25'),
          cancelledAt: new Date('2026-11-26T00:00:00.000Z')
        },
        {
          amount: '3000',
          settledAmount: '0',
          dueDate: day('2026-12-15'),
          cancelledAt: null
        },
        {
          amount: '4000',
          settledAmount: '0',
          dueDate: day('2027-01-15'),
          cancelledAt: null
        }
      ],
      payments: []
    });

    assert.equal(projection.startsFromZero, true);
    assert.deepEqual(projection.overdueCarryIn, {
      income: '700',
      expenses: '1000',
      net: '-300'
    });

    assert.equal(projection.months[0].plannedIncome, '5000');
    assert.equal(projection.months[0].plannedExpenses, '3000');
    assert.equal(projection.months[0].netPlanned, '2000');
    assert.equal(projection.months[0].cumulativeProjected, '1700');

    assert.equal(projection.months[1].netPlanned, '1000');
    assert.equal(projection.months[1].cumulativeProjected, '2700');
  });
});
