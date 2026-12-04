import type { FC } from 'react';
import { FormProvider, useForm, type FieldErrors } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { EvaluatedBudget } from '@/app/api/v1/finances';
import { translatorOf } from '@/i18n/translator';
import { nbsp, renderWithIntl, textOf } from '@/test/intl';

import { BudgetCard } from './budget-card';
import {
  BudgetFormFields,
  budgetFormSchemaFor,
  type BudgetFormInput
} from './budget-form-dialog';

const tValidation = translatorOf('pt-BR', 'validation');

const makeBudget = (
  overrides: Partial<EvaluatedBudget> = {}
): EvaluatedBudget => ({
  id: 'bud-1',
  category: 'FOOD',
  currency: 'BRL',
  month: '2026-12',
  amount: '1000',
  rollover: false,
  rolloverNegative: true,
  rolloverAmount: '0',
  effectiveLimit: '1000',
  spent: '500',
  paid: '500',
  remaining: '500',
  usagePercent: '0.5',
  status: 'OK',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  ...overrides
});

const BudgetFormHarness: FC<{
  defaultValues: BudgetFormInput;
  errors?: FieldErrors<BudgetFormInput>;
}> = ({ defaultValues, errors }) => {
  const methods = useForm<BudgetFormInput>({ defaultValues, errors });

  return (
    <FormProvider {...methods}>
      <BudgetFormFields isEditing={false} />
    </FormProvider>
  );
};

describe('budget form', () => {
  it('sets aria-invalid="true" on amount when submitted with an invalid limit', async () => {
    const schema = budgetFormSchemaFor(tValidation);
    const invalidValues: BudgetFormInput = {
      category: 'FOOD',
      amount: '',
      currency: 'BRL',
      rollover: true,
      rolloverNegative: true
    };
    const { errors } = await zodResolver(schema)(invalidValues, undefined, {
      fields: {},
      shouldUseNativeValidation: false
    });

    assert.ok(errors.amount?.message);

    const markup = renderWithIntl(
      <BudgetFormHarness defaultValues={invalidValues} errors={errors} />
    );

    assert.match(markup, /<input[^>]*aria-invalid="true"[^>]*name="amount"/);
    assert.ok(textOf(markup).includes(errors.amount.message));
  });

  it('shows the negative rollover toggle only when rollover is enabled and reflects its checked state', () => {
    const withRollover = renderWithIntl(
      <BudgetFormHarness
        defaultValues={{
          category: 'FOOD',
          amount: '1200',
          currency: 'BRL',
          rollover: true,
          rolloverNegative: false
        }}
      />
    );

    assert.ok(
      textOf(withRollover).includes('Carregar saldo negativo (estouro)')
    );
    assert.match(withRollover, /role="switch" aria-checked="true"/);
    assert.match(withRollover, /role="switch" aria-checked="false"/);

    const withoutRollover = renderWithIntl(
      <BudgetFormHarness
        defaultValues={{
          category: 'FOOD',
          amount: '1200',
          currency: 'BRL',
          rollover: false,
          rolloverNegative: true
        }}
      />
    );

    assert.ok(
      !textOf(withoutRollover).includes('Carregar saldo negativo (estouro)')
    );
  });
});

describe('budget card', () => {
  it('renders the REACHED status distinctly at 100% utilization', () => {
    const markup = renderWithIntl(
      <BudgetCard
        budget={makeBudget({
          spent: '1000',
          remaining: '0',
          usagePercent: '1',
          status: 'REACHED'
        })}
        monthSpan={{ from: '2026-12-01', to: '2026-12-31' }}
        onEdit={() => undefined}
        onDelete={() => undefined}
      />
    );
    const plain = textOf(markup);

    assert.ok(plain.includes('Limite atingido (100%)'));
    assert.ok(plain.includes('Limite mensal atingido'));
  });

  it('distinguishes negative rollover reductions from positive rollover carry-in', () => {
    const negativeMarkup = renderWithIntl(
      <BudgetCard
        budget={makeBudget({
          rollover: true,
          rolloverNegative: true,
          rolloverAmount: '-120.5',
          effectiveLimit: '879.5'
        })}
        monthSpan={null}
        onEdit={() => undefined}
        onDelete={() => undefined}
      />
    );

    assert.ok(
      textOf(negativeMarkup).includes(
        `Reduzido em ${nbsp('R$ 120,50')} pelo estouro anterior`
      )
    );

    const positiveMarkup = renderWithIntl(
      <BudgetCard
        budget={makeBudget({
          rollover: true,
          rolloverAmount: '85',
          effectiveLimit: '1085'
        })}
        monthSpan={null}
        onEdit={() => undefined}
        onDelete={() => undefined}
      />
    );

    assert.ok(
      textOf(positiveMarkup).includes(
        `Inclui ${nbsp('R$ 85,00')} de saldo acumulado do mês anterior`
      )
    );
  });
});
