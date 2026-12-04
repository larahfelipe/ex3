import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CreatePortfolioGoalSchema,
  SimulatePortfolioGoalSchema,
  UpdatePortfolioGoalSchema
} from './PortfolioGoalSchemas';

const PORTFOLIO_ID = 'c0ffee00-0000-4000-8000-000000000001';
const GOAL_ID = 'c0ffee00-0000-4000-8000-000000000002';

describe('PortfolioGoalSchemas', () => {
  it('validates expectedAnnualReturn bounds [0, 10] and nullability on create and update', () => {
    const created = CreatePortfolioGoalSchema.parse({
      portfolioId: PORTFOLIO_ID,
      name: 'Independência',
      kind: 'NET_VALUE',
      targetAmount: '100000',
      currency: 'BRL',
      expectedAnnualReturn: '0.12'
    });
    const cleared = UpdatePortfolioGoalSchema.parse({
      expectedAnnualReturn: null
    });
    const maxAllowed = UpdatePortfolioGoalSchema.safeParse({
      expectedAnnualReturn: '10'
    });
    const aboveMax = CreatePortfolioGoalSchema.safeParse({
      portfolioId: PORTFOLIO_ID,
      name: 'Independência',
      kind: 'NET_VALUE',
      targetAmount: '100000',
      currency: 'BRL',
      expectedAnnualReturn: '10.01'
    });
    const negative = UpdatePortfolioGoalSchema.safeParse({
      expectedAnnualReturn: '-0.05'
    });

    assert.equal(created.expectedAnnualReturn, '0.12');
    assert.equal(cleared.expectedAnnualReturn, null);
    assert.equal(maxAllowed.success, true);
    assert.equal(aboveMax.success, false);
    assert.equal(negative.success, false);
  });

  it('validates goal simulation payloads for both goalId and ad-hoc inputs', () => {
    const byGoal = SimulatePortfolioGoalSchema.parse({
      goalId: GOAL_ID,
      monthlyContribution: '2000'
    });
    const adHoc = SimulatePortfolioGoalSchema.parse({
      monthlyContribution: '1500',
      currentAmount: '0',
      targetAmount: '50000',
      expectedAnnualReturn: '0.08'
    });
    const missingTarget = SimulatePortfolioGoalSchema.safeParse({
      monthlyContribution: '1500',
      currentAmount: '10000'
    });
    const zeroContribution = SimulatePortfolioGoalSchema.safeParse({
      goalId: GOAL_ID,
      monthlyContribution: '0'
    });
    const excessiveReturn = SimulatePortfolioGoalSchema.safeParse({
      goalId: GOAL_ID,
      monthlyContribution: '1000',
      expectedAnnualReturn: '11'
    });

    assert.equal(byGoal.goalId, GOAL_ID);
    assert.equal(byGoal.monthlyContribution, '2000');
    assert.equal(adHoc.expectedAnnualReturn, '0.08');
    assert.equal(missingTarget.success, false);
    assert.equal(zeroContribution.success, false);
    assert.equal(excessiveReturn.success, false);
  });
});
