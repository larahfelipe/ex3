'use client';

import { useId, useMemo, useRef, useState, type FC } from 'react';

import { useSearchParams } from 'next/navigation';

import { Check, ChevronLeft, ChevronRight, CircleAlert } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { CalendarDayFigures, Expense } from '@/app/api/v1/finances';
import { BILL_DETAIL_PARAM, LIST_SEPARATOR } from '@/common/constants';
import { capitalizeFirst, updateUrlQuery } from '@/common/utils';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StaleState
} from '@/components/data-state';
import { Money } from '@/components/financial';
import { PageHeader } from '@/components/page-header';
import { PageNavigation } from '@/components/page-navigation';
import { SectionHeader } from '@/components/section-header';
import {
  Button,
  Card,
  CardContent,
  DialogPresence,
  IconButton,
  Skeleton
} from '@/components/ui';
import {
  useExpenses,
  useFinanceCalendar,
  useReferenceDay
} from '@/hooks/use-finances';
import { useFormat, type Format } from '@/i18n/format';
import type { Translator } from '@/i18n/translator';
import {
  calendarMonthOfDay,
  daysOfCalendarMonth,
  isCalendarDay,
  isCalendarMonth,
  shiftCalendarMonth
} from '@/lib/dates';
import { isNonzeroDecimal } from '@/lib/decimal';
import { FIRST_PAGE } from '@/lib/pagination';
import { cn } from '@/lib/utils';

import { BillDialogs } from './bill-dialogs';
import {
  ExpenseStatusBadge,
  isOpenExpense,
  originLabelOf,
  RowLink
} from './finance-display';

type DayCellProps = Record<'day', string> &
  Record<'figures', CalendarDayFigures | undefined> &
  Record<'isSelected' | 'isToday', boolean> &
  Record<'onSelect', VoidFunction>;

const CALENDAR_PARAMS = { Month: 'month', Day: 'day' } as const;

const DAY_PAGE_SIZE = 20;

const DAYS_IN_WEEK = 7;

const weekdaysOf = ({ weekdayNames }: Format) => {
  const narrowNames = weekdayNames('narrow');
  const longNames = weekdayNames('long');

  return weekdayNames('short').map((short, weekday) => ({
    narrow: narrowNames[weekday],
    short,
    long: longNames[weekday]
  }));
};

const SKELETON_WEEKS = Array.from({ length: 5 }, (_, week) => week);

const weeksOf = (month: string) => {
  const layout = daysOfCalendarMonth(month);

  if (layout === null) return [];

  const cells = [
    ...Array.from({ length: layout.firstWeekday }, () => null),
    ...layout.days
  ];
  const trailing =
    (DAYS_IN_WEEK - (cells.length % DAYS_IN_WEEK)) % DAYS_IN_WEEK;
  const padded = [...cells, ...Array.from({ length: trailing }, () => null)];

  return Array.from({ length: padded.length / DAYS_IN_WEEK }, (_, week) =>
    padded.slice(week * DAYS_IN_WEEK, (week + 1) * DAYS_IN_WEEK)
  );
};

const dayCountsOf = ({
  count,
  paidCount,
  overdueCount
}: CalendarDayFigures) => ({
  overdue: overdueCount,
  due: count - paidCount - overdueCount,
  paid: paidCount
});

const daySummaryOf = (
  figures: CalendarDayFigures | undefined,
  t: Translator<'calendar.daySummary'>,
  { formatList }: Format
) => {
  if (figures === undefined) return t('none');

  const { overdue, due, paid } = dayCountsOf(figures);

  return formatList(
    [
      overdue > 0 && t('overdue', { count: overdue }),
      due > 0 && t('due', { count: due }),
      paid > 0 && t('paid', { count: paid })
    ].filter((part) => part !== false)
  );
};

const DAY_BOX_CLASS =
  'col-start-1 row-start-1 flex flex-col items-center gap-1 rounded-md border p-0.5 text-center sm:items-start sm:p-1.5 sm:text-left';

const DAY_NUMBER_CLASS =
  'flex size-5 items-center justify-center rounded-full text-[0.6875rem] tabular-nums sm:size-6 sm:text-xs';

