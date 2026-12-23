'use client';

import type { FC } from 'react';

import Link from 'next/link';

import { BellRing } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type {
  Expense,
  FinanceSettings,
  GetFinanceSummaryResponseData
} from '@/app/api/v1/finances';
import {
  APP_ROUTES,
  billDetailRoute,
  billsRouteFor,
  LIST_SEPARATOR
} from '@/common/constants';
import { capitalizeFirst } from '@/common/utils';
import { HEADLINE_VALUE_CLASS, Money } from '@/components/financial';
import { SectionHeader } from '@/components/section-header';
import {
  Button,
  Card,
  CardContent,
  Skeleton,
  TruncatedText
} from '@/components/ui';
import { useBudgets, useCashFlow, useCreditCards } from '@/hooks/use-finances';
import { useFormat } from '@/i18n/format';
import { daySpanOfCalendarMonth } from '@/lib/dates';
import { isNonzeroDecimal } from '@/lib/decimal';
import { cn } from '@/lib/utils';

import { CardLabel } from './credit-card-display';
import {
  CalendarDayText,
  dueDistanceOf,
  ExpenseStatusBadge,
  originLabelOf
} from './finance-display';
import { changeTextOf, LinkedMetric } from './finance-summary';

type Summary = GetFinanceSummaryResponseData;

const SECTION_LINK_CLASS =
  '-my-2.5 min-h-11 px-1 sm:my-0 sm:h-auto sm:min-h-0 sm:p-0';

const SHOWN_CARDS = 4;

const remindsUpcoming = (reminders: FinanceSettings) =>
  reminders.remindUpcomingBills || reminders.remindUpcomingInstallments;

const remindedOf = (reminders: FinanceSettings) =>
  [
    reminders.remindOverdue && ('overdue' as const),
    reminders.remindUpcomingBills && ('bills' as const),
    reminders.remindUpcomingInstallments && ('installments' as const)
  ].filter((item) => item !== false);

export const monthBillsRoute = (
  month: string,
  filters: Record<string, string>
) => {
  const span = daySpanOfCalendarMonth(month);

  return billsRouteFor(
    span === null ? filters : { ...filters, dueFrom: span.from, dueTo: span.to }
  );
};

const reportRouteFor = (month: string, currency: string) =>
  `${APP_ROUTES.Protected.FinanceReports}?${new URLSearchParams({ from: month, to: month, currency })}`;

export const MonthMetrics: FC<Record<'summary', Summary>> = ({ summary }) => {
  const t = useTranslations('financeOverview.metrics');
  const tSummary = useTranslations('finances.summary');
  const format = useFormat();
  const { currency, month, current, outstanding, overdue, change } = summary;
  const filters = { currency };

  return (
    <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-5">
      <LinkedMetric
        label={t('outstanding')}
        href={billsRouteFor({ ...filters, status: 'OPEN' })}
        className="min-[360px]:col-span-2 2xl:col-span-1"
        detail={
          outstanding.count === 0
            ? t('nothingOwed')
            : t('outstandingDetail', { count: outstanding.count })
        }
      >
        <Money value={outstanding.amount} currency={currency} />
      </LinkedMetric>

      <LinkedMetric
        label={t('owedThisMonth')}
        href={monthBillsRoute(month, { ...filters, status: 'OPEN' })}
        detail={t('bills', { count: current.outstanding.count })}
      >
        <Money value={current.outstanding.amount} currency={currency} />
      </LinkedMetric>

      <LinkedMetric
        label={t('overdue')}
        href={billsRouteFor({ ...filters, status: 'OVERDUE' })}
        tone={overdue.count > 0 ? 'negative' : undefined}
        detail={
          overdue.count === 0
            ? t('nothingOverdue')
            : t('overdueDetail', { count: overdue.count })
        }
      >
        <Money value={overdue.amount} currency={currency} />
      </LinkedMetric>

      <LinkedMetric
        label={t('paidThisMonth')}
        href={reportRouteFor(month, currency)}
        detail={changeTextOf(
          change.paid,
          currency,
          'lastMonth',
          tSummary,
          format
        )}
      >
        <Money value={current.paid.amount} currency={currency} />
      </LinkedMetric>

      <LinkedMetric
        label={t('plannedThisMonth')}
        href={monthBillsRoute(month, filters)}
        detail={changeTextOf(
          change.scheduled,
          currency,
          'lastMonth',
          tSummary,
          format
        )}
      >
        <Money value={current.scheduled.amount} currency={currency} />
      </LinkedMetric>
    </div>
  );
};

const UpcomingBill: FC<
  Record<'expense', Expense> & Record<'today', string>
