import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { PortfolioGoal } from '@/app/api/v1/portfolio';
import { formatOf } from '@/i18n/format';
import { translatorOf } from '@/i18n/translator';

import { simulatorDefaultValuesOf } from './goal-simulator-dialog';

const GOAL: PortfolioGoal = {
  id: 'goal-1',
  portfolioId: 'portfolio-1',
  name: 'Independência financeira',
  kind: 'NET_VALUE',
  targetAmount: '1000000',
  currency: 'BRL',
  targetDate: '2035-12-31',
  expectedAnnualReturn: '0.1',
  requiredMonthlyContribution: '4410.804226713366939532',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

describe('GoalSimulatorDialog defaults and copy', () => {
  it('rounds requiredMonthlyContribution to currency fraction digits for pt-BR and en-US', () => {
    const ptDefaults = simulatorDefaultValuesOf(GOAL, formatOf('pt-BR'));
    const enDefaults = simulatorDefaultValuesOf(GOAL, formatOf('en-US'));

    assert.equal(ptDefaults.monthlyContribution, '4410,80');
    assert.equal(enDefaults.monthlyContribution, '4410.80');
    assert.equal(ptDefaults.expectedAnnualReturn, '10');

    const jpyDefaults = simulatorDefaultValuesOf(
      { ...GOAL, currency: 'JPY', requiredMonthlyContribution: '4410.804' },
      formatOf('en-US')
    );

    assert.equal(jpyDefaults.monthlyContribution, '4411');
  });

  it('uses user-facing copy without server implementation wording in pt-BR and en-US', () => {
    const ptDescription = translatorOf(
      'pt-BR',
      'investments.goals.simulator'
    )('description');
    const enDescription = translatorOf(
      'en-US',
      'investments.goals.simulator'
    )('description');

    assert.equal(
      ptDescription,
      'Simule em quanto tempo a carteira pode atingir a meta com aportes mensais constantes.'
    );
    assert.doesNotMatch(ptDescription, /servidor/i);

    assert.equal(
      enDescription,
      'Estimate how long it could take to reach this goal with steady monthly contributions.'
    );
    assert.doesNotMatch(enDescription, /server/i);
  });
});
