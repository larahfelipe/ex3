import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { QuoteLookup } from './MarketDataProvider';
import type { PortfolioGoal } from './models';
import {
  evaluatePortfolioGoals,
  simulateGoalProjection
} from './PortfolioGoals';
import { ValuationDecimal } from './PositionValuation';

const NOW = new Date('2026-12-01T00:00:00.000Z');

const goalOf = (
  overrides: Partial<PortfolioGoal> & Pick<PortfolioGoal, 'id' | 'name'>
): PortfolioGoal => ({
  portfolioId: 'p1',
  kind: 'NET_VALUE',
  targetAmount: '100000',
  currency: 'BRL',
  targetDate: null,
  expectedAnnualReturn: null,
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides
});

describe('evaluatePortfolioGoals', () => {
  it('computes net value and monthly passive income progress with required monthly pace at 0% return', () => {
    const results = evaluatePortfolioGoals({
      baseCurrency: 'BRL',
      totalValue: '60000',
      incomeByCurrency: [
        {
          currency: 'BRL',
          total: '24000',
          trailingTotal: '12000',
          byType: []
        }
      ],
      today: NOW,
      goals: [
        goalOf({
          id: 'g1',
          name: 'Independência',
          kind: 'NET_VALUE',
          targetAmount: '100000',
          currency: 'BRL',
          targetDate: '2027-10-01',
          expectedAnnualReturn: null
        }),
        goalOf({
          id: 'g2',
          name: 'Renda mensal',
          kind: 'MONTHLY_INCOME',
          targetAmount: '2000',
          currency: 'BRL',
          targetDate: null,
          expectedAnnualReturn: '0'
        })
      ]
    });

    assert.equal(results[0].currentAmount, '60000');
    assert.equal(results[0].remainingAmount, '40000');
    assert.equal(results[0].progress, '0.6');
    assert.equal(results[0].isAchieved, false);
    assert.equal(results[0].monthsRemaining, 10);
    assert.equal(results[0].requiredMonthlyContribution, '4000');

    assert.equal(results[1].currentAmount, '1000');
    assert.equal(results[1].remainingAmount, '1000');
    assert.equal(results[1].progress, '0.5');
    assert.equal(results[1].isAchieved, false);
  });

  it('reduces required monthly contribution when expectedAnnualReturn compounds current capital', () => {
    const [linear, compounded, selfFunding] = evaluatePortfolioGoals({
      baseCurrency: 'BRL',
      totalValue: '60000',
      incomeByCurrency: [],
      today: NOW,
      goals: [
        goalOf({
          id: 'g-linear',
          name: 'Linear',
          targetAmount: '100000',
          targetDate: '2027-12-01',
          expectedAnnualReturn: '0'
        }),
        goalOf({
          id: 'g-compound',
          name: 'Compound',
          targetAmount: '100000',
          targetDate: '2027-12-01',
          expectedAnnualReturn: '0.12'
        }),
        goalOf({
          id: 'g-self',
          name: 'Self funding',
          targetAmount: '65000',
          targetDate: '2027-12-01',
          expectedAnnualReturn: '0.12'
        })
      ]
    });

    assert.equal(linear.monthsRemaining, 12);
    assert.equal(compounded.monthsRemaining, 12);
    assert.ok(linear.requiredMonthlyContribution !== undefined);
    assert.ok(compounded.requiredMonthlyContribution !== undefined);
    assert.ok(
      new ValuationDecimal(compounded.requiredMonthlyContribution).lt(
        linear.requiredMonthlyContribution
      )
    );
    assert.equal(
      new ValuationDecimal(compounded.requiredMonthlyContribution)
        .toDecimalPlaces(2)
        .toFixed(),
      '2593.6'
    );
    assert.equal(selfFunding.requiredMonthlyContribution, '0');
  });

  it('converts portfolio totalValue into the goal currency for multi-currency NET_VALUE goals', () => {
    const exchangeRates = new Map<string, QuoteLookup>([
      [
        'USD',
        {
          outcome: 'quoted',
          quote: {
            price: '5',
            currency: 'BRL',
            timestamp: NOW,
            source: 'test'
          }
        }
      ],
      ['EUR', { outcome: 'not-found' }]
    ]);

    const [usdGoal, eurGoal] = evaluatePortfolioGoals({
      baseCurrency: 'BRL',
      totalValue: '50000',
      incomeByCurrency: [],
      exchangeRates,
      today: NOW,
      goals: [
        goalOf({
          id: 'g-usd',
          name: 'Reserva em dólar',
          targetAmount: '20000',
          currency: 'USD',
          targetDate: '2027-10-01'
        }),
        goalOf({
          id: 'g-eur',
          name: 'Reserva em euro',
          targetAmount: '10000',
          currency: 'EUR',
          targetDate: '2027-10-01'
        })
      ]
    });

    assert.equal(usdGoal.currentAmount, '10000');
    assert.equal(usdGoal.remainingAmount, '10000');
    assert.equal(usdGoal.progress, '0.5');
    assert.equal(usdGoal.isAchieved, false);
    assert.equal(usdGoal.requiredMonthlyContribution, '1000');

    assert.equal(eurGoal.currentAmount, undefined);
    assert.equal(eurGoal.monthsRemaining, 10);
  });
});

