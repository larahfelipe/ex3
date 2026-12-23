import type { FC } from 'react';

import Link from 'next/link';

import { CheckCircle2, CreditCard as CreditCardIcon } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type {
  CardStatementsOverview,
  CreditCard,
  StatementSummary
} from '@/app/api/v1/finances';
import {
  billDetailRoute,
  CARD_STATEMENT_STATUS_TONES,
  DEFAULT_CURRENCY,
  LIST_SEPARATOR
} from '@/common/constants';
import { capitalizeFirst } from '@/common/utils';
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
  Percentage,
  PROMINENT_VALUE_CLASS,
  UnavailableValue
} from '@/components/financial';
import { SectionHeader } from '@/components/section-header';
import {
  Button,
  Card,
  CardContent,
  Skeleton,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader,
  TruncatedText
} from '@/components/ui';
import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

import { CalendarDayText, ExpenseStatusBadge } from './finance-display';

const COLUMN_VISIBILITY = {
  category: 'max-lg:hidden',
  dueDate: 'max-md:hidden',
  status: 'max-sm:hidden'
} as const;

const byMonth =
  (direction: 1 | -1) => (left: StatementSummary, right: StatementSummary) =>
    direction * left.month.localeCompare(right.month) ||
    left.currency.localeCompare(right.currency);

export const sortStatementsForDisplay = (
  statements: ReadonlyArray<StatementSummary>,
  currentMonth: string
): Array<StatementSummary> => {
  const isSettledPast = (statement: StatementSummary) =>
    statement.month < currentMonth && statement.status === 'PAID';
  const owedAndUpcoming = statements
    .filter((statement) => !isSettledPast(statement))
    .toSorted(byMonth(1));
  const settledPast = statements.filter(isSettledPast).toSorted(byMonth(-1));

  return [...owedAndUpcoming, ...settledPast];
};

export const CardLimitHeader: FC<Record<'card', CreditCard>> = ({ card }) => {
  const t = useTranslations('finances.statements');

  if (!card.creditLimit) return null;

  const cardCurrency = card.currency ?? DEFAULT_CURRENCY;

  return (
    <dl className="grid grid-cols-2 gap-4 border-b pb-4 sm:grid-cols-4">
      <Metric label={t('creditLimit')}>
        <Money value={card.creditLimit} currency={cardCurrency} />
      </Metric>

      <Metric label={t('committedLimit')}>
        <Money value={card.committedLimit ?? '0'} currency={cardCurrency} />
      </Metric>

      <Metric label={t('availableLimit')}>
        <Money value={card.availableLimit ?? '0'} currency={cardCurrency} />
      </Metric>

      <Metric label={t('limitUtilization')}>
        {card.limitUsageRatio ? (
          <Percentage value={card.limitUsageRatio} />
        ) : (
          <UnavailableValue />
        )}
      </Metric>
    </dl>
  );
};

export const StatementDetails: FC<Record<'statement', StatementSummary>> = ({
  statement
}) => {
  const t = useTranslations('finances.statements');
  const { formatCalendarDay, formatLongCalendarMonth } = useFormat();
  const monthHeading = capitalizeFirst(
    formatLongCalendarMonth(statement.month) ?? statement.month
  );
  const closingLabel =
    formatCalendarDay(statement.closingDate) ?? statement.closingDate;
  const dueLabel = formatCalendarDay(statement.dueDate) ?? statement.dueDate;

  return (
    <div className="space-y-4 border-t pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{monthHeading}</h3>

        <span className="text-xs text-muted-foreground">
          {t('dates', { closing: closingLabel, due: dueLabel })}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Metric
          label={t('total')}
          className="col-span-2 sm:col-span-1"
          valueClassName={HEADLINE_VALUE_CLASS}
        >
          <Money value={statement.totalAmount} currency={statement.currency} />
        </Metric>

        <Metric label={t('paid')} valueClassName={PROMINENT_VALUE_CLASS}>
          <Money value={statement.paidAmount} currency={statement.currency} />
        </Metric>

        <Metric label={t('outstanding')} valueClassName={PROMINENT_VALUE_CLASS}>
          <Money
            value={statement.outstandingAmount}
            currency={statement.currency}
          />
        </Metric>
      </dl>
    </div>
  );
};

type CardStatementsPanelProps = {
  card: CreditCard;
  overview?: CardStatementsOverview;
  orderedStatements: ReadonlyArray<StatementSummary>;
  activeStatement?: StatementSummary;
  isPending: boolean;
  isError: boolean;
  isRefetchError?: boolean;
  isFetching?: boolean;
  isPlaceholderData?: boolean;
  onRetry: VoidFunction;
  onSelectMonth: (month: string) => void;
  onPayStatement: (statement: StatementSummary) => void;
};

