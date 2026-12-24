import type { FC } from 'react';

import { useTranslations } from 'use-intl';

import type { Expense } from '@/app/api/v1/finances';
import { LIST_SEPARATOR } from '@/common/constants';
import { Money } from '@/components/financial';
import { Button, TableCell, TableRow, TableRowHeader } from '@/components/ui';
import { useFormat } from '@/i18n/format';
import { isNonzeroDecimal } from '@/lib/decimal';
import { cn } from '@/lib/utils';

import { CardLabel } from './credit-card-display';
import {
  CalendarDayText,
  dueDistanceOf,
  ExpenseStatusBadge,
  isOpenExpense,
  originLabelOf,
  RowLink
} from './finance-display';

export const COLUMN_VISIBILITY = {
  due: 'max-md:hidden',
  status: 'max-sm:hidden',
  pay: 'max-sm:hidden'
} as const;

const BillAmount: FC<Record<'expense', Expense>> = ({ expense }) => {
  const t = useTranslations('bills');
  const { formatMoney } = useFormat();
  const { amount, outstandingAmount, settledAmount, currency } = expense;
  const isPartlySettled =
    isOpenExpense(expense) && isNonzeroDecimal(settledAmount);

  return (
    <div className="flex flex-col items-end gap-0.5">
      <span
        className={cn(
          'font-medium whitespace-nowrap',
          expense.status === 'CANCELLED' && 'line-through'
        )}
      >
        <Money value={amount} currency={currency} />
      </span>

      {isPartlySettled && (
        <span className="text-right text-xs text-muted-foreground">
          {t('outstanding', {
            amount: formatMoney(outstandingAmount, currency)
          })}
        </span>
      )}
    </div>
  );
};

export const BillRow: FC<
  Record<'expense', Expense> &
    Record<'href', string> &
    Record<'today', string> &
    Record<'onPay', (expense: Expense) => void>
> = ({ expense, href, today, onPay }) => {
  const t = useTranslations('bills');
  const tFinances = useTranslations('finances');
  const { description, category, dueDate, status } = expense;
  const isOpen = isOpenExpense(expense);
  const dueDistance = isOpen ? dueDistanceOf(dueDate, today, tFinances) : null;

  const payButton = (className?: string) => (
    <Button
      variant="outline"
      size="xs"
      aria-label={t('payBill', { description })}
      className={className}
      onClick={() => onPay(expense)}
    >
      {t('pay')}
    </Button>
  );

  return (
    <TableRow className={cn(status === 'CANCELLED' && 'text-muted-foreground')}>
      <TableRowHeader className="relative py-3">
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

          {expense.creditCard !== null && (
            <CardLabel
              card={expense.creditCard}
              className="self-stretch text-xs text-muted-foreground contain-inline-size"
            />
          )}

          <span className="text-xs text-muted-foreground md:hidden">
            {t.rich('dueOn', { day: () => <CalendarDayText day={dueDate} /> })}

            {dueDistance !== null && (
              <span
                className={cn(
                  status === 'OVERDUE'
                    ? 'text-negative'
                    : 'text-muted-foreground'
                )}
              >
                {LIST_SEPARATOR}

                {dueDistance}
              </span>
            )}
          </span>

          <ExpenseStatusBadge status={status} className="mt-1 sm:hidden" />
        </div>
      </TableRowHeader>

      <TableCell className={cn('whitespace-nowrap', COLUMN_VISIBILITY.due)}>
        <div className="flex flex-col gap-0.5">
          <CalendarDayText day={dueDate} />

          {dueDistance !== null && (
            <span
              className={cn(
                'text-xs',
                status === 'OVERDUE' ? 'text-negative' : 'text-muted-foreground'
              )}
            >
              {dueDistance}
            </span>
          )}
        </div>
      </TableCell>

      <TableCell className="text-right tabular-nums">
        <BillAmount expense={expense} />

        {isOpen && payButton('mt-2 sm:hidden')}
      </TableCell>

      <TableCell className={cn('text-right', COLUMN_VISIBILITY.status)}>
        <ExpenseStatusBadge status={status} />
      </TableCell>

      <TableCell className={cn('w-0 text-right', COLUMN_VISIBILITY.pay)}>
        {isOpen && payButton()}
      </TableCell>
    </TableRow>
  );
};
