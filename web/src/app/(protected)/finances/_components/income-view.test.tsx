import type { FC } from 'react';
import { FormProvider, useForm, type FieldErrors } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type {
  GetCashFlowResponseData,
  IncomeEntry,
  IncomeReceipt
} from '@/app/api/v1/finances';
import { translatorOf } from '@/i18n/translator';
import { nbsp, renderWithIntl, textOf } from '@/test/intl';

import { CashFlowTable, CashFlowTotals } from './cash-flow-section';
import {
  ALL_STATUSES_VALUE,
  IncomeEntriesSection,
  incomeRowActionsOf
} from './income-entries-section';
import {
  IncomeFormFields,
  incomeFormSchemaFor,
  type IncomeFormInput
} from './income-form-dialog';
import {
  incomeReceiptFormSchemaFor,
  IncomeReceiptList
} from './income-receipt-dialog';
import { recurringIncomeFormSchemaFor } from './recurring-income-form-dialog';

const tValidation = translatorOf('pt-BR', 'validation');
const tRecurringForm = translatorOf('pt-BR', 'finances.income.recurringForm');
const tReceiveDialog = translatorOf('pt-BR', 'finances.income.receiveDialog');

const TODAY = '2026-12-03';

const makeIncome = (overrides: Partial<IncomeEntry> = {}): IncomeEntry => ({
  id: 'inc-1',
  description: 'Salário mensal',
  category: 'SALARY',
  subcategory: null,
  amount: '3200',
  currency: 'BRL',
  expectedDate: '2026-12-05',
  receivedAmount: '0',
  outstandingAmount: '3200',
  receivedOn: null,
  account: null,
  notes: null,
  cancelledAt: null,
  kind: 'ONE_TIME',
  status: 'EXPECTED',
  recurringIncomeId: null,
  occurrenceDate: null,
  isCustomized: false,
  receipts: [],
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  ...overrides
});

const IncomeFormHarness: FC<{
  defaultValues: IncomeFormInput;
  errors?: FieldErrors<IncomeFormInput>;
}> = ({ defaultValues, errors }) => {
  const methods = useForm<IncomeFormInput>({ defaultValues, errors });

  return (
    <FormProvider {...methods}>
      <IncomeFormFields isEditing={false} />
    </FormProvider>
  );
};

describe('income form validation', () => {
  it('sets aria-invalid="true" and links errors on required fields after invalid submit', async () => {
    const schema = incomeFormSchemaFor(tValidation);
    const invalidValues: IncomeFormInput = {
      description: '   ',
      category: 'SALARY',
      amount: '',
      currency: 'BRL',
      expectedDate: '',
      account: '',
      notes: ''
    };
    const { errors } = await zodResolver(schema)(invalidValues, undefined, {
      fields: {},
      shouldUseNativeValidation: false
    });

    assert.ok(errors.description?.message);
    assert.ok(errors.amount?.message);
    assert.ok(errors.expectedDate?.message);

    const markup = renderWithIntl(
      <IncomeFormHarness defaultValues={invalidValues} errors={errors} />
    );

    assert.match(
      markup,
      /<input[^>]*aria-invalid="true"[^>]*name="description"/
    );
    assert.match(markup, /<input[^>]*aria-invalid="true"[^>]*name="amount"/);
    assert.ok(textOf(markup).includes(errors.description.message));
    assert.ok(textOf(markup).includes(errors.amount.message));
  });

  it('rejects recurring income end dates earlier than the start date', () => {
    const schema = recurringIncomeFormSchemaFor(tValidation, tRecurringForm);
    const result = schema.safeParse({
      description: 'Aluguel',
      category: 'RENTAL',
      frequency: 'MONTHLY',
      amount: '1500',
      currency: 'BRL',
      startDate: '2026-12-10',
      endDate: '2026-12-01',
      isVariable: false,
      account: '',
      notes: ''
    });

    assert.equal(result.success, false);
    assert.deepEqual(
      result.error.issues.map(({ path, message }) => [path.join('.'), message]),
      [['endDate', 'A data final deve ser igual ou posterior à inicial']]
    );
  });

  it('validates receipt amounts against the remaining balance and rejects future dates', () => {
    const schema = incomeReceiptFormSchemaFor(
      { outstandingAmount: '1700', currency: 'BRL', today: TODAY },
      tValidation,
      tReceiveDialog
    );
    const overResult = schema.safeParse({
      amount: '1750',
      receivedOn: '2026-12-10',
      notes: ''
    });

    assert.equal(overResult.success, false);
    assert.deepEqual(
      overResult.error.issues.map(({ path }) => path.join('.')),
      ['amount', 'receivedOn']
    );
  });
});