const DayMarkers: FC<Record<'figures', CalendarDayFigures>> = ({ figures }) => {
  const t = useTranslations('calendar.markers');
  const { overdue, due, paid } = dayCountsOf(figures);

  return (
    <span
      aria-hidden="true"
      className="flex flex-col gap-0.5 text-[0.625rem] leading-tight tabular-nums sm:text-[0.6875rem]"
    >
      {overdue > 0 && (
        <span className="flex items-center gap-0.5 font-medium text-negative sm:gap-1">
          <CircleAlert className="size-2.5 shrink-0 sm:size-3" />

          {overdue}

          <span className="@max-[40rem]:hidden">
            {t('overdue', { count: overdue })}
          </span>
        </span>
      )}

      {due > 0 && (
        <span className="flex items-center gap-0.5 text-foreground sm:gap-1">
          <span className="mx-px size-1.5 shrink-0 rounded-full bg-info sm:mx-0.5 sm:size-2" />

          {due}

          <span className="@max-[40rem]:hidden">{t('due')}</span>
        </span>
      )}

      {paid > 0 && (
        <span className="flex items-center gap-0.5 text-muted-foreground sm:gap-1">
          <Check className="size-2.5 shrink-0 text-positive sm:size-3" />

          {paid}

          <span className="@max-[40rem]:hidden">
            {t('paid', { count: paid })}
          </span>
        </span>
      )}
    </span>
  );
};

export const DayCell: FC<DayCellProps> = ({
  day,
  figures,
  isSelected,
  isToday,
  onSelect
}) => {
  const t = useTranslations('calendar');
  const tSummary = useTranslations('calendar.daySummary');
  const format = useFormat();

  return (
    <td className="border-t p-0.5 align-top">
      <div className="grid">
        <button
          type="button"
          aria-pressed={isSelected}
          aria-current={isToday ? 'date' : undefined}
          aria-label={t('dayLabel', {
            day: format.formatLongWeekdayCalendarDay(day) ?? day,
            summary: daySummaryOf(figures, tSummary, format)
          })}
          className={cn(
            DAY_BOX_CLASS,
            'min-h-16 w-full ring-offset-background transition-colors hover:bg-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 sm:min-h-24',
            isSelected ? 'border-primary bg-primary/10' : 'border-transparent'
          )}
          onClick={onSelect}
        >
          <span
            className={cn(
              DAY_NUMBER_CLASS,
              isToday && 'bg-primary font-semibold text-primary-foreground'
            )}
          >
            {Number(day.slice(-2))}
          </span>
        </button>

        {figures !== undefined && (
          <div
            aria-hidden="true"
            className={cn(
              DAY_BOX_CLASS,
              'pointer-events-none border-transparent'
            )}
          >
            <span className={cn(DAY_NUMBER_CLASS, 'invisible')} />

            <DayMarkers figures={figures} />
          </div>
        )}
      </div>
    </td>
  );
};

const MonthGridSkeleton: FC = () => {
  const t = useTranslations('calendar');
  const weekdays = weekdaysOf(useFormat());

  return (
    <LoadingState label={t('loading')}>
      <div aria-hidden="true" className="grid grid-cols-7 gap-1">
        {SKELETON_WEEKS.flatMap((week) =>
          weekdays.map(({ short }) => (
            <Skeleton key={`${week}-${short}`} className="h-16 sm:h-24" />
          ))
        )}
      </div>
    </LoadingState>
  );
};

const Legend: FC = () => {
  const t = useTranslations('calendar.legend');

  return (
    <p
      aria-hidden="true"
      className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
    >
      <span className="flex items-center gap-1">
        <CircleAlert className="size-3 text-negative" />

        {t('overdue')}
      </span>

      <span className="flex items-center gap-1">
        <span className="mx-0.5 size-2 rounded-full bg-info" />

        {t('due')}
      </span>

      <span className="flex items-center gap-1">
        <Check className="size-3 text-positive" />

        {t('paid')}
      </span>
    </p>
  );
};

const DayBillRow: FC<Record<'expense', Expense> & Record<'href', string>> = ({
  expense,
  href
}) => {
  const t = useTranslations('calendar.day');
  const tFinances = useTranslations('finances');
  const { formatMoney } = useFormat();
  const {
    description,
    category,
    amount,
    outstandingAmount,
    settledAmount,
    currency,
    status
  } = expense;
  const isPartlySettled =
    isOpenExpense(expense) && isNonzeroDecimal(settledAmount);

  return (
    <li className="relative flex items-start justify-between gap-3 py-3">
      <div className="flex min-w-0 flex-col items-start gap-0.5">
        <RowLink href={href} scroll={false}>
          {description}
        </RowLink>

        <span className="text-xs text-muted-foreground">
          {t('meta', {
            origin: originLabelOf(expense, tFinances),
            category: tFinances(`categories.${category}`)
          })}
        </span>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="font-medium whitespace-nowrap tabular-nums">
          <Money value={amount} currency={currency} />
        </span>

        {isPartlySettled && (
          <span className="text-right text-xs text-muted-foreground">
            {t('outstanding', {
              amount: formatMoney(outstandingAmount, currency)
            })}
          </span>
        )}

        <ExpenseStatusBadge status={status} />
      </div>
    </li>
  );
};