export const CardStatementsPanel: FC<CardStatementsPanelProps> = ({
  card,
  overview,
  orderedStatements,
  activeStatement,
  isPending,
  isError,
  isRefetchError = false,
  isFetching = false,
  isPlaceholderData = false,
  onRetry,
  onSelectMonth,
  onPayStatement
}) => {
  const t = useTranslations('finances.statements');
  const tCategories = useTranslations('finances.categories');
  const { formatCalendarMonth } = useFormat();
  const displayCard = overview?.card ?? card;

  return (
    <section aria-labelledby="card-statements-section" className="min-w-0">
      <Card>
        <SectionHeader
          id="card-statements-section"
          title={t('statementsFor', { card: card.name })}
          action={
            activeStatement &&
            activeStatement.openItemCount > 0 && (
              <Button
                size="sm"
                className="gap-1.5 max-sm:w-full"
                onClick={() => onPayStatement(activeStatement)}
              >
                <CheckCircle2 size={16} aria-hidden="true" />

                {t('payStatement')}
              </Button>
            )
          }
        />

        <CardContent
          aria-busy={isPending || isPlaceholderData}
          className="space-y-5"
        >
          <CardLimitHeader card={displayCard} />

          {isPending && !overview && (
            <LoadingState label={t('loading')}>
              <Skeleton aria-hidden="true" className="h-40 w-full" />
            </LoadingState>
          )}

          {isError && !overview && (
            <ErrorState message={t('loadFailed')} onRetry={onRetry} />
          )}

          {isRefetchError && (
            <StaleState isRetrying={isFetching} onRetry={onRetry} />
          )}

          {overview && orderedStatements.length === 0 && (
            <EmptyState icon={CreditCardIcon} message={t('emptyStatements')} />
          )}

          {overview && orderedStatements.length > 0 && (
            <div
              className={cn(
                'space-y-5 transition-opacity',
                isPlaceholderData && 'opacity-60'
              )}
            >
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                {orderedStatements.map((statement) => {
                  const isCurrent =
                    statement.month ===
                    (activeStatement?.month ?? overview.selectedMonth);
                  const chipMonth = capitalizeFirst(
                    formatCalendarMonth(statement.month) ?? statement.month
                  );

                  return (
                    <button
                      key={`${statement.month}:${statement.currency}`}
                      type="button"
                      onClick={() => onSelectMonth(statement.month)}
                      aria-pressed={isCurrent}
                      className={cn(
                        'flex shrink-0 cursor-pointer flex-col items-start gap-1 rounded-lg border px-3 py-2 text-left text-xs transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus',
                        isCurrent
                          ? 'border-primary bg-primary/10'
                          : 'bg-background hover:bg-muted/50'
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-semibold whitespace-nowrap">
                          {chipMonth}
                        </span>

                        <span
                          className={cn(
                            'rounded-full border px-1.5 py-0.5 text-[0.6875rem] font-medium whitespace-nowrap',
                            CARD_STATEMENT_STATUS_TONES[statement.status],
                            // Opaque over the chip's own background, so the selected chip's tint doesn't add to the badge's and drop its text below AA contrast.
                            'bg-[color-mix(in_srgb,currentColor_10%,var(--color-background))]'
                          )}
                        >
                          {t(`statuses.${statement.status}`)}
                        </span>
                      </div>

                      <span className="font-medium whitespace-nowrap tabular-nums">
                        <Money
                          value={statement.totalAmount}
                          currency={statement.currency}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeStatement && (
                <StatementDetails statement={activeStatement} />
              )}

              <Table label={t('itemsTable')}>
                <TableCaption className="sr-only">
                  {t('itemsTable')}
                </TableCaption>

                <TableHeader>
                  <TableRow>
                    <TableHead>{t('columns.description')}</TableHead>

                    <TableHead className={COLUMN_VISIBILITY.category}>
                      {t('columns.category')}
                    </TableHead>

                    <TableHead className={COLUMN_VISIBILITY.dueDate}>
                      {t('columns.dueDate')}
                    </TableHead>

                    <TableHead className={COLUMN_VISIBILITY.status}>
                      {t('columns.status')}
                    </TableHead>

                    <TableHead className="text-right">
                      {t('columns.amount')}
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {overview.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableRowHeader className="py-3">
                        <div className="flex min-w-0 flex-col items-start gap-0.5">
                          <Link
                            href={billDetailRoute(item.id)}
                            className="max-w-full rounded-sm font-medium underline-offset-4 ring-offset-background hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
                          >
                            <TruncatedText className="max-sm:line-clamp-2 max-sm:wrap-anywhere sm:max-w-72 sm:truncate">
                              {item.description}
                            </TruncatedText>
                          </Link>

                          <span className="text-xs text-muted-foreground lg:hidden">
                            {tCategories(item.category)}

                            <span className="md:hidden">
                              {LIST_SEPARATOR}

                              <CalendarDayText day={item.dueDate} />
                            </span>
                          </span>

                          <ExpenseStatusBadge
                            status={item.status}
                            className="mt-1 sm:hidden"
                          />
                        </div>
                      </TableRowHeader>

                      <TableCell className={COLUMN_VISIBILITY.category}>
                        {tCategories(item.category)}
                      </TableCell>

                      <TableCell
                        className={cn(
                          'whitespace-nowrap',
                          COLUMN_VISIBILITY.dueDate
                        )}
                      >
                        <CalendarDayText day={item.dueDate} />
                      </TableCell>

                      <TableCell className={COLUMN_VISIBILITY.status}>
                        <ExpenseStatusBadge status={item.status} />
                      </TableCell>

                      <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
                        <Money value={item.amount} currency={item.currency} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
};
