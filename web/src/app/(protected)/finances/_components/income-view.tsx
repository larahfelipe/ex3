'use client';

import { useState, type FC } from 'react';

import { useSearchParams } from 'next/navigation';

import { Plus, Repeat } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type {
  IncomeEntry,
  IncomeStatusFilter,
  RecurringIncome
} from '@/app/api/v1/finances';
import { DEFAULT_CURRENCY, OFFERED_CURRENCIES } from '@/common/constants';
import { updateUrlQuery } from '@/common/utils';
import { ConfirmDeletionDialog } from '@/components/confirm-deletion-dialog';
import { StaleState } from '@/components/data-state';
import { PageHeader } from '@/components/page-header';
import {
  Button,
  DialogPresence,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui';
import {
  useCancelRecurringIncome,
  useCashFlow,
  useCreateIncome,
  useCreateRecurringIncome,
  useDeleteIncome,
  useDeleteRecurringIncome,
  useIncomes,
  useReceiveIncome,
  useRecurringIncomes,
  useUpdateIncome,
  useUpdateRecurringIncome,
  useVoidIncomeReceipt
} from '@/hooks/use-finances';
import { FIRST_PAGE } from '@/lib/pagination';
import type { Maybe } from '@/types';

import { CashFlowSection } from './cash-flow-section';
import {
  ALL_STATUSES_VALUE,
  IncomeEntriesSection
} from './income-entries-section';
import { IncomeFormDialog } from './income-form-dialog';
import { IncomeReceiptDialog } from './income-receipt-dialog';
import { RecurringIncomeFormDialog } from './recurring-income-form-dialog';
import { RecurringIncomesSection } from './recurring-incomes-section';

type IncomeDialog =
  | { kind: 'add-income' }
  | { kind: 'edit-income'; income: IncomeEntry }
  | { kind: 'receive-income'; income: IncomeEntry }
  | { kind: 'cancel-income'; income: IncomeEntry }
  | { kind: 'delete-income'; income: IncomeEntry }
  | { kind: 'add-recurring' }
  | { kind: 'edit-recurring'; series: RecurringIncome }
  | { kind: 'stop-recurring'; series: RecurringIncome }
  | { kind: 'delete-recurring'; series: RecurringIncome };

const PAGE_SIZE = 20;

export const IncomeView: FC = () => {
  const searchParams = useSearchParams();
  const t = useTranslations('finances.income');
  const tActions = useTranslations('common.actions');

  const requestedCurrency = searchParams?.get('currency')?.toUpperCase();
  const currency =
    OFFERED_CURRENCIES.find((code) => code === requestedCurrency) ??
    DEFAULT_CURRENCY;

  const [months, setMonths] = useState<number>(6);
  const [statusFilter, setStatusFilter] = useState<string>(ALL_STATUSES_VALUE);
  const [expectedFrom, setExpectedFrom] = useState<string>('');
  const [expectedTo, setExpectedTo] = useState<string>('');
  const [incomesPage, setIncomesPage] = useState<number>(FIRST_PAGE);
  const [recurringPage, setRecurringPage] = useState<number>(FIRST_PAGE);
  const [dialog, setDialog] = useState<Maybe<IncomeDialog>>(null);

  const changeCurrency = (next: string) => {
    const params = new URLSearchParams(searchParams ?? undefined);

    if (next === DEFAULT_CURRENCY) params.delete('currency');
    else params.set('currency', next);

    updateUrlQuery(params);
    setIncomesPage(FIRST_PAGE);
    setRecurringPage(FIRST_PAGE);
  };

  const cashFlowQuery = useCashFlow({ currency, months });
  const incomesQuery = useIncomes({
    page: incomesPage,
    pageSize: PAGE_SIZE,
    currency,
    status:
      statusFilter === ALL_STATUSES_VALUE
        ? undefined
        : (statusFilter as IncomeStatusFilter),
    expectedFrom: expectedFrom || undefined,
    expectedTo: expectedTo || undefined
  });
  const recurringQuery = useRecurringIncomes({
    page: recurringPage,
    pageSize: PAGE_SIZE,
    currency
  });

  const { mutateAsync: createIncome } = useCreateIncome();
  const { mutateAsync: updateIncome } = useUpdateIncome();
  const { mutateAsync: receiveIncome } = useReceiveIncome();
  const { mutateAsync: voidReceipt } = useVoidIncomeReceipt();
  const { mutateAsync: deleteIncome } = useDeleteIncome();
  const { mutateAsync: createRecurring } = useCreateRecurringIncome();
  const { mutateAsync: updateRecurring } = useUpdateRecurringIncome();
  const { mutateAsync: cancelRecurring } = useCancelRecurringIncome();
  const { mutateAsync: deleteRecurring } = useDeleteRecurringIncome();

  const liveReceiptIncome =
    dialog?.kind === 'receive-income'
      ? (incomesQuery.data?.items.find(
          (item) => item.id === dialog.income.id
        ) ?? dialog.income)
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t('description')}
        action={
          <div className="grid w-full grid-cols-[auto_minmax(0,1fr)] gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <Select value={currency} onValueChange={changeCurrency}>
              <SelectTrigger
                aria-label={t('currencyLabel')}
                className="h-(--control-height) w-24"
              >
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                {OFFERED_CURRENCIES.map((code) => (
                  <SelectItem key={code} value={code}>
                    {code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => setDialog({ kind: 'add-recurring' })}
            >
              <Repeat size={15} aria-hidden="true" />

              {t('addRecurring')}
            </Button>

            <Button
              size="sm"
              className="gap-1.5 max-sm:col-span-2"
              onClick={() => setDialog({ kind: 'add-income' })}
            >
              <Plus size={16} aria-hidden="true" />

              {t('addIncome')}
            </Button>
          </div>
        }
      />

      {(cashFlowQuery.isRefetchError ||
        incomesQuery.isRefetchError ||
        recurringQuery.isRefetchError) && (
        <StaleState
          isRetrying={
            cashFlowQuery.isFetching ||
            incomesQuery.isFetching ||
            recurringQuery.isFetching
          }
          onRetry={() => {
            if (cashFlowQuery.isRefetchError) void cashFlowQuery.refetch();
            if (incomesQuery.isRefetchError) void incomesQuery.refetch();
            if (recurringQuery.isRefetchError) void recurringQuery.refetch();
          }}
        />
      )}

      <CashFlowSection
        months={months}
        onMonthsChange={setMonths}
        cashFlow={cashFlowQuery.data}
        isPending={cashFlowQuery.isPending}
        isError={cashFlowQuery.isError}
        onRetry={() => void cashFlowQuery.refetch()}
      />

      <IncomeEntriesSection
        statusFilter={statusFilter}
        onStatusFilterChange={(next) => {
          setStatusFilter(next);
          setIncomesPage(FIRST_PAGE);
        }}
        period={{
          from: expectedFrom,
          to: expectedTo,
          onFromChange: (value) => {
            setExpectedFrom(value);
            setIncomesPage(FIRST_PAGE);
          },
          onToChange: (value) => {
            setExpectedTo(value);
            setIncomesPage(FIRST_PAGE);
          },
          onClear: () => {
            setExpectedFrom('');
            setExpectedTo('');
            setIncomesPage(FIRST_PAGE);
          }
        }}
        data={incomesQuery.data}
        isPending={incomesQuery.isPending}
        isError={incomesQuery.isError}
        isPlaceholderData={incomesQuery.isPlaceholderData}
        onRetry={() => void incomesQuery.refetch()}
        onPageChange={setIncomesPage}
        onAddIncome={() => setDialog({ kind: 'add-income' })}
        onAction={(kind, income) => setDialog({ kind, income })}
      />

      <RecurringIncomesSection
        data={recurringQuery.data}
        isPending={recurringQuery.isPending}
        isError={recurringQuery.isError}
        isPlaceholderData={recurringQuery.isPlaceholderData}
        onRetry={() => void recurringQuery.refetch()}
        onPageChange={setRecurringPage}
        onAdd={() => setDialog({ kind: 'add-recurring' })}
        onEdit={(series) => setDialog({ kind: 'edit-recurring', series })}
        onStop={(series) => setDialog({ kind: 'stop-recurring', series })}
        onDelete={(series) => setDialog({ kind: 'delete-recurring', series })}
      />

      <DialogPresence>
        {dialog?.kind === 'add-income' && (
          <IncomeFormDialog
            key="add-income"
            defaultCurrency={currency}
            onCancel={() => setDialog(null)}
            onSubmit={async (payload) => {
              await createIncome({ ...payload, subcategory: null });
              setDialog(null);
            }}
          />
        )}

        {dialog?.kind === 'edit-income' && (
          <IncomeFormDialog
            key={`edit-income-${dialog.income.id}`}
            defaultCurrency={currency}
            income={dialog.income}
            onCancel={() => setDialog(null)}
            onSubmit={async (payload) => {
              await updateIncome({
                id: dialog.income.id,
                description: payload.description,
                category: payload.category,
                amount: payload.amount,
                expectedDate: payload.expectedDate,
                account: payload.account,
                notes: payload.notes
              });
              setDialog(null);
            }}
          />
        )}

        {dialog?.kind === 'receive-income' && liveReceiptIncome !== null && (
          <IncomeReceiptDialog
            key={`receive-income-${dialog.income.id}`}
            income={liveReceiptIncome}
            onCancel={() => setDialog(null)}
            onConfirm={async (payload) => {
              await receiveIncome({ id: liveReceiptIncome.id, ...payload });
              setDialog(null);
            }}
            onVoidReceipt={async (receiptId) => {
              await voidReceipt({ incomeId: liveReceiptIncome.id, receiptId });
            }}
          />
        )}

        {dialog?.kind === 'cancel-income' && (
          <ConfirmDeletionDialog
            key={`cancel-income-${dialog.income.id}`}
            title={t('entries.cancelDialog.title', {
              name: dialog.income.description
            })}
            description={t('entries.cancelDialog.description')}
            confirmLabel={t('entries.cancelDialog.confirm')}
            cancelLabel={tActions('cancel')}
            failureMessage={t('entries.cancelDialog.failed')}
            onCancel={() => setDialog(null)}
            onConfirm={async () => {
              await updateIncome({ id: dialog.income.id, cancelled: true });
              setDialog(null);
            }}
          />
        )}

        {dialog?.kind === 'delete-income' && (
          <ConfirmDeletionDialog
            key={`delete-income-${dialog.income.id}`}
            title={t('entries.delete.title', {
              name: dialog.income.description
            })}
            description={t('entries.delete.description')}
            confirmLabel={t('entries.delete.confirm')}
            cancelLabel={tActions('cancel')}
            failureMessage={t('entries.delete.failed')}
            onCancel={() => setDialog(null)}
            onConfirm={async () => {
              await deleteIncome({ id: dialog.income.id });
              setDialog(null);
            }}
          />
        )}

        {dialog?.kind === 'add-recurring' && (
          <RecurringIncomeFormDialog
            key="add-recurring-income"
            defaultCurrency={currency}
            onCancel={() => setDialog(null)}
            onSubmit={async (payload) => {
              await createRecurring({ ...payload, subcategory: null });
              setDialog(null);
            }}
          />
        )}

        {dialog?.kind === 'edit-recurring' && (
          <RecurringIncomeFormDialog
            key={`edit-recurring-${dialog.series.id}`}
            defaultCurrency={currency}
            series={dialog.series}
            onCancel={() => setDialog(null)}
            onSubmit={async (payload) => {
              await updateRecurring({
                id: dialog.series.id,
                description: payload.description,
                category: payload.category,
                amount: payload.amount,
                isVariable: payload.isVariable,
                endDate: payload.endDate,
                account: payload.account,
                notes: payload.notes
              });
              setDialog(null);
            }}
          />
        )}

        {dialog?.kind === 'stop-recurring' && (
          <ConfirmDeletionDialog
            key={`stop-recurring-${dialog.series.id}`}
            title={t('recurring.stopDialog.title', {
              name: dialog.series.description
            })}
            description={t('recurring.stopDialog.description')}
            confirmLabel={t('recurring.stopDialog.confirm')}
            cancelLabel={tActions('cancel')}
            failureMessage={t('recurring.stopDialog.failed')}
            onCancel={() => setDialog(null)}
            onConfirm={async () => {
              await cancelRecurring({ id: dialog.series.id });
              setDialog(null);
            }}
          />
        )}

        {dialog?.kind === 'delete-recurring' && (
          <ConfirmDeletionDialog
            key={`delete-recurring-${dialog.series.id}`}
            title={t('recurring.deleteDialog.title', {
              name: dialog.series.description
            })}
            description={t('recurring.deleteDialog.description')}
            confirmLabel={t('recurring.deleteDialog.confirm')}
            cancelLabel={tActions('cancel')}
            failureMessage={t('recurring.deleteDialog.failed')}
            onCancel={() => setDialog(null)}
            onConfirm={async () => {
              await deleteRecurring({ id: dialog.series.id });
              setDialog(null);
            }}
          />
        )}
      </DialogPresence>
    </div>
  );
};
