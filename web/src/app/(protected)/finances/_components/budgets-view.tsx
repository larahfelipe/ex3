'use client';

import { useState, type FC } from 'react';

import { useSearchParams } from 'next/navigation';

import { ChevronLeft, ChevronRight, Copy, Gauge, Plus } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { EvaluatedBudget } from '@/app/api/v1/finances';
import { DEFAULT_CURRENCY, OFFERED_CURRENCIES } from '@/common/constants';
import { capitalizeFirst } from '@/common/utils';
import { ConfirmDeletionDialog } from '@/components/confirm-deletion-dialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/data-state';
import {
  HEADLINE_VALUE_CLASS,
  Metric,
  Money,
  PROMINENT_VALUE_CLASS
} from '@/components/financial';
import { PageHeader } from '@/components/page-header';
import {
  Button,
  Card,
  CardContent,
  DialogPresence,
  IconButton,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton
} from '@/components/ui';
import {
  useBudgets,
  useCopyBudgets,
  useDeleteBudget,
  useReferenceDay,
  useUpsertBudget
} from '@/hooks/use-finances';
import { useFormat } from '@/i18n/format';
import {
  calendarMonthOfDay,
  daySpanOfCalendarMonth,
  isCalendarMonth,
  shiftCalendarMonth
} from '@/lib/dates';
import type { Maybe } from '@/types';

import { BudgetCard } from './budget-card';
import { BudgetFormDialog } from './budget-form-dialog';

type BudgetDialogState =
  | { kind: 'upsert'; budget?: EvaluatedBudget }
  | { kind: 'delete'; budget: EvaluatedBudget };

export const BudgetsView: FC = () => {
  const searchParams = useSearchParams();
  const t = useTranslations('finances.budgets');
  const tCategories = useTranslations('finances.categories');
  const tActions = useTranslations('common.actions');
  const { formatLongCalendarMonth } = useFormat();
  const today = useReferenceDay();

  const currentMonth = calendarMonthOfDay(today) ?? today.slice(0, 7);
  const initialMonth = searchParams.get('month');
  const initialCurrency = searchParams.get('currency');

  const [month, setMonth] = useState(
    initialMonth && isCalendarMonth(initialMonth) ? initialMonth : currentMonth
  );
  const [currency, setCurrency] = useState(initialCurrency || DEFAULT_CURRENCY);
  const [dialog, setDialog] = useState<Maybe<BudgetDialogState>>(null);

  const budgetsQuery = useBudgets({ month, currency });
  const { mutateAsync: upsertBudget } = useUpsertBudget();
  const { mutateAsync: deleteBudget } = useDeleteBudget();
  const { mutateAsync: copyBudgets, isPending: isCopying } = useCopyBudgets();

  const data = budgetsQuery.data;
  const previousMonth = shiftCalendarMonth(month, -1);
  const nextMonth = shiftCalendarMonth(month, 1);
  const rawMonthLabel = formatLongCalendarMonth(month) ?? month;
  const monthLabel = capitalizeFirst(rawMonthLabel);
  const monthSpan = daySpanOfCalendarMonth(month);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t('description')}
        action={
          <div className="grid w-full grid-cols-[auto_minmax(0,1fr)] gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <Select value={currency} onValueChange={setCurrency}>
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

            {previousMonth && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                disabled={isCopying}
                onClick={() =>
                  void copyBudgets({
                    fromMonth: previousMonth,
                    toMonth: month,
                    currency
                  })
                }
              >
                <Copy size={15} aria-hidden="true" />

                {t('copyPrevious')}
              </Button>
            )}

            <Button
              size="sm"
              className="gap-1.5 max-sm:col-span-2"
              onClick={() => setDialog({ kind: 'upsert' })}
            >
              <Plus size={16} aria-hidden="true" />

              {t('add')}
            </Button>
          </div>
        }
      />

      <div className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 sm:w-fit sm:gap-3">
        <IconButton
          icon={ChevronLeft}
          label={t('previousMonth')}
          onClick={() => {
            if (previousMonth) setMonth(previousMonth);
          }}
        />

        <span className="text-sm font-semibold">{monthLabel}</span>

        <IconButton
          icon={ChevronRight}
          label={t('nextMonth')}
          onClick={() => {
            if (nextMonth) setMonth(nextMonth);
          }}
        />
      </div>

      {budgetsQuery.isPending && !data && (
        <LoadingState label={t('loading')}>
          <Skeleton aria-hidden="true" className="h-56 w-full" />
        </LoadingState>
      )}

      {budgetsQuery.isError && !data && (
        <ErrorState
          message={t('loadFailed')}
          onRetry={() => void budgetsQuery.refetch()}
        />
      )}

      {data && data.budgets.length === 0 && (
        <EmptyState
          icon={Gauge}
          message={t('empty', { month: rawMonthLabel, currency })}
          action={{
            label: t('add'),
            onSelect: () => setDialog({ kind: 'upsert' })
          }}
        />
      )}

      {data && data.budgets.length > 0 && (
        <>
          <Card>
            <CardContent className="pt-4 sm:pt-5">
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Metric
                  label={t('totals.limit')}
                  className="col-span-2 sm:col-span-1"
                  valueClassName={HEADLINE_VALUE_CLASS}
                >
                  <Money value={data.totals.limit} currency={currency} />
                </Metric>

                <Metric
                  label={t('totals.spent')}
                  valueClassName={PROMINENT_VALUE_CLASS}
                >
                  <Money value={data.totals.spent} currency={currency} />
                </Metric>

                <Metric
                  label={t('totals.remaining')}
                  valueClassName={PROMINENT_VALUE_CLASS}
                >
                  <Money value={data.totals.remaining} currency={currency} />
                </Metric>
              </dl>
            </CardContent>
          </Card>

          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.budgets.map((budget) => (
              <li key={budget.id}>
                <BudgetCard
                  budget={budget}
                  monthSpan={monthSpan}
                  onEdit={(selected) =>
                    setDialog({ kind: 'upsert', budget: selected })
                  }
                  onDelete={(selected) =>
                    setDialog({ kind: 'delete', budget: selected })
                  }
                />
              </li>
            ))}
          </ul>
        </>
      )}

      <DialogPresence>
        {dialog?.kind === 'upsert' && (
          <BudgetFormDialog
            key={dialog.budget?.id ?? 'new-budget'}
            month={month}
            defaultCurrency={currency}
            budget={dialog.budget}
            onCancel={() => setDialog(null)}
            onSubmit={async (payload) => {
              await upsertBudget(payload);
              setDialog(null);
            }}
          />
        )}

        {dialog?.kind === 'delete' && (
          <ConfirmDeletionDialog
            key={`delete-budget-${dialog.budget.id}`}
            title={t('delete.title', {
              category: tCategories(dialog.budget.category)
            })}
            description={t('delete.description')}
            confirmLabel={t('delete.confirm')}
            cancelLabel={tActions('cancel')}
            failureMessage={t('delete.failed')}
            onCancel={() => setDialog(null)}
            onConfirm={async () => {
              await deleteBudget({ id: dialog.budget.id });
              setDialog(null);
            }}
          />
        )}
      </DialogPresence>
    </div>
  );
};
