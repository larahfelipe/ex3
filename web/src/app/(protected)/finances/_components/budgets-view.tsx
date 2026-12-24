'use client';

import { useState, type FC } from 'react';

import { useSearchParams } from 'next/navigation';

import { ChevronLeft, ChevronRight, Copy, Gauge, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import type { EvaluatedBudget } from '@/app/api/v1/finances';
import { DEFAULT_CURRENCY, OFFERED_CURRENCIES } from '@/common/constants';
import { capitalizeFirst, signOf, updateUrlQuery } from '@/common/utils';
import { ConfirmDeletionDialog } from '@/components/confirm-deletion-dialog';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StaleState
} from '@/components/data-state';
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
import { apiErrorMessageOf } from '@/lib/api-error-message';
import {
  calendarMonthOfDay,
  daySpanOfCalendarMonth,
  isCalendarMonth,
  shiftCalendarMonth
} from '@/lib/dates';
import { cn } from '@/lib/utils';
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
  const tErrors = useTranslations('errors');
  const { formatLongCalendarMonth } = useFormat();
  const today = useReferenceDay();

  const currentMonth = calendarMonthOfDay(today) ?? today.slice(0, 7);
  const requestedMonth = searchParams?.get('month');
  const requestedCurrency = searchParams?.get('currency')?.toUpperCase();

  const month =
    requestedMonth && isCalendarMonth(requestedMonth)
      ? requestedMonth
      : currentMonth;
  const currency =
    OFFERED_CURRENCIES.find((code) => code === requestedCurrency) ??
    DEFAULT_CURRENCY;
  const [dialog, setDialog] = useState<Maybe<BudgetDialogState>>(null);

  const budgetsQuery = useBudgets({ month, currency });
  const { mutateAsync: upsertBudget } = useUpsertBudget();
  const { mutateAsync: deleteBudget } = useDeleteBudget();
  const { mutateAsync: copyBudgets, isPending: isCopying } = useCopyBudgets();

  const updateParams = (updates: { month?: string; currency?: string }) => {
    const params = new URLSearchParams(searchParams ?? undefined);
    const nextMonth = updates.month ?? month;
    const nextCurrency = updates.currency ?? currency;

    if (nextMonth === currentMonth) params.delete('month');
    else params.set('month', nextMonth);

    if (nextCurrency === DEFAULT_CURRENCY) params.delete('currency');
    else params.set('currency', nextCurrency);

    updateUrlQuery(params);
  };

  const handleCopyPrevious = async () => {
    if (!previousMonth || isCopying) return;

    try {
      await copyBudgets({
        fromMonth: previousMonth,
        toMonth: month,
        currency
      });
    } catch (error) {
      toast.error(apiErrorMessageOf(error, tErrors, t('copyFailed')));
    }
  };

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
            <Select
              value={currency}
              onValueChange={(next) => updateParams({ currency: next })}
            >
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
                aria-disabled={isCopying}
                onClick={() => void handleCopyPrevious()}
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

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 max-sm:flex-1 sm:w-fit sm:gap-3">
          <IconButton
            icon={ChevronLeft}
            label={t('previousMonth')}
            onClick={() => {
              if (previousMonth) updateParams({ month: previousMonth });
            }}
          />

          <span className="text-sm font-semibold">{monthLabel}</span>

          <IconButton
            icon={ChevronRight}
            label={t('nextMonth')}
            onClick={() => {
              if (nextMonth) updateParams({ month: nextMonth });
            }}
          />
        </div>

        {month !== currentMonth && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => updateParams({ month: currentMonth })}
          >
            {t('thisMonth')}
          </Button>
        )}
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

      {budgetsQuery.isRefetchError && (
        <StaleState
          isRetrying={budgetsQuery.isFetching}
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
        <div
          aria-busy={budgetsQuery.isPlaceholderData}
          className={cn(
            'space-y-6 transition-opacity',
            budgetsQuery.isPlaceholderData && 'opacity-60'
          )}
        >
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
                  valueClassName={cn(
                    PROMINENT_VALUE_CLASS,
                    signOf(data.totals.remaining) === 'negative' &&
                      'text-negative'
                  )}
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
        </div>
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