describe('simulateGoalProjection', () => {
  it('reaches the target faster with compound return than at 0% return', () => {
    const linear = simulateGoalProjection({
      currentAmount: '60000',
      targetAmount: '100000',
      monthlyContribution: '4000',
      expectedAnnualReturn: '0'
    });
    const compounded = simulateGoalProjection({
      currentAmount: '60000',
      targetAmount: '100000',
      monthlyContribution: '4000',
      expectedAnnualReturn: '0.1'
    });

    assert.deepEqual(linear, {
      achievable: true,
      monthsToGoal: 10,
      projectedAmount: '100000',
      totalContributed: '40000',
      totalGrowth: '0',
      expectedAnnualReturn: '0'
    });
    assert.equal(compounded.achievable, true);
    assert.equal(compounded.monthsToGoal, 9);
    assert.equal(compounded.totalContributed, '36000');
    assert.equal(compounded.expectedAnnualReturn, '0.1');
    assert.ok(new ValuationDecimal(compounded.totalGrowth).gt(4000));
    assert.ok(new ValuationDecimal(compounded.projectedAmount).gte(100000));
  });

  it('returns zero months when the goal is already achieved', () => {
    assert.deepEqual(
      simulateGoalProjection({
        currentAmount: '120000',
        targetAmount: '100000',
        monthlyContribution: '2000',
        expectedAnnualReturn: '0.1'
      }),
      {
        achievable: true,
        monthsToGoal: 0,
        projectedAmount: '120000',
        totalContributed: '0',
        totalGrowth: '0',
        expectedAnnualReturn: '0.1'
      }
    );
  });

  it('supports zero contribution with positive return and flags unachievable goals at zero return', () => {
    const compoundingOnly = simulateGoalProjection({
      currentAmount: '50000',
      targetAmount: '100000',
      monthlyContribution: '0',
      expectedAnnualReturn: '0.1'
    });
    const stalled = simulateGoalProjection({
      currentAmount: '50000',
      targetAmount: '100000',
      monthlyContribution: '0',
      expectedAnnualReturn: '0'
    });
    const capped = simulateGoalProjection({
      currentAmount: '0',
      targetAmount: '1000000',
      monthlyContribution: '10',
      expectedAnnualReturn: '0',
      maxMonths: 120
    });

    assert.equal(compoundingOnly.achievable, true);
    assert.equal(compoundingOnly.monthsToGoal, 88);
    assert.equal(compoundingOnly.totalContributed, '0');
    assert.ok(new ValuationDecimal(compoundingOnly.totalGrowth).gt(50000));

    assert.deepEqual(stalled, {
      achievable: false,
      monthsToGoal: null,
      projectedAmount: '50000',
      totalContributed: '0',
      totalGrowth: '0',
      expectedAnnualReturn: '0'
    });

    assert.deepEqual(capped, {
      achievable: false,
      monthsToGoal: null,
      projectedAmount: '1200',
      totalContributed: '1200',
      totalGrowth: '0',
      expectedAnnualReturn: '0'
    });
  });
});