const DayBills: FC<
  Record<'day', string> &
    Record<'figures', CalendarDayFigures | undefined> &
    Record<'isKnownEmpty', boolean> &
    Record<'billHref', (expenseId: string) => string>
> = ({ day, figures, isKnownEmpty, billHref }) => {
  const t = useTranslations('calendar.day');
  const {
    formatLongWeekdayCalendarDay,
    formatMoney,
    formatWeekdayCalendarDay
  } = useFormat();
  const headingId = useId();
  const [page, setPage] = useState(FIRST_PAGE);

  const {
    data,
    isError,
    isRefetchError,
    isFetching,
    isPlaceholderData,
    refetch
  } = useExpenses(
    {
      dueFrom: day,
      dueTo: day,
      sortBy: 'amount',
      sortOrder: 'desc',
      page,
      pageSize: DAY_PAGE_SIZE
    },
    !isKnownEmpty
  );

  const isLoading = !isKnownEmpty && data === undefined && !isError;
  const owed = figures?.totals.filter(({ outstanding }) =>
    isNonzeroDecimal(outstanding)
  );
  const description =
    owed === undefined
      ? undefined
      : owed.length === 0
        ? t('allPaid')
        : t('leftToPay', {
            amounts: owed
              .map(({ outstanding, currency }) =>
                formatMoney(outstanding, currency)
              )
              .join(LIST_SEPARATOR)
          });

  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <Card frame="open">
        <SectionHeader
          id={headingId}
          title={capitalizeFirst(formatWeekdayCalendarDay(day) ?? day)}
          description={description}
        />

        <CardContent
          aria-busy={isLoading || isPlaceholderData}
          className="space-y-3"
        >
          {isLoading && (
            <LoadingState label={t('loading')}>
              <div aria-hidden="true" className="space-y-3">
                <Skeleton className="h-10 w-full" />

                <Skeleton className="h-10 w-full" />
              </div>
            </LoadingState>
          )}

          {data === undefined && isError && (
            <ErrorState message={t('loadFailed')} onRetry={refetch} />
          )}

          {isRefetchError && (
            <StaleState isRetrying={isFetching} onRetry={refetch} />
          )}

          {(isKnownEmpty || data?.total === 0) && (
            <EmptyState message={t('empty')} />
          )}

          {data !== undefined && data.items.length > 0 && (
            <ul
              aria-label={t('list', {
                day: formatLongWeekdayCalendarDay(day) ?? day
              })}
              className={cn(
                'divide-y transition-opacity',
                isPlaceholderData && 'opacity-60'
              )}
            >
              {data.items.map((expense) => (
                <DayBillRow
                  key={expense.id}
                  expense={expense}
                  href={billHref(expense.id)}
                />
              ))}
            </ul>
          )}

          {data !== undefined && data.totalPages > 1 && (
            <div className="sm:flex sm:justify-end">
              <PageNavigation
                label={t('pages')}
                page={data.page}
                totalPages={data.totalPages}
                detail={t('count', { count: data.total })}
                onPageChange={setPage}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
};

export const CalendarView: FC = () => {
  const t = useTranslations('calendar');
  const format = useFormat();
  const weekdays = useMemo(() => weekdaysOf(format), [format]);
  const searchParams = useSearchParams();
  const today = useReferenceDay();
  const headingId = useId();
  const dayBillsRef = useRef<HTMLDivElement>(null);

  const currentMonth = calendarMonthOfDay(today) ?? today.slice(0, 7);
  const requestedMonth = searchParams.get(CALENDAR_PARAMS.Month);
  const month =
    requestedMonth !== null && isCalendarMonth(requestedMonth)
      ? requestedMonth
      : currentMonth;
  const requestedDay = searchParams.get(CALENDAR_PARAMS.Day);
  const selectedDay =
    requestedDay !== null &&
    isCalendarDay(requestedDay) &&
    calendarMonthOfDay(requestedDay) === month
      ? requestedDay
      : month === currentMonth
        ? today
        : null;
  const openBillId = searchParams.get(BILL_DETAIL_PARAM);

  const {
    data,
    isError,
    isRefetchError,
    isFetching,
    isPlaceholderData,
    refetch
  } = useFinanceCalendar({ month });

  const isLoading = data === undefined && !isError;
  const figuresByDay = useMemo(
    () => new Map(data?.days.map((figures) => [figures.date, figures])),
    [data]
  );
  const weeks = useMemo(() => weeksOf(month), [month]);

  const showMonth = (nextMonth: string | null) => {
    if (nextMonth === null) return;

    const params = new URLSearchParams(searchParams);

    if (nextMonth === currentMonth) params.delete(CALENDAR_PARAMS.Month);
    else params.set(CALENDAR_PARAMS.Month, nextMonth);

    params.delete(CALENDAR_PARAMS.Day);
    updateUrlQuery(params);
  };

  const selectDay = (day: string) => {
    const params = new URLSearchParams(searchParams);

    params.set(CALENDAR_PARAMS.Day, day);
    updateUrlQuery(params);

    if (
      typeof window !== 'undefined' &&
      !window.matchMedia('(min-width: 80rem)').matches
    )
      requestAnimationFrame(() => {
        dayBillsRef.current?.scrollIntoView?.({
          behavior: 'smooth',
          block: 'nearest'
        });
      });
  };

  const billHref = (expenseId: string) => {
    const params = new URLSearchParams(searchParams);

    params.set(BILL_DETAIL_PARAM, expenseId);

    return `?${params}`;
  };

  const closeBill = () => {
    const params = new URLSearchParams(searchParams);

    params.delete(BILL_DETAIL_PARAM);
    updateUrlQuery(params);
  };

  const rawMonthLabel = format.formatLongCalendarMonth(month) ?? month;
  const monthLabel = capitalizeFirst(rawMonthLabel);

  const monthNavigation = (
    <nav
      aria-label={t('months')}
      className={cn(
        'flex items-center gap-1',
        month !== currentMonth && 'max-sm:w-full max-sm:justify-end'
      )}
    >
      {month !== currentMonth && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => showMonth(currentMonth)}
        >
          {t('thisMonth')}
        </Button>
      )}

      <IconButton
        icon={ChevronLeft}
        variant="outline"
        size="icon"
        label={t('previousMonth')}
        onClick={() => showMonth(shiftCalendarMonth(month, -1))}
      />

      <IconButton
        icon={ChevronRight}
        variant="outline"
        size="icon"
        label={t('nextMonth')}
        onClick={() => showMonth(shiftCalendarMonth(month, 1))}
      />
    </nav>
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} description={t('description')} />

      <div className="grid gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <section aria-labelledby={headingId} className="min-w-0">
          <Card frame="open" className="@container">
            <SectionHeader
              id={headingId}
              title={monthLabel}
              action={monthNavigation}
            />

            <CardContent
              aria-busy={isLoading || isPlaceholderData}
              className="space-y-4"
            >
              {isLoading && <MonthGridSkeleton />}

              {data === undefined && isError && (
                <ErrorState message={t('loadFailed')} onRetry={refetch} />
              )}

              {isRefetchError && (
                <StaleState isRetrying={isFetching} onRetry={refetch} />
              )}

              {data !== undefined && (
                <>
                  <table
                    className={cn(
                      'w-full table-fixed border-separate border-spacing-0 transition-opacity',
                      isPlaceholderData && 'opacity-60'
                    )}
                  >
                    <caption className="sr-only">
                      {t('caption', { month: monthLabel })}
                    </caption>

                    <thead>
                      <tr>
                        {weekdays.map(({ narrow, short, long }) => (
                          <th
                            key={short}
                            scope="col"
                            abbr={long}
                            className="px-0.5 pb-2 text-center text-xs font-medium text-muted-foreground sm:px-2 sm:text-left"
                          >
                            <span aria-hidden="true" className="sm:hidden">
                              {narrow}
                            </span>

                            <span className="sr-only sm:not-sr-only">
                              {short}
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {weeks.map((week) => (
                        <tr key={week.find((day) => day !== null)}>
                          {week.map((day, weekday) =>
                            day === null ? (
                              <td
                                key={weekdays[weekday].short}
                                className="border-t"
                              />
                            ) : (
                              <DayCell
                                key={day}
                                day={day}
                                figures={figuresByDay.get(day)}
                                isSelected={day === selectedDay}
                                isToday={day === today}
                                onSelect={() => selectDay(day)}
                              />
                            )
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <Legend />

                  {data.days.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      {t('nothingDueInMonth', { month: rawMonthLabel })}
                    </p>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </section>

        <div ref={dayBillsRef} className="min-w-0">
          {selectedDay === null ? (
            <Card frame="open">
              <CardContent className="pt-4 sm:pt-5">
                <p className="text-sm text-muted-foreground">
                  {t('chooseDay')}
                </p>
              </CardContent>
            </Card>
          ) : (
            <DayBills
              key={selectedDay}
              day={selectedDay}
              figures={figuresByDay.get(selectedDay)}
              isKnownEmpty={
                data !== undefined && !figuresByDay.has(selectedDay)
              }
              billHref={billHref}
            />
          )}
        </div>
      </div>

      <DialogPresence>
        {openBillId !== null && (
          <BillDialogs
            key={openBillId}
            expenseId={openBillId}
            onClose={closeBill}
          />
        )}
      </DialogPresence>
    </div>
  );
};
