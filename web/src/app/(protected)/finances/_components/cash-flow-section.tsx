import { useId, type FC } from 'react';

import { useTranslations } from 'use-intl';

import type { GetCashFlowResponseData } from '@/app/api/v1/finances';
import { capitalizeFirst, signedValueTone, signOf } from '@/common/utils';
import { ErrorState, LoadingState } from '@/components/data-state';
import { EmberPlate } from '@/components/ember-plate';
import {
  HERO_VALUE_CLASS,
  Metric,
  METRIC_ROW_CLASS,
  Money,
  MoneyFigure,
  Percentage,
  PROMINENT_VALUE_CLASS,
  UnavailableValue
} from '@/components/financial';
import { InfoNote } from '@/components/info-note';
import { SectionHeader } from '@/components/section-header';
import {
  CardContent,
  SegmentedControl,
  SegmentedControlItem,
  Skeleton,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader
} from '@/components/ui';
import { useFormat } from '@/i18n/format';
import { isNonzeroDecimal } from '@/lib/decimal';
import { cn } from '@/lib/utils';

export const CASH_FLOW_HORIZONS = [6, 12] as const;

type CashFlowSectionProps = {
  months: number;
  onMonthsChange: (months: number) => void;
  cashFlow?: GetCashFlowResponseData;
  isPending: boolean;
  isError: boolean;
  onRetry: VoidFunction;
};

export const CashFlowTotals: FC<
  Record<'cashFlow', GetCashFlowResponseData>
> = ({ cashFlow }) => {
  const t = useTranslations('finances.income.cashFlow');

  return (
    <>
      <dl>
        <Metric
          label={t('netPlanned')}
          valueClassName={cn(
            HERO_VALUE_CLASS,
            signOf(cashFlow.totals.netPlanned) === 'negative' && 'text-negative'
          )}
        >
          <MoneyFigure
            value={cashFlow.totals.netPlanned}
            currency={cashFlow.currency}
          />
        </Metric>
      </dl>

      <dl className={cn(METRIC_ROW_CLASS, 'border-t pt-5')}>
        <Metric
          label={t('plannedIncome')}
          valueClassName={PROMINENT_VALUE_CLASS}
        >
          <Money
            value={cashFlow.totals.plannedIncome}
            currency={cashFlow.currency}
          />
        </Metric>

        <Metric
          label={t('receivedIncome')}
          valueClassName={PROMINENT_VALUE_CLASS}
        >
          <Money
            value={cashFlow.totals.receivedIncome}
            currency={cashFlow.currency}
          />
        </Metric>

        <Metric
          label={t('plannedExpenses')}
          valueClassName={PROMINENT_VALUE_CLASS}
        >
          <Money
            value={cashFlow.totals.plannedExpenses}
            currency={cashFlow.currency}
          />
        </Metric>

        <Metric
          label={t('paidExpenses')}
          valueClassName={PROMINENT_VALUE_CLASS}
        >
          <Money
            value={cashFlow.totals.paidExpenses}
            currency={cashFlow.currency}
          />
        </Metric>

        <Metric
          label={t('savingsRate')}
          info={t('savingsRateInfo')}
          valueClassName={PROMINENT_VALUE_CLASS}
        >
          {cashFlow.totals.savingsRate === null ? (
            <UnavailableValue />
          ) : (
            <Percentage value={cashFlow.totals.savingsRate} />
          )}
        </Metric>
      </dl>
    </>
  );
};

