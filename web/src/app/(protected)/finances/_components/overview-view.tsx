'use client';

import { useMemo, useState, type FC } from 'react';

import dynamic from 'next/dynamic';

import { Plus, ReceiptText } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { GetFinanceSummaryResponseData } from '@/app/api/v1/finances';
import { billsRouteFor } from '@/common/constants';
import { EmptyState, ErrorState, StaleState } from '@/components/data-state';
import { PageHeader } from '@/components/page-header';
import { ScreenSkeleton } from '@/components/screen-skeleton';
import { Section } from '@/components/section';
import { Button, DialogPresence } from '@/components/ui';
import {
  useCreditCards,
  useFinanceSummary,
  useUpdateFinanceSettings
} from '@/hooks/use-finances';
import { useFormat } from '@/i18n/format';
import { shiftCalendarDay } from '@/lib/dates';
import { isNonzeroDecimal } from '@/lib/decimal';
import { cn } from '@/lib/utils';

import { CreditCardsDialog } from './credit-card-dialogs';
import { AddBillDialog } from './expense-form-dialog';
import {
  CategoryBars,
  MonthColumnChart,
  type ChartSeries
} from './finance-charts';
import {
  categoryColorOf,
  CategoryIcon,
  EXPENSE_KIND_COLORS,
  FINANCE_SERIES_COLORS
} from './finance-colors';
import {
  CurrencyPicker,
  useAdoptedCurrency,
  useCurrencyParam
} from './finance-currency';
import { AlertTotals } from './finance-summary';
import {
  CommitmentSummaries,
  monthBillsRoute,
  MonthSummaryCard,
  UpcomingBills
} from './overview-cards';

const ReminderSettingsDialog = dynamic(() =>
  import('./reminder-settings-dialog').then(
    (module) => module.ReminderSettingsDialog
  )
);

type Summary = GetFinanceSummaryResponseData;

const isEmptySummary = ({
  outstanding,
  overdue,
  current,
  trend,
  commitments,
  upcoming,
  installments,
  recurring
}: Summary) =>
  outstanding.count === 0 &&
  overdue.count === 0 &&
  current.scheduled.count === 0 &&
  upcoming.length === 0 &&
  installments.activePlans === 0 &&
  recurring.activeSeries === 0 &&
  trend.every(
    ({ scheduled, paid }) =>
      !isNonzeroDecimal(scheduled) && !isNonzeroDecimal(paid)
  ) &&
  commitments.every(({ total }) => !isNonzeroDecimal(total));

const SummaryContent: FC<
  Record<'summary', Summary> &
    Record<'onEditReminders' | 'onManageCards', VoidFunction>
> = ({ summary, onEditReminders, onManageCards }) => {
  const t = useTranslations('financeOverview');
  const tAlerts = useTranslations('bills.alerts');
  const tFinances = useTranslations('finances');
  const { formatLongCalendarMonth, formatMoney } = useFormat();
  const {
    currency,
    month,
    today,
    dueSoon,
    reminders,
    trend,
    commitments,
    categories
  } = summary;
  const monthName = formatLongCalendarMonth(month) ?? month;
  const { reminderLeadDays } = reminders;
  const dueSoonTo = shiftCalendarDay(today, reminderLeadDays) ?? today;
  const trendSeries = useMemo<ReadonlyArray<ChartSeries<'scheduled' | 'paid'>>>(
    () => [
      {
        key: 'scheduled',
        label: t('trend.planned'),
        color: FINANCE_SERIES_COLORS.planned
      },
      {
        key: 'paid',
        label: t('trend.paid'),
        color: FINANCE_SERIES_COLORS.paid
      }
    ],
    [t]
  );
  const commitmentSeries = useMemo<
    ReadonlyArray<ChartSeries<'oneTime' | 'installments' | 'recurring'>>
  >(
    () => [
      {
        key: 'oneTime',
        label: t('commitments.oneTime'),
        color: EXPENSE_KIND_COLORS.ONE_TIME
      },
      {
        key: 'installments',
        label: t('commitments.installments'),
        color: EXPENSE_KIND_COLORS.INSTALLMENT
      },
      {
        key: 'recurring',
        label: t('commitments.recurring'),
        color: EXPENSE_KIND_COLORS.RECURRING
      }
    ],
    [t]
  );

  return (
    <div className="space-y-8">
      {dueSoon.count > 0 && (
        <AlertTotals
          tone="warning"
          title={tAlerts('dueSoon', {
            count: dueSoon.count,
            days: reminderLeadDays
          })}
          totals={[{ currency, amount: dueSoon.amount }]}
          href={billsRouteFor({
            currency,
            status: 'PENDING',
            dueFrom: today,
            dueTo: dueSoonTo,
            ...(reminders.remindUpcomingBills ? {} : { kind: 'INSTALLMENT' })
          })}
        />
      )}

      <MonthSummaryCard summary={summary} />

      <div className="grid grid-cols-1 gap-x-10 gap-y-8 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <Section
            contentClassName="flex flex-col"
            title={t('trend.title')}
            description={t('trend.description', {
              count: trend.length,
              currency
            })}
          >
            <MonthColumnChart
              title={t('trend.chartTitle')}
              currency={currency}
              layout="grouped"
              series={trendSeries}
              linkLabel={t('trend.link')}
              columns={trend.map(({ month: trendMonth, scheduled, paid }) => ({
                month: trendMonth,
                values: { scheduled, paid },
                href: monthBillsRoute(trendMonth, { currency })
              }))}
            />
          </Section>
        </div>

        <div className="xl:col-span-2">
          <UpcomingBills summary={summary} />
        </div>
      </div>

      <div className="grid gap-x-10 gap-y-8 xl:grid-cols-2">
        <Section
          contentClassName="flex flex-col"
          title={t('commitments.title')}
          description={t('commitments.description', { month: monthName })}
        >
          <MonthColumnChart
            title={t('commitments.chartTitle')}
            currency={currency}
            layout="stacked"
            series={commitmentSeries}
            linkLabel={t('trend.link')}
            columns={commitments.map(
              ({
                month: commitmentMonth,
                oneTime,
                installments,
                recurring
              }) => ({
                month: commitmentMonth,
                values: { oneTime, installments, recurring },
                href: monthBillsRoute(commitmentMonth, { currency })
              })
            )}
          />
        </Section>

        <Section
          contentClassName="flex flex-col"
          title={t('categories.title')}
          description={t('categories.description', {
            month: monthName,
            currency
          })}
        >
          {categories.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t('categories.empty')}
            </p>
          ) : (
            <CategoryBars
              currency={currency}
              bars={categories.map(({ category, scheduled, paid, share }) => ({
                key: category,
                color: categoryColorOf(category),
                icon: <CategoryIcon category={category} />,
                label: tFinances(`categories.${category}`),
                value: scheduled,
                share,
                detail: isNonzeroDecimal(paid)
                  ? t('categories.paid', {
                      amount: formatMoney(paid, currency)
                    })
                  : undefined,
                href: monthBillsRoute(month, { currency, category })
              }))}
            />
          )}
        </Section>
      </div>

      <CommitmentSummaries
        summary={summary}
        onEditReminders={onEditReminders}
        onManageCards={onManageCards}
      />
    </div>
  );
};

