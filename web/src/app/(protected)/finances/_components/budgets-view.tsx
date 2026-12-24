'use client';

import { useId, useState, type FC } from 'react';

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
import { EmberGauge } from '@/components/ember-gauge';
import { EmberPlate } from '@/components/ember-plate';
import { HERO_VALUE_CLASS, Metric, MoneyFigure } from '@/components/financial';
import { PageHeader } from '@/components/page-header';
import {
  Button,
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
  const { formatLongCalendarMonth, formatMoney } = useFormat();
  const totalsHeadingId = useId();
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
  const isOverLimit =
    data !== undefined && signOf(data.totals.remaining) === 'negative';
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
        <div className="flex items-center justify-between gap-2 max-sm:flex-1 sm:-ml-2 sm:w-fit">
          <IconButton
            icon={ChevronLeft}
            label={t('previousMonth')}
            onClick={() => {
              if (previousMonth) updateParams({ month: previousMonth });
            }}
          />

          <span className="font-display text-lg leading-tight font-semibold tracking-[-0.01em]">
            {monthLabel}
          </span>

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
          <section aria-labelledby={totalsHeadingId} className="min-w-0">
            <EmberPlate>
              <CardContent className="space-y-5 pt-5 sm:pt-6">
                <h2 id={totalsHeadingId} className="sr-only">
                  {t('totals.title')}
                </h2>

                <dl>
                  <Metric
                    label={t('totals.remaining')}
                    valueClassName={cn(
                      HERO_VALUE_CLASS,
                      isOverLimit && 'text-negative'
                    )}
                  >
                    <MoneyFigure
                      value={data.totals.remaining}
                      currency={currency}
                    />
                  </Metric>
                </dl>

                <div className="max-w-md">
                  <EmberGauge
                    label={t('totals.gaugeLabel')}
                    text={t('totals.gauge', {
                      spent: formatMoney(data.totals.spent, currency),
                      limit: formatMoney(data.totals.limit, currency)
                    })}
                    value={Number(data.totals.spent)}
                    max={Number(data.totals.limit)}
                    tone={isOverLimit ? 'negative' : undefined}
                  />
                </div>
              </CardContent>
            </EmberPlate>
          </section>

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