export const CashFlowTable: FC<Record<'cashFlow', GetCashFlowResponseData>> = ({
  cashFlow
}) => {
  const t = useTranslations('finances.income.cashFlow');
  const { formatCalendarMonth } = useFormat();
  const hasOverdueCarryIn =
    isNonzeroDecimal(cashFlow.overdueCarryIn.income) ||
    isNonzeroDecimal(cashFlow.overdueCarryIn.expenses);

  return (
    <>
      {cashFlow.startsFromZero && (
        <InfoNote>{t('startsFromZeroNote')}</InfoNote>
      )}

      <Table label={t('tableLabel')}>
        <TableCaption className="sr-only">{t('tableLabel')}</TableCaption>

        <TableHeader>
          <TableRow>
            <TableHead className="sticky left-0 z-10 bg-background">
              {t('columns.month')}
            </TableHead>

            <TableHead className="text-right whitespace-nowrap">
              {t('columns.plannedIncome')}
            </TableHead>

            <TableHead className="text-right whitespace-nowrap">
              {t('columns.receivedIncome')}
            </TableHead>

            <TableHead className="text-right whitespace-nowrap">
              {t('columns.plannedExpenses')}
            </TableHead>

            <TableHead className="text-right whitespace-nowrap">
              {t('columns.paidExpenses')}
            </TableHead>

            <TableHead className="text-right whitespace-nowrap">
              {t('columns.netPlanned')}
            </TableHead>

            <TableHead className="text-right whitespace-nowrap">
              {t('columns.netRealized')}
            </TableHead>

            <TableHead className="text-right whitespace-nowrap">
              {t('columns.savingsRate')}
            </TableHead>

            <TableHead className="text-right whitespace-nowrap">
              {t('columns.cumulative')}
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {hasOverdueCarryIn && (
            <TableRow className="bg-warning/5">
              <TableRowHeader className="sticky left-0 z-10 bg-[color-mix(in_srgb,var(--color-warning)_5%,var(--color-background))] font-medium whitespace-nowrap text-warning">
                {t('overdueRow')}
              </TableRowHeader>

              <TableCell className="text-right tabular-nums whitespace-nowrap">
                <Money
                  value={cashFlow.overdueCarryIn.income}
                  currency={cashFlow.currency}
                />
              </TableCell>

              <TableCell className="text-right tabular-nums whitespace-nowrap">
                <UnavailableValue />
              </TableCell>

              <TableCell className="text-right tabular-nums whitespace-nowrap">
                <Money
                  value={cashFlow.overdueCarryIn.expenses}
                  currency={cashFlow.currency}
                />
              </TableCell>

              <TableCell className="text-right tabular-nums whitespace-nowrap">
                <UnavailableValue />
              </TableCell>

              <TableCell
                className={cn(
                  'text-right font-medium tabular-nums whitespace-nowrap',
                  signedValueTone(cashFlow.overdueCarryIn.net)
                )}
              >
                <Money
                  value={cashFlow.overdueCarryIn.net}
                  currency={cashFlow.currency}
                />
              </TableCell>

              <TableCell className="text-right tabular-nums whitespace-nowrap">
                <UnavailableValue />
              </TableCell>

              <TableCell className="text-right tabular-nums whitespace-nowrap">
                <UnavailableValue />
              </TableCell>

              <TableCell
                className={cn(
                  'text-right font-medium tabular-nums whitespace-nowrap',
                  signedValueTone(cashFlow.overdueCarryIn.net)
                )}
              >
                <Money
                  value={cashFlow.overdueCarryIn.net}
                  currency={cashFlow.currency}
                />
              </TableCell>
            </TableRow>
          )}

          {cashFlow.months.map((row) => {
            const monthLabel = capitalizeFirst(
              formatCalendarMonth(row.month) ?? row.month
            );

            return (
              <TableRow key={row.month}>
                <TableRowHeader className="sticky left-0 z-10 bg-background whitespace-nowrap">
                  {monthLabel}
                </TableRowHeader>

                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  <Money
                    value={row.plannedIncome}
                    currency={cashFlow.currency}
                  />
                </TableCell>

                <TableCell className="text-right text-muted-foreground tabular-nums whitespace-nowrap">
                  <Money
                    value={row.receivedIncome}
                    currency={cashFlow.currency}
                  />
                </TableCell>

                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  <Money
                    value={row.plannedExpenses}
                    currency={cashFlow.currency}
                  />
                </TableCell>

                <TableCell className="text-right text-muted-foreground tabular-nums whitespace-nowrap">
                  <Money
                    value={row.paidExpenses}
                    currency={cashFlow.currency}
                  />
                </TableCell>

                <TableCell
                  className={cn(
                    'text-right font-medium tabular-nums whitespace-nowrap',
                    signedValueTone(row.netPlanned)
                  )}
                >
                  <Money value={row.netPlanned} currency={cashFlow.currency} />
                </TableCell>

                <TableCell
                  className={cn(
                    'text-right tabular-nums whitespace-nowrap',
                    signedValueTone(row.netRealized)
                  )}
                >
                  <Money value={row.netRealized} currency={cashFlow.currency} />
                </TableCell>

                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  {row.savingsRate === null ? (
                    <UnavailableValue />
                  ) : (
                    <Percentage value={row.savingsRate} />
                  )}
                </TableCell>

                <TableCell
                  className={cn(
                    'text-right font-medium tabular-nums whitespace-nowrap',
                    signedValueTone(row.cumulativeProjected)
                  )}
                >
                  <Money
                    value={row.cumulativeProjected}
                    currency={cashFlow.currency}
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </>
  );
};

export const CashFlowSection: FC<CashFlowSectionProps> = ({
  months,
  onMonthsChange,
  cashFlow,
  isPending,
  isError,
  onRetry
}) => {
  const t = useTranslations('finances.income.cashFlow');
  const headingId = useId();
  const horizonName = useId();

  return (
    <section aria-labelledby={headingId} className="min-w-0 space-y-6">
      <EmberPlate>
        <SectionHeader
          id={headingId}
          title={t('title')}
          description={t('description', { months })}
          action={
            <fieldset className="min-w-0">
              <legend className="sr-only">{t('horizonLabel')}</legend>

              <SegmentedControl>
                {CASH_FLOW_HORIZONS.map((horizon) => (
                  <SegmentedControlItem
                    key={horizon}
                    name={horizonName}
                    value={String(horizon)}
                    checked={months === horizon}
                    onChange={() => onMonthsChange(horizon)}
                  >
                    {t('horizonOption', { months: horizon })}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </fieldset>
          }
        />

        <CardContent aria-busy={isPending} className="space-y-5">
          {isPending && !cashFlow && (
            <LoadingState label={t('loading')}>
              <Skeleton aria-hidden="true" className="h-44 w-full" />
            </LoadingState>
          )}

          {isError && !cashFlow && (
            <ErrorState message={t('loadFailed')} onRetry={onRetry} />
          )}

          {cashFlow && <CashFlowTotals cashFlow={cashFlow} />}
        </CardContent>
      </EmberPlate>

      {cashFlow && <CashFlowTable cashFlow={cashFlow} />}
    </section>
  );
};
