import type { FC } from 'react';
import { FormProvider, useForm, type FieldErrors } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { CreditCard, StatementSummary } from '@/app/api/v1/finances';
import { translatorOf } from '@/i18n/translator';
import { nbsp, renderWithIntl, textOf } from '@/test/intl';

import {
  CardLimitHeader,
  sortStatementsForDisplay,
  StatementDetails
} from './card-statements-panel';
import { NO_PAYMENT_METHOD } from './finance-form';
import {
  PayStatementFormFields,
  payStatementFormSchemaFor,
  PayStatementSummary,
  type PayStatementFormInput
} from './pay-statement-dialog';

const tValidation = translatorOf('pt-BR', 'validation');
const tPay = translatorOf('pt-BR', 'finances.statements.payDialog');

const TODAY = '2026-12-03';

const makeStatement = (
  overrides: Partial<StatementSummary> = {}
): StatementSummary => ({
  month: '2027-01',
  closingDate: '2026-12-25',
  dueDate: '2027-01-05',
  currency: 'BRL',
  status: 'OPEN',
  totalAmount: '1850',
  paidAmount: '350',
  outstandingAmount: '1500',
  itemCount: 4,
  openItemCount: 3,
  ...overrides
});

const makeCard = (overrides: Partial<CreditCard> = {}): CreditCard => ({
  id: 'card-1',
  name: 'Nubank',
  lastFourDigits: '1234',
  brand: 'MASTERCARD',
  closingDay: 25,
  dueDay: 5,
  creditLimit: '5000',
  currency: 'BRL',
  unpaidBillCount: 3,
  committedLimit: '1250',
  availableLimit: '3750',
  limitUsageRatio: '0.25',
  createdAt: '2026-10-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  ...overrides
});

const PayFormHarness: FC<{
  defaultValues: PayStatementFormInput;
  errors?: FieldErrors<PayStatementFormInput>;
}> = ({ defaultValues, errors }) => {
  const methods = useForm<PayStatementFormInput>({ defaultValues, errors });

  return (
    <FormProvider {...methods}>
      <PayStatementFormFields today={TODAY} />
    </FormProvider>
  );
};

describe('pay statement dialog', () => {
  it('renders the summary metric without dt/dd outside a dl', () => {
    const markup = renderWithIntl(
      <PayStatementSummary statement={makeStatement()} />
    );

    assert.doesNotMatch(markup, /<dt\b|<dd\b/);
    assert.ok(textOf(markup).includes('Total a quitar'));
    assert.ok(textOf(markup).includes(nbsp('R$ 1.500,00')));
  });

  it('validates payment date and sets aria-invalid="true" on future or missing dates', async () => {
    const schema = payStatementFormSchemaFor(TODAY, tValidation, tPay);
    const futureValues: PayStatementFormInput = {
      paidOn: '2026-12-10',
      method: NO_PAYMENT_METHOD,
      notes: ''
    };
    const { errors } = await zodResolver(schema)(futureValues, undefined, {
      fields: {},
      shouldUseNativeValidation: false
    });

    assert.equal(
      errors.paidOn?.message,
      'A data do pagamento não pode ser futura'
    );

    const markup = renderWithIntl(
      <PayFormHarness defaultValues={futureValues} errors={errors} />
    );

    assert.match(markup, /aria-invalid="true"/);
    assert.ok(
      textOf(markup).includes('A data do pagamento não pode ser futura')
    );
  });
});

describe('card statements display', () => {
  it('leads with the statements still owed, in month order, and trails the past paid ones newest first', () => {
    const statements = [
      makeStatement({ month: '2027-03' }),
      makeStatement({ month: '2026-09', status: 'PAID' }),
      makeStatement({ month: '2026-10', status: 'PAID' }),
      makeStatement({ month: '2027-01' }),
      makeStatement({ month: '2026-12', status: 'CLOSED' }),
      makeStatement({ month: '2026-11', status: 'OVERDUE' }),
      makeStatement({ month: '2027-02' })
    ];

    assert.deepEqual(
      sortStatementsForDisplay(statements, '2026-12').map(({ month }) => month),
      [
        '2026-11',
        '2026-12',
        '2027-01',
        '2027-02',
        '2027-03',
        '2026-10',
        '2026-09'
      ]
    );
  });

  it('keeps the current month first while no earlier statement is owed', () => {
    const statements = [
      makeStatement({ month: '2027-01' }),
      makeStatement({ month: '2026-11', status: 'PAID' }),
      makeStatement({ month: '2026-12', status: 'CLOSED' })
    ];

    assert.deepEqual(
      sortStatementsForDisplay(statements, '2026-12').map(({ month }) => month),
      ['2026-12', '2027-01', '2026-11']
    );
  });

  it('formats statement closing/due dates, sentence-cases months, and keeps limit usage on the card header', () => {
    const statementMarkup = renderWithIntl(
      <StatementDetails statement={makeStatement()} />
    );
    const statementText = textOf(statementMarkup);

    assert.ok(statementText.includes('Janeiro de 2027'));
    assert.doesNotMatch(statementMarkup, /class="[^"]*\bcapitalize\b/);
    assert.ok(
      statementText.includes(
        'Fechamento 25/12/2026\u00a0· Vencimento 05/01/2027'
      )
    );
    assert.ok(!statementText.includes('2026-12-25'));
    assert.ok(!statementText.includes('2027-01-05'));
    assert.ok(!statementText.includes('Uso do limite'));

    const headerMarkup = renderWithIntl(<CardLimitHeader card={makeCard()} />);
    const headerText = textOf(headerMarkup);

    assert.match(headerMarkup, /^<dl /);
    assert.ok(headerText.includes('Uso do limite'));
    assert.ok(headerText.includes('25%'));
    assert.ok(headerText.includes(nbsp('R$ 5.000,00')));
    assert.ok(headerText.includes(nbsp('R$ 1.250,00')));
    assert.ok(headerText.includes(nbsp('R$ 3.750,00')));
  });
});
