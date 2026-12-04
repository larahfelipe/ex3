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
  DEFAULT_CURRENCY
} from '@/common/constants';
import { capitalizeFirst } from '@/common/utils';
import { EmptyState, ErrorState, LoadingState } from '@/components/data-state';
import {
  HEADLINE_VALUE_CLASS,
  Metric,
  METRIC_ROW_CLASS,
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

export const sortStatementsForDisplay = (
  statements: ReadonlyArray<StatementSummary>,
  currentMonth: string
): Array<StatementSummary> => {
  const currentAndUpcoming = statements
    .filter((statement) => statement.month >= currentMonth)
    .toSorted(
      (left, right) =>
        left.month.localeCompare(right.month) ||
        left.currency.localeCompare(right.currency)
    );
  const past = statements
    .filter((statement) => statement.month < currentMonth)
    .toSorted(
      (left, right) =>
        right.month.localeCompare(left.month) ||
        left.currency.localeCompare(right.currency)
    );

  return [...currentAndUpcoming, ...past];
};

export const CardLimitHeader: FC<Record<'card', CreditCard>> = ({ card }) => {
  const t = useTranslations('finances.statements');

  if (!card.creditLimit) return null;

  const cardCurrency = card.currency ?? DEFAULT_CURRENCY;

  return (
    <dl className={cn(METRIC_ROW_CLASS, 'border-b pb-4')}>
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

      <dl className={METRIC_ROW_CLASS}>
        <Metric label={t('total')} valueClassName={HEADLINE_VALUE_CLASS}>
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
  onRetry,
  onSelectMonth,
  onPayStatement
}) => {
  const t = useTranslations('finances.statements');
  const tCategories = useTranslations('finances.categories');
  const { formatCalendarMonth } = useFormat();
  const displayCard = overview?.card ?? card;

  return (
    <Card>
      <SectionHeader
        id="card-statements-section"
        title={t('statementsFor', { card: card.name })}
        action={
          activeStatement &&
          activeStatement.openItemCount > 0 && (
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => onPayStatement(activeStatement)}
            >
              <CheckCircle2 size={16} aria-hidden="true" />

              {t('payStatement')}
            </Button>
          )
        }
      />

      <CardContent className="space-y-5">
        <CardLimitHeader card={displayCard} />

        {isPending && !overview && (
          <LoadingState label={t('loading')}>
            <Skeleton aria-hidden="true" className="h-40 w-full" />
          </LoadingState>
        )}

        {isError && !overview && (
          <ErrorState message={t('loadFailed')} onRetry={onRetry} />
        )}

        {overview && orderedStatements.length === 0 && (
          <EmptyState icon={CreditCardIcon} message={t('emptyStatements')} />
        )}

        {overview && orderedStatements.length > 0 && (
          <>
            <div className="flex flex-wrap gap-2">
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
                      'flex cursor-pointer flex-col items-start gap-1 rounded-lg border px-3 py-2 text-left text-xs transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus',
                      isCurrent
                        ? 'border-primary bg-primary/10'
                        : 'bg-background hover:bg-muted/50'
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{chipMonth}</span>

                      <span
                        className={cn(
                          'rounded-full border px-1.5 py-0.5 text-[0.6875rem] font-medium',
                          CARD_STATEMENT_STATUS_TONES[statement.status]
                        )}
                      >
                        {t(`statuses.${statement.status}`)}
                      </span>
                    </div>

                    <span className="font-medium tabular-nums">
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
              <TableCaption className="sr-only">{t('itemsTable')}</TableCaption>

              <TableHeader>
                <TableRow>
                  <TableHead>{t('columns.description')}</TableHead>

                  <TableHead>{t('columns.category')}</TableHead>

                  <TableHead>{t('columns.dueDate')}</TableHead>

                  <TableHead>{t('columns.status')}</TableHead>

                  <TableHead className="text-right">
                    {t('columns.amount')}
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {overview.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableRowHeader>
                      <Link
                        href={billDetailRoute(item.id)}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        <TruncatedText className="max-w-72 truncate">
                          {item.description}
                        </TruncatedText>
                      </Link>
                    </TableRowHeader>

                    <TableCell>{tCategories(item.category)}</TableCell>

                    <TableCell>
                      <CalendarDayText day={item.dueDate} />
                    </TableCell>

                    <TableCell>
                      <ExpenseStatusBadge status={item.status} />
                    </TableCell>

                    <TableCell className="text-right font-medium tabular-nums">
                      <Money value={item.amount} currency={item.currency} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
      </CardContent>
    </Card>
  );
};
