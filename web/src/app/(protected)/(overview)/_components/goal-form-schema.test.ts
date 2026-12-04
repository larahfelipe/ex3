import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatOf } from '@/i18n/format';
import { translatorOf } from '@/i18n/translator';

import {
  annualFractionToPercent,
  annualPercentToFraction,
  goalFormSchemaFor,
  simulatorSchemaFor
} from './goal-form-schema';

const formatPt = formatOf('pt-BR');
const tForm = translatorOf('pt-BR', 'investments.goals.form');
const tSim = translatorOf('pt-BR', 'investments.goals.simulator');
const tValidation = translatorOf('pt-BR', 'validation');

describe('goal annual return conversions', () => {
  it('converts percentages to exact decimal fractions and back', () => {
    assert.equal(annualPercentToFraction('10'), '0.1');
    assert.equal(annualPercentToFraction('12.5'), '0.125');
    assert.equal(annualPercentToFraction('0'), '0');
    assert.equal(annualPercentToFraction('1000'), '10');

    assert.equal(annualFractionToPercent('0.1'), '10');
    assert.equal(annualFractionToPercent('0.125'), '12.5');
    assert.equal(annualFractionToPercent('0'), '0');
  });
});

describe('goal form schema', () => {
  const schema = goalFormSchemaFor(tForm, tValidation, formatPt);

  it('accepts multi-currency net value goals with optional expected annual return', () => {
    const parsed = schema.parse({
      name: 'Reserva em dólar',
      kind: 'NET_VALUE',
      currency: 'USD',
      targetAmount: '50.000,00',
      targetDate: '2030-12-31',
      expectedAnnualReturn: '8,5'
    });

    assert.deepEqual(parsed, {
      name: 'Reserva em dólar',
      kind: 'NET_VALUE',
      currency: 'USD',
      targetAmount: '50000.00',
      targetDate: '2030-12-31',
      expectedAnnualReturn: '0.085'
    });
  });

  it('defaults blank expected annual return to null and rejects out-of-range rates', () => {
    const parsed = schema.parse({
      name: 'Meta conservadora',
      kind: 'MONTHLY_INCOME',
      currency: 'BRL',
      targetAmount: '5000',
      targetDate: '',
      expectedAnnualReturn: ''
    });

    assert.equal(parsed.targetDate, null);
    assert.equal(parsed.expectedAnnualReturn, null);

    const invalid = schema.safeParse({
      name: 'Meta irreal',
      kind: 'NET_VALUE',
      currency: 'BRL',
      targetAmount: '10000',
      targetDate: '',
      expectedAnnualReturn: '1500'
    });

    assert.equal(invalid.success, false);
  });
});

describe('goal simulator schema', () => {
  const schema = simulatorSchemaFor(tSim, formatPt);

  it('defaults empty expected annual return to 0 and requires a positive contribution', () => {
    const parsed = schema.parse({
      monthlyContribution: '1.500,50',
      expectedAnnualReturn: ''
    });

    assert.deepEqual(parsed, {
      monthlyContribution: '1500.50',
      expectedAnnualReturn: '0'
    });

    const zeroContribution = schema.safeParse({
      monthlyContribution: '0',
      expectedAnnualReturn: '10'
    });

    assert.equal(zeroContribution.success, false);
  });
});
