import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseCalendarDay } from './CalendarDay';
import {
  budgetAlertsOf,
  budgetAttributionDateOf,
  evaluateCategoryBudgets,
  type BudgetHistoryMonth
} from './FinanceBudgets';
import type { CategoryBudget } from './models';

const NOW = new Date('2026-12-01T00:00:00.000Z');
const day = (value: string) => parseCalendarDay(value) as Date;

const makeBudget = (overrides: Partial<CategoryBudget>): CategoryBudget => ({
  id: 'b1',
  category: 'FOOD',
  currency: 'BRL',
  month: '2026-12',
  amount: '500',
  rollover: false,
  rolloverNegative: true,
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides
});

describe('FinanceBudgets', () => {
  it('computes budget usage, rollover from previous month, and warning/reached/exceeded alerts', () => {
    const evaluated = evaluateCategoryBudgets({
      budgets: [
        makeBudget({
          id: 'b1',
          category: 'FOOD',
          month: '2026-12',
          amount: '1000',
          rollover: true
        }),
        makeBudget({
          id: 'b2',
          category: 'TRANSPORTATION',
          month: '2026-12',
          amount: '400',
          rollover: false
        }),
        makeBudget({
          id: 'b3',
          category: 'LEISURE',
          month: '2026-12',
          amount: '500',
          rollover: false
        })
      ],
      previousBudgets: [
        makeBudget({
          id: 'b0',
          category: 'FOOD',
          month: '2026-11',
          amount: '1000',
          rollover: true
        })
      ],
      previousExpenses: [
        {
          category: 'FOOD',
          currency: 'BRL',
          amount: '800',
          settledAmount: '800',
          cancelledAt: null
        }
      ],
      currentExpenses: [
        {
          category: 'FOOD',
          currency: 'BRL',
          amount: '1000',
          settledAmount: '500',
          cancelledAt: null
        },
        {
          category: 'TRANSPORTATION',
          currency: 'BRL',
          amount: '400',
          settledAmount: '400',
          cancelledAt: null
        },
        {
          category: 'LEISURE',
          currency: 'BRL',
          amount: '600',
          settledAmount: '600',
          cancelledAt: null
        }
      ]
    });

    assert.equal(evaluated[0].rolloverAmount, '200');
    assert.equal(evaluated[0].effectiveLimit, '1200');
    assert.equal(evaluated[0].remaining, '200');
    assert.equal(evaluated[0].status, 'WARNING');

    assert.equal(evaluated[1].remaining, '0');
    assert.equal(evaluated[1].usagePercent, '1');
    assert.equal(evaluated[1].status, 'REACHED');

    assert.equal(evaluated[2].remaining, '-100');
    assert.equal(evaluated[2].status, 'EXCEEDED');

    const alerts = budgetAlertsOf(evaluated);

    assert.equal(alerts.length, 3);
    assert.equal(alerts[0].kind, 'BUDGET_WARNING');
    assert.equal(alerts[0].key, 'budget-warning:FOOD:BRL:2026-12');
    assert.equal(alerts[1].kind, 'BUDGET_REACHED');
    assert.equal(alerts[1].key, 'budget-reached:TRANSPORTATION:BRL:2026-12');
    assert.equal(alerts[2].kind, 'BUDGET_EXCEEDED');
    assert.equal(alerts[2].key, 'budget-exceeded:LEISURE:BRL:2026-12');
  });

  it('chains multi-month rollover across three consecutive months', () => {
    const evaluated = evaluateCategoryBudgets({
      budgets: [
        makeBudget({
          id: 'b-dec',
          month: '2026-12',
          amount: '500',
          rollover: true
        })
      ],
      currentExpenses: [
        {
          category: 'FOOD',
          currency: 'BRL',
          amount: '200',
          settledAmount: '200',
          cancelledAt: null
        }
      ],
      history: [
        {
          month: '2026-10',
          budgets: [
            makeBudget({
              id: 'b-oct',
              month: '2026-10',
              amount: '500',
              rollover: false
            })
          ],
          expenses: [
            {
              category: 'FOOD',
              currency: 'BRL',
              amount: '400',
              settledAmount: '400',
              cancelledAt: null
            }
          ]
        },
        {
          month: '2026-11',
          budgets: [
            makeBudget({
              id: 'b-nov',
              month: '2026-11',
              amount: '500',
              rollover: true
            })
          ],
          expenses: [
            {
              category: 'FOOD',
              currency: 'BRL',
              amount: '550',
              settledAmount: '550',
              cancelledAt: null
            }
          ]
        }
      ]
    });

    assert.equal(evaluated[0].rolloverAmount, '50');
    assert.equal(evaluated[0].effectiveLimit, '550');
    assert.equal(evaluated[0].remaining, '350');
    assert.equal(evaluated[0].status, 'OK');
  });

  it('carries negative rollover when rolloverNegative is true and clamps to zero when false', () => {
    const history: Array<BudgetHistoryMonth> = [
      {
        month: '2026-11',
        budgets: [
          makeBudget({
            id: 'b-nov-food',
            category: 'FOOD',
            month: '2026-11',
            amount: '500',
            rollover: true,
            rolloverNegative: true
          }),
          makeBudget({
            id: 'b-nov-leisure',
            category: 'LEISURE',
            month: '2026-11',
            amount: '500',
            rollover: true,
            rolloverNegative: true
          }),
          makeBudget({
            id: 'b-nov-shopping',
            category: 'SHOPPING',
            month: '2026-11',
            amount: '300',
            rollover: true,
            rolloverNegative: true
          })
        ],
        expenses: [
          {
            category: 'FOOD',
            currency: 'BRL',
            amount: '650',
            settledAmount: '650',
            cancelledAt: null
          },
          {
            category: 'LEISURE',
            currency: 'BRL',
            amount: '650',
            settledAmount: '650',
            cancelledAt: null
          },
          {
            category: 'SHOPPING',
            currency: 'BRL',
            amount: '900',
            settledAmount: '900',
            cancelledAt: null
          }
        ]
      }
    ];

    const evaluated = evaluateCategoryBudgets({
      budgets: [
        makeBudget({
          id: 'b-dec-food',
          category: 'FOOD',
          month: '2026-12',
          amount: '500',
          rollover: true,
          rolloverNegative: true
        }),
        makeBudget({
          id: 'b-dec-leisure',
          category: 'LEISURE',
          month: '2026-12',
          amount: '500',
          rollover: true,
          rolloverNegative: false
        }),
        makeBudget({
          id: 'b-dec-shopping',
          category: 'SHOPPING',
          month: '2026-12',
          amount: '300',
          rollover: true,
          rolloverNegative: true
        })
      ],
      currentExpenses: [
        {
          category: 'FOOD',
          currency: 'BRL',
          amount: '350',
          settledAmount: '350',
          cancelledAt: null
        },
        {
          category: 'LEISURE',
          currency: 'BRL',
          amount: '200',
          settledAmount: '200',
          cancelledAt: null
        },
        {
          category: 'SHOPPING',
          currency: 'BRL',
          amount: '50',
          settledAmount: '50',
          cancelledAt: null
        }
      ],
      history
    });

    assert.equal(evaluated[0].rolloverAmount, '-150');
    assert.equal(evaluated[0].effectiveLimit, '350');
    assert.equal(evaluated[0].remaining, '0');
    assert.equal(evaluated[0].status, 'REACHED');

    assert.equal(evaluated[1].rolloverAmount, '0');
    assert.equal(evaluated[1].effectiveLimit, '500');
    assert.equal(evaluated[1].remaining, '300');
    assert.equal(evaluated[1].status, 'OK');

    assert.equal(evaluated[2].rolloverAmount, '-600');
    assert.equal(evaluated[2].effectiveLimit, '0');
    assert.equal(evaluated[2].remaining, '-50');
    assert.equal(evaluated[2].usagePercent, '1');
    assert.equal(evaluated[2].status, 'EXCEEDED');
  });

  it('breaks the rollover chain when a middle month has no budget', () => {
    const evaluated = evaluateCategoryBudgets({
      budgets: [
        makeBudget({
          id: 'b-dec',
          month: '2026-12',
          amount: '500',
          rollover: true
        })
      ],
      currentExpenses: [],
      history: [
        {
          month: '2026-10',
          budgets: [
            makeBudget({
              id: 'b-oct',
              month: '2026-10',
              amount: '500',
              rollover: true
            })
          ],
          expenses: [
            {
              category: 'FOOD',
              currency: 'BRL',
              amount: '200',
              settledAmount: '200',
              cancelledAt: null
            }
          ]
        }
      ]
    });

    assert.equal(evaluated[0].rolloverAmount, '0');
    assert.equal(evaluated[0].effectiveLimit, '500');
  });

  it('attributes single and recurring card expenses by entryDate, card installments by originalDueDate, and non-card expenses by dueDate', () => {
    assert.equal(
      budgetAttributionDateOf({
        creditCardId: 'card-1',
        installmentPlanId: null,
        entryDate: day('2026-11-28'),
        originalDueDate: day('2026-11-28'),
        dueDate: day('2027-01-05')
      }).getTime(),
      day('2026-11-28').getTime()
    );
    assert.equal(
      budgetAttributionDateOf({
        creditCardId: 'card-1',
        installmentPlanId: 'plan-1',
        entryDate: day('2026-11-28'),
        originalDueDate: day('2026-12-28'),
        dueDate: day('2027-02-05')
      }).getTime(),
      day('2026-12-28').getTime()
    );
    assert.equal(
      budgetAttributionDateOf({
        creditCardId: null,
        installmentPlanId: null,
        entryDate: day('2026-11-28'),
        originalDueDate: null,
        dueDate: day('2026-12-10')
      }).getTime(),
      day('2026-12-10').getTime()
    );
  });
});
