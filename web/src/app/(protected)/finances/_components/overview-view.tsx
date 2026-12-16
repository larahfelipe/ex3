'use client';

import { useMemo, useState, type FC, type ReactNode } from 'react';

import dynamic from 'next/dynamic';

import { Plus, ReceiptText } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { GetFinanceSummaryResponseData } from '@/app/api/v1/finances';
import { billsRouteFor } from '@/common/constants';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StaleState
} from '@/components/data-state';
import { PageHeader } from '@/components/page-header';
import { SectionHeader } from '@/components/section-header';
import { Button, Card, CardContent, DialogPresence } from '@/components/ui';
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
  FINANCE_SERIES_COLORS,
  MonthColumnChart,
  type ChartSeries
} from './finance-charts';
import {
  CurrencyPicker,
  useAdoptedCurrency,
  useCurrencyParam
} from './finance-currency';
import { AlertTotals } from './finance-summary';
import {
  CashFlowAndBudgetsHighlights,
  CommitmentSummaries,
  monthBillsRoute,
  MonthMetrics,
  UpcomingBills
} from './overview-cards';

const ReminderSettingsDialog = dynamic(() =>
  import('./reminder-settings-dialog').then(
    (module) => module.ReminderSettingsDialog
  )
);

type Summary = GetFinanceSummaryResponseData;

const [SCHEDULED_COLOR, PAID_COLOR, RECURRING_COLOR] = FINANCE_SERIES_COLORS;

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

const ChartCard: FC<
  Record<'id' | 'title', string> &
    Partial<Record<'description', string>> &
    Record<'children', ReactNode>
> = ({ id, title, description, children }) => (
  <section aria-labelledby={id} className="h-full min-w-0">
    <Card className="flex h-full flex-col">
      <SectionHeader id={id} title={title} description={description} />

      <CardContent className="flex flex-1 flex-col">{children}</CardContent>
    </Card>
  </section>
);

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
    overdue,
    dueSoon,
    reminders,
    trend,
    commitments,
    categories
  } = summary;
  const monthName = formatLongCalendarMonth(month) ?? month;
  const { reminderLeadDays } = reminders;
  const dueSoonTo = shiftCalendarDay(today, reminderLeadDays) ?? today;
  const showsOverdue = reminders.remindOverdue && overdue.count > 0;
  const trendSeries = useMemo<ReadonlyArray<ChartSeries<'scheduled' | 'paid'>>>(
    () => [
      { key: 'scheduled', label: t('trend.planned'), color: SCHEDULED_COLOR },
      { key: 'paid', label: t('trend.paid'), color: PAID_COLOR }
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
        color: SCHEDULED_COLOR
      },
      {
        key: 'installments',
        label: t('commitments.installments'),
        color: PAID_COLOR
      },
      {
        key: 'recurring',
        label: t('commitments.recurring'),
        color: RECURRING_COLOR
      }
    ],
    [t]
  );

  return (
    <div className="space-y-6">
      {(showsOverdue || dueSoon.count > 0) && (
        <div
          className={cn(
            'grid gap-3',
            showsOverdue && dueSoon.count > 0 && 'sm:grid-cols-2'
          )}
        >
          {showsOverdue && (
            <AlertTotals
              tone="negative"
              title={tAlerts('overdue', { count: overdue.count })}
              totals={[{ currency, amount: overdue.amount }]}
              href={billsRouteFor({ currency, status: 'OVERDUE' })}
            />
          )}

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
                ...(reminders.remindUpcomingBills
                  ? {}
                  : { kind: 'INSTALLMENT' })
              })}
            />
          )}
        </div>
      )}

      <MonthMetrics summary={summary} />

      <CashFlowAndBudgetsHighlights currency={currency} month={month} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <ChartCard
            id="finance-trend"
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
          </ChartCard>
        </div>

        <div className="xl:col-span-2">
          <UpcomingBills summary={summary} />
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard
          id="finance-commitments"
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
        </ChartCard>

        <ChartCard
          id="finance-categories"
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
        </ChartCard>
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
        <LoadingState label={t('loading')} className="h-96" />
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
