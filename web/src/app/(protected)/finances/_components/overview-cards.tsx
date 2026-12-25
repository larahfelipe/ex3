'use client';

import { useId, type FC } from 'react';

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
import { capitalizeFirst, signOf } from '@/common/utils';
import {
  HEADLINE_VALUE_CLASS,
  Money,
  MoneyFigure
} from '@/components/financial';
import { LinkedMetric } from '@/components/linked-metric';
import { Section } from '@/components/section';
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
import { CategoryIcon } from './finance-colors';
import {
  CalendarDayText,
  dueDistanceOf,
  ExpenseStatusBadge,
  originLabelOf
} from './finance-display';
import { changeTextOf, SettledGauge } from './finance-summary';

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

export const MonthSummaryCard: FC<Record<'summary', Summary>> = ({
  summary
}) => {
  const t = useTranslations('financeOverview.metrics');
  const tHighlights = useTranslations('financeOverview.highlights');
  const tSummary = useTranslations('finances.summary');
  const headingId = useId();
  const format = useFormat();
  const { currency, month, current, outstanding, overdue, change } = summary;
  const filters = { currency };

  const cashFlowQuery = useCashFlow({ currency, months: 1 });
  const budgetsQuery = useBudgets({ month, currency });
  const [currentCashFlow] = cashFlowQuery.data?.months ?? [];
  const cashFlow =
    currentCashFlow !== undefined &&
    isNonzeroDecimal(currentCashFlow.plannedIncome)
      ? currentCashFlow
      : undefined;
  const budgets =
    budgetsQuery.data !== undefined && budgetsQuery.data.budgets.length > 0
      ? budgetsQuery.data
      : undefined;
  const isSingleHighlight =
    (cashFlow === undefined) !== (budgets === undefined);
  const hasHighlights = cashFlow !== undefined || budgets !== undefined;
  const highlightClass = isSingleHighlight
    ? 'min-[360px]:col-span-2'
    : undefined;

  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <Card>
        <CardContent className="pt-5 sm:pt-6">
          <h2 id={headingId} className="sr-only">
            {t('title')}
          </h2>

          <div className="grid grid-cols-1 items-start gap-5 min-[360px]:grid-cols-2 sm:gap-x-8 lg:grid-cols-4">
            <div
              className={cn(
                'space-y-4 min-[360px]:col-span-2',
                !hasHighlights && 'lg:col-span-4'
              )}
            >
              <LinkedMetric
                isHero
                label={t('owedThisMonth')}
                href={monthBillsRoute(month, { ...filters, status: 'OPEN' })}
                detail={t('bills', { count: current.outstanding.count })}
              >
                <MoneyFigure
                  value={current.outstanding.amount}
                  currency={currency}
                />
              </LinkedMetric>

              <div className="max-w-md">
                <SettledGauge
                  settled={current.settled}
                  scheduled={current.scheduled.amount}
                  currency={currency}
                />
              </div>
            </div>

            {cashFlow && (
              <LinkedMetric
                label={tHighlights('monthlyBalance')}
                href={`${APP_ROUTES.Protected.FinanceIncome}?${new URLSearchParams({ currency })}`}
                tone={
                  signOf(cashFlow.netPlanned) === 'negative'
                    ? 'negative'
                    : undefined
                }
                detail={
                  cashFlow.savingsRate !== null
                    ? tHighlights('savingsRateDetail', {
                        rate: format.formatPercent(cashFlow.savingsRate)
                      })
                    : undefined
                }
                className={highlightClass}
              >
                <Money value={cashFlow.netPlanned} currency={currency} />
              </LinkedMetric>
            )}

            {budgets && (
              <LinkedMetric
                label={tHighlights('monthlyBudgets')}
                href={`${APP_ROUTES.Protected.FinanceBudgets}?${new URLSearchParams({ month, currency })}`}
                tone={
                  budgets.alerts.some(({ kind }) => kind === 'BUDGET_EXCEEDED')
                    ? 'negative'
                    : undefined
                }
                detail={
                  budgets.alerts.length > 0
                    ? tHighlights('budgetAlertsCount', {
                        count: budgets.alerts.length
                      })
                    : tHighlights('budgetAllOk', {
                        count: budgets.budgets.length
                      })
                }
                className={highlightClass}
              >
                <Money value={budgets.totals.spent} currency={currency} />
              </LinkedMetric>
            )}

            <div className="col-span-full border-t" />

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
              label={t('outstanding')}
              href={billsRouteFor({ ...filters, status: 'OPEN' })}
              detail={
                outstanding.count === 0
                  ? t('nothingOwed')
                  : t('outstandingDetail', { count: outstanding.count })
              }
            >
              <Money value={outstanding.amount} currency={currency} />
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
        </CardContent>
      </Card>
    </section>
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
        className="-mx-2 flex items-center gap-3 rounded-md px-2 py-2.5 ring-offset-background outline-hidden transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-focus"
      >
        <CategoryIcon category={expense.category} />

        <span className="min-w-0 flex-1 space-y-0.5">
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
    <Section
      title={t('title')}
      action={
        <Button asChild variant="link" size="sm" className={SECTION_LINK_CLASS}>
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
    >
      {summary.upcoming.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('empty', { currency: summary.currency })}
        </p>
      ) : (
        <ul className="divide-y">
          {summary.upcoming.map((expense) => (
            <UpcomingBill
              key={expense.id}
              expense={expense}
              today={summary.today}
            />
          ))}
        </ul>
      )}
    </Section>
  );
};

const CreditCardsSummary: FC<Record<'onManage', VoidFunction>> = ({
  onManage
}) => {
  const t = useTranslations('financeOverview.cards');
  const tCards = useTranslations('finances.cards');
  const { data: cards, isError } = useCreditCards();

  return (
    <Section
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
      contentClassName="space-y-2"
    >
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
    </Section>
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
    <div className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2">
      <Section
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
        contentClassName="space-y-1"
      >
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
      </Section>

      <Section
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
        contentClassName="space-y-3"
      >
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
      </Section>

      <Section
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
        contentClassName="space-y-2"
      >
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
      </Section>

      <CreditCardsSummary onManage={onManageCards} />
    </div>
  );
};