> = ({ expense, today }) => {
  const tFinances = useTranslations('finances');
  const details = [
    dueDistanceOf(expense.dueDate, today, tFinances),
    originLabelOf(expense, tFinances)
  ].filter((detail) => detail !== null);

  return (
    <li>
      <Link
        href={billDetailRoute(expense.id)}
        className="flex items-start justify-between gap-3 rounded-md px-2 py-2.5 ring-offset-background outline-hidden hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-focus"
      >
        <span className="min-w-0 space-y-0.5">
          <TruncatedText className="line-clamp-2 text-sm font-medium wrap-anywhere">
            {expense.description}
          </TruncatedText>

          <span className="block text-xs text-muted-foreground">
            <CalendarDayText day={expense.dueDate} />

            {details.map((detail) => (
              <span key={detail}>
                {LIST_SEPARATOR}

                {detail}
              </span>
            ))}
          </span>
        </span>

        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-sm font-medium tabular-nums">
            <Money
              value={expense.outstandingAmount}
              currency={expense.currency}
            />
          </span>

          {expense.status !== 'PENDING' && (
            <ExpenseStatusBadge status={expense.status} />
          )}
        </span>
      </Link>
    </li>
  );
};

export const UpcomingBills: FC<Record<'summary', Summary>> = ({ summary }) => {
  const t = useTranslations('financeOverview.upcoming');

  return (
    <section aria-labelledby="finance-upcoming" className="h-full min-w-0">
      <Card className="h-full">
        <SectionHeader
          id="finance-upcoming"
          title={t('title')}
          action={
            <Button
              asChild
              variant="link"
              size="sm"
              className={SECTION_LINK_CLASS}
            >
              <Link
                href={billsRouteFor({
                  currency: summary.currency,
                  status: 'PENDING'
                })}
              >
                {t('allPending')}
              </Link>
            </Button>
          }
        />

        <CardContent>
          {summary.upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t('empty', { currency: summary.currency })}
            </p>
          ) : (
            <ul className="-mx-2 divide-y">
              {summary.upcoming.map((expense) => (
                <UpcomingBill
                  key={expense.id}
                  expense={expense}
                  today={summary.today}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
};

const CreditCardsSummary: FC<Record<'onManage', VoidFunction>> = ({
  onManage
}) => {
  const t = useTranslations('financeOverview.cards');
  const tCards = useTranslations('finances.cards');
  const { data: cards, isError } = useCreditCards();

  return (
    <Card>
      <SectionHeader
        id="finance-cards"
        title={t('title')}
        action={
          <Button
            variant="link"
            size="sm"
            className={SECTION_LINK_CLASS}
            onClick={onManage}
          >
            {cards?.length === 0 ? t('add') : t('manage')}
          </Button>
        }
      />

      <CardContent className="space-y-2">
        {cards === undefined && isError && (
          <p className="text-sm text-muted-foreground">
            {tCards('manage.loadFailed')}
          </p>
        )}

        {cards === undefined && !isError && (
          <Skeleton className="h-10 w-full max-w-64" />
        )}

        {cards?.length === 0 && (
          <p className="text-sm text-muted-foreground">{t('none')}</p>
        )}

        {cards !== undefined && cards.length > 0 && (
          <ul className="space-y-2 text-sm">
            {cards.slice(0, SHOWN_CARDS).map((card) => (
              <li key={card.id} className="flex min-w-0 flex-col gap-0.5">
                <CardLabel card={card} className="max-w-full font-medium" />

                <span className="text-xs text-muted-foreground">
                  {tCards('cycle', {
                    closingDay: card.closingDay,
                    dueDay: card.dueDay
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}

        {cards !== undefined && cards.length > SHOWN_CARDS && (
          <p className="text-xs text-muted-foreground">
            {t('more', { count: cards.length - SHOWN_CARDS })}
          </p>
        )}
      </CardContent>
    </Card>
  );
};

export const CommitmentSummaries: FC<
  Record<'summary', Summary> &
    Record<'onEditReminders' | 'onManageCards', VoidFunction>
> = ({ summary, onEditReminders, onManageCards }) => {
  const t = useTranslations('financeOverview');
  const tFinances = useTranslations('finances');
  const { formatList } = useFormat();
  const { currency, installments, recurring, reminders } = summary;
  const reminded = remindedOf(reminders).map((item) =>
    t(`reminders.items.${item}`)
  );

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <Card>
        <SectionHeader
          id="finance-installments"
          title={t('installments.title')}
          action={
            <Button
              asChild
              variant="link"
              size="sm"
              className={SECTION_LINK_CLASS}
            >
              <Link href={APP_ROUTES.Protected.FinanceInstallments}>
                {t('installments.link')}
              </Link>
            </Button>
          }
        />

        <CardContent className="space-y-1">
          <p className={HEADLINE_VALUE_CLASS}>
            <Money value={installments.outstanding} currency={currency} />
          </p>

          <p className="text-sm text-muted-foreground">
            {installments.activePlans === 0
              ? t('installments.none')
              : t('installments.detail', {
                  plans: installments.activePlans,
                  installments: installments.openInstallments
                })}
          </p>
        </CardContent>
      </Card>

      <Card>
        <SectionHeader
          id="finance-recurring"
          title={t('recurring.title')}
          action={
            <Button
              asChild
              variant="link"
              size="sm"
              className={SECTION_LINK_CLASS}
            >
              <Link href={APP_ROUTES.Protected.FinanceRecurring}>
                {t('recurring.link')}
              </Link>
            </Button>
          }
        />

        <CardContent className="space-y-3">
          <div className="space-y-1">
            <p className={HEADLINE_VALUE_CLASS}>
              <Money value={recurring.monthlyEquivalent} currency={currency} />
            </p>

            <p className="text-sm text-muted-foreground">
              {recurring.activeSeries === 0
                ? t('recurring.none')
                : t('recurring.detail', { count: recurring.activeSeries })}
            </p>
          </div>

          {recurring.series.length > 0 && (
            <ul className="space-y-1.5 text-sm">
              {recurring.series.slice(0, 4).map((series) => (
                <li
                  key={series.id}
                  className="flex items-baseline justify-between gap-3"
                >
                  <TruncatedText className="min-w-0 truncate">
                    {series.description}

                    <span className="text-xs text-muted-foreground">
                      {LIST_SEPARATOR}

                      {tFinances(`frequencies.${series.frequency}`)}
                    </span>
                  </TruncatedText>

                  <span className="shrink-0 tabular-nums">
                    <Money value={series.amount} currency={series.currency} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <SectionHeader
          id="finance-reminders"
          title={t('reminders.title')}
          action={
            <Button
              variant="link"
              size="sm"
              className={SECTION_LINK_CLASS}
              onClick={onEditReminders}
            >
              {t('reminders.change')}
            </Button>
          }
        />

        <CardContent className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-medium">
            <BellRing
              aria-hidden="true"
              className="size-4 text-muted-foreground"
            />

            {reminded.length === 0
              ? t('reminders.off')
              : !remindsUpcoming(reminders)
                ? t('reminders.overdueOnly')
                : reminders.reminderLeadDays === 0
                  ? t('reminders.onDueDay')
                  : t('reminders.leadDays', {
                      days: reminders.reminderLeadDays
                    })}
          </p>

          <p className="text-sm text-muted-foreground">
            {[
              reminded.length === 0
                ? t('reminders.nothingFlagged')
                : t('reminders.flagged', {
                    items: capitalizeFirst(formatList(reminded))
                  }),
              t('reminders.noExternal')
            ].join(' ')}
          </p>
        </CardContent>
      </Card>

      <CreditCardsSummary onManage={onManageCards} />
    </div>
  );
};

export const CashFlowAndBudgetsHighlights: FC<
  Record<'currency' | 'month', string>
> = ({ currency, month }) => {
  const t = useTranslations('financeOverview.highlights');
  const { formatPercent } = useFormat();
  const cashFlowQuery = useCashFlow({ currency, months: 1 });
  const budgetsQuery = useBudgets({ month, currency });

  const currentCashFlow = cashFlowQuery.data?.months[0];
  const hasCashFlow =
    currentCashFlow !== undefined &&
    isNonzeroDecimal(currentCashFlow.plannedIncome);
  const budgets = budgetsQuery.data;
  const hasBudgets = budgets !== undefined && budgets.budgets.length > 0;

  if (!hasCashFlow && !hasBudgets) return null;

  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-3 sm:gap-4',
        hasCashFlow && hasBudgets && 'min-[360px]:grid-cols-2'
      )}
    >
      {hasCashFlow && currentCashFlow && (
        <LinkedMetric
          label={t('monthlyBalance')}
          href={`${APP_ROUTES.Protected.FinanceIncome}?${new URLSearchParams({ currency })}`}
          tone={Number(currentCashFlow.netPlanned) < 0 ? 'negative' : undefined}
          detail={
            currentCashFlow.savingsRate !== null
              ? t('savingsRateDetail', {
                  rate: formatPercent(currentCashFlow.savingsRate)
                })
              : undefined
          }
        >
          <Money value={currentCashFlow.netPlanned} currency={currency} />
        </LinkedMetric>
      )}

      {hasBudgets && budgets && (
        <LinkedMetric
          label={t('monthlyBudgets')}
          href={`${APP_ROUTES.Protected.FinanceBudgets}?${new URLSearchParams({ month, currency })}`}
          tone={
            budgets.alerts.some(({ kind }) => kind === 'BUDGET_EXCEEDED')
              ? 'negative'
              : undefined
          }
          detail={
            budgets.alerts.length > 0
              ? t('budgetAlertsCount', { count: budgets.alerts.length })
              : t('budgetAllOk', { count: budgets.budgets.length })
          }
        >
          <Money value={budgets.totals.spent} currency={currency} />
        </LinkedMetric>
      )}
    </div>
  );
};