describe('income entries section', () => {
  it('computes row actions so recurring or partially received incomes never allow Delete', () => {
    const recurringOpen = incomeRowActionsOf(
      makeIncome({ recurringIncomeId: 'rec-1', receivedAmount: '0' })
    );

    assert.equal(recurringOpen.canCancelOccurrence, true);
    assert.equal(recurringOpen.canDelete, false);
    assert.equal(recurringOpen.canViewReceipts, false);

    const partiallyReceived = incomeRowActionsOf(
      makeIncome({
        recurringIncomeId: null,
        receivedAmount: '1500',
        outstandingAmount: '1700'
      })
    );

    assert.equal(partiallyReceived.canDelete, false);
    assert.equal(partiallyReceived.canCancelOccurrence, false);
    assert.equal(partiallyReceived.canReceive, true);
    assert.equal(partiallyReceived.canViewReceipts, true);

    const standaloneOpen = incomeRowActionsOf(makeIncome());

    assert.equal(standaloneOpen.canDelete, true);
    assert.equal(standaloneOpen.canCancelOccurrence, false);
  });

  it('renders pagination when total exceeds pageSize, partial receipt progress, and Cancel instead of Delete for recurring entries', () => {
    const recurringItem = makeIncome({
      id: 'inc-rec',
      description: 'Salário recorrente',
      kind: 'RECURRING',
      recurringIncomeId: 'series-1',
      receivedAmount: '0'
    });
    const partialItem = makeIncome({
      id: 'inc-partial',
      description: 'Consultoria parcial',
      amount: '3200',
      receivedAmount: '1500',
      outstandingAmount: '1700'
    });
    const markup = renderWithIntl(
      <IncomeEntriesSection
        statusFilter={ALL_STATUSES_VALUE}
        onStatusFilterChange={() => undefined}
        period={{
          from: '',
          to: '',
          onFromChange: () => undefined,
          onToChange: () => undefined,
          onClear: () => undefined
        }}
        data={{
          items: [recurringItem, partialItem],
          page: 1,
          pageSize: 20,
          total: 45,
          totalPages: 3
        }}
        isPending={false}
        isError={false}
        isPlaceholderData={false}
        onRetry={() => undefined}
        onPageChange={() => undefined}
        onAddIncome={() => undefined}
        onAction={() => undefined}
      />
    );

    assert.match(markup, /aria-label="Páginas de receitas"/);
    assert.ok(textOf(markup).includes('Página 1 de 3\u00a0· 45 receitas'));
    assert.match(markup, /min-w-36/);
    assert.match(markup, /aria-label="Cancelar ocorrência"/);
    assert.match(markup, /aria-label="Recibos \/ Estornar"/);
    assert.doesNotMatch(markup, /aria-label="Excluir"/);
    assert.match(markup, /role="progressbar"/);
    assert.ok(
      textOf(markup).includes(
        `Recebido ${nbsp('R$ 1.500,00')} de ${nbsp('R$ 3.200,00')}\u00a0· Restam ${nbsp('R$ 1.700,00')}`
      )
    );
  });

  it('collapses secondary columns on mobile while keeping metadata, status, and actions inside the two visible columns', () => {
    const item = makeIncome({
      id: 'inc-mobile',
      description: 'Salário mensal',
      category: 'SALARY',
      expectedDate: '2026-12-05',
      amount: '3200',
      receivedAmount: '0',
      outstandingAmount: '3200',
      status: 'EXPECTED'
    });
    const markup = renderWithIntl(
      <IncomeEntriesSection
        statusFilter={ALL_STATUSES_VALUE}
        onStatusFilterChange={() => undefined}
        period={{
          from: '',
          to: '',
          onFromChange: () => undefined,
          onToChange: () => undefined,
          onClear: () => undefined
        }}
        data={{
          items: [item],
          page: 1,
          pageSize: 20,
          total: 1,
          totalPages: 1
        }}
        isPending={false}
        isError={false}
        isPlaceholderData={false}
        onRetry={() => undefined}
        onPageChange={() => undefined}
        onAddIncome={() => undefined}
        onAction={() => undefined}
      />
    );

    const headMatch = markup.match(/<thead[\s\S]*?<\/thead>/);
    const bodyMatch = markup.match(/<tbody[\s\S]*?<\/tbody>/);

    assert.ok(headMatch);
    assert.ok(bodyMatch);

    const headers = headMatch[0].match(/<th\b[\s\S]*?<\/th>/g) ?? [];

    assert.equal(headers.length, 6);
    assert.doesNotMatch(headers[0], /max-(?:sm|md|lg):hidden/);
    assert.match(headers[1], /max-lg:hidden/);
    assert.match(headers[2], /max-md:hidden/);
    assert.match(headers[3], /max-sm:hidden/);
    assert.doesNotMatch(headers[4], /max-(?:sm|md|lg):hidden/);
    assert.match(headers[5], /max-sm:hidden/);

    const rowHeaderMatch = bodyMatch[0].match(
      /<th\b[^>]*scope="row"[\s\S]*?<\/th>/
    );
    const cells = bodyMatch[0].match(/<td\b[\s\S]*?<\/td>/g) ?? [];

    assert.ok(rowHeaderMatch);
    assert.equal(cells.length, 5);

    const descriptionCell = rowHeaderMatch[0];

    assert.match(
      descriptionCell,
      /class="[^"]*font-medium wrap-anywhere sm:max-w-44 sm:truncate md:max-w-64[^"]*"/
    );
    assert.match(
      descriptionCell,
      /class="[^"]*\blg:hidden\b[^"]*"[^>]*>[\s\S]*Salário/
    );
    assert.match(
      descriptionCell,
      /class="[^"]*\bmd:hidden\b[^"]*"[^>]*><time dateTime="2026-12-05">05\/12\/2026<\/time>/
    );
    assert.match(
      descriptionCell,
      /class="[^"]*\bself-start\b[^"]*\bsm:hidden\b[^"]*"[^>]*>Prevista<\/span>/
    );

    const [
      categoryCell,
      expectedDateCell,
      statusCell,
      amountCell,
      actionsCell
    ] = cells;

    assert.match(categoryCell, /^<td[^>]*max-lg:hidden/);
    assert.match(expectedDateCell, /^<td[^>]*max-md:hidden/);
    assert.match(statusCell, /^<td[^>]*max-sm:hidden/);
    assert.doesNotMatch(amountCell, /^<td[^>]*max-(?:sm|md|lg):hidden/);
    assert.ok(textOf(amountCell).includes(nbsp('R$ 3.200,00')));
    assert.match(
      amountCell,
      /class="[^"]*\bmt-1\.5 flex items-center justify-end gap-0\.5 sm:hidden\b[^"]*"/
    );
    assert.match(amountCell, /aria-label="Registrar recebimento"/);
    assert.match(amountCell, /aria-haspopup="menu"/);
    assert.match(amountCell, /aria-label="Ações"/);

    assert.match(actionsCell, /^<td[^>]*max-sm:hidden/);
    assert.match(actionsCell, /aria-label="Registrar recebimento"/);
    assert.match(actionsCell, /aria-label="Editar"/);
    assert.match(actionsCell, /aria-label="Excluir"/);
  });

  it('renders active receipts with a Void action', () => {
    const receipts: Array<IncomeReceipt> = [
      {
        id: 'rcp-1',
        incomeEntryId: 'inc-1',
        amount: '1500',
        receivedOn: '2026-12-02',
        notes: 'Primeira parcela',
        voidedAt: null,
        createdAt: '2026-12-02T12:00:00.000Z',
        updatedAt: '2026-12-02T12:00:00.000Z'
      }
    ];
    const markup = renderWithIntl(
      <IncomeReceiptList
        currency="BRL"
        receipts={receipts}
        voidingId={null}
        onVoid={() => undefined}
      />
    );

    assert.ok(textOf(markup).includes(nbsp('R$ 1.500,00')));
    assert.ok(textOf(markup).includes('02/12/2026'));
    assert.ok(textOf(markup).includes('Primeira parcela'));
    assert.ok(textOf(markup).includes('Estornar'));
  });
});