export const OverviewView: FC = () => {
  const t = useTranslations('financeOverview');
  const { formatLongCalendarMonth } = useFormat();
  const [currency, setCurrency] = useCurrencyParam();
  const summaryQuery = useFinanceSummary(currency);
  useCreditCards();
  const [isAdding, setIsAdding] = useState(false);
  const [isEditingReminders, setIsEditingReminders] = useState(false);
  const [isManagingCards, setIsManagingCards] = useState(false);

  const { mutateAsync: updateSettings } = useUpdateFinanceSettings();

  const summary = summaryQuery.data;
  useAdoptedCurrency(currency, summary);

  const settings = summary?.reminders;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={
          summary === undefined
            ? undefined
            : t('headerDescription', {
                month: formatLongCalendarMonth(summary.month) ?? summary.month,
                currency: summary.currency
              })
        }
        isPending={summary === undefined && !summaryQuery.isError}
        action={
          <div className="flex items-center gap-2 max-sm:w-full">
            {summary !== undefined && (
              <CurrencyPicker
                value={summary.currency}
                currencies={summary.currencies}
                hideLabel
                onChange={setCurrency}
              />
            )}

            <Button
              size="sm"
              className="gap-1.5 max-sm:flex-1"
              onClick={() => setIsAdding(true)}
            >
              <Plus size={16} aria-hidden="true" />

              {t('add')}
            </Button>
          </div>
        }
      />

      {summary === undefined && !summaryQuery.isError && (
        <ScreenSkeleton label={t('loading')} />
      )}

      {summary === undefined && summaryQuery.isError && (
        <ErrorState
          message={t('loadFailed')}
          onRetry={() => void summaryQuery.refetch()}
        />
      )}

      {summaryQuery.isRefetchError && (
        <StaleState
          isRetrying={summaryQuery.isFetching}
          onRetry={() => void summaryQuery.refetch()}
        />
      )}

      {summary !== undefined && isEmptySummary(summary) && (
        <EmptyState
          icon={ReceiptText}
          title={
            summary.currencies.length === 0 ? t('emptyAllTitle') : undefined
          }
          message={
            summary.currencies.length === 0
              ? t('emptyAll')
              : t('emptyCurrency', { currency: summary.currency })
          }
          action={{ label: t('add'), onSelect: () => setIsAdding(true) }}
        />
      )}

      {summary !== undefined && !isEmptySummary(summary) && (
        <div
          aria-busy={summaryQuery.isPlaceholderData}
          className={cn(
            'transition-opacity',
            summaryQuery.isPlaceholderData && 'opacity-60'
          )}
        >
          <SummaryContent
            summary={summary}
            onEditReminders={() => setIsEditingReminders(true)}
            onManageCards={() => setIsManagingCards(true)}
          />
        </div>
      )}

      <DialogPresence>
        {isAdding && (
          <AddBillDialog key="add" onClose={() => setIsAdding(false)} />
        )}

        {isEditingReminders && settings !== undefined && (
          <ReminderSettingsDialog
            key="reminders"
            settings={settings}
            onCancel={() => setIsEditingReminders(false)}
            onSubmit={async (next) => {
              await updateSettings(next);
              setIsEditingReminders(false);
            }}
          />
        )}

        {isManagingCards && (
          <CreditCardsDialog
            key="cards"
            onClose={() => setIsManagingCards(false)}
          />
        )}
      </DialogPresence>
    </div>
  );
};