describe('cash flow section', () => {
  it('renders overdue carry-in before the first month, realized figures, zero-baseline note, and sentence-cased months', () => {
    const cashFlow: GetCashFlowResponseData = {
      currency: 'BRL',
      currencies: ['BRL'],
      today: TODAY,
      startsFromZero: true,
      overdueCarryIn: { income: '500', expenses: '200', net: '300' },
      months: [
        {
          month: '2026-12',
          plannedIncome: '5000',
          receivedIncome: '2500',
          plannedExpenses: '3000',
          paidExpenses: '1200',
          netPlanned: '2000',
          netRealized: '1300',
          savingsRate: '0.4',
          cumulativeProjected: '2300'
        }
      ],
      totals: {
        plannedIncome: '5000',
        receivedIncome: '2500',
        plannedExpenses: '3000',
        paidExpenses: '1200',
        netPlanned: '2000',
        savingsRate: '0.4'
      }
    };
    const markup = renderWithIntl(
      <>
        <CashFlowTotals cashFlow={cashFlow} />

        <CashFlowTable cashFlow={cashFlow} />
      </>
    );
    const plain = textOf(markup);

    assert.ok(plain.includes('Acumulado a partir de zero'));
    assert.ok(plain.includes('Atrasados'));
    assert.ok(plain.includes('Dez. de 2026'));
    assert.ok(!plain.includes('Dez. De 2026'));
    assert.doesNotMatch(markup, /class="[^"]*\bcapitalize\b/);
    assert.ok(plain.indexOf('Atrasados') < plain.indexOf('Dez. de 2026'));
    assert.ok(plain.includes(nbsp('R$ 2.500,00')));
    assert.ok(plain.includes(nbsp('R$ 1.200,00')));
    assert.ok(plain.includes(nbsp('R$ 1.300,00')));
    assert.match(markup, /aria-label="Sobre: Taxa de poupança"/);
  });
});
