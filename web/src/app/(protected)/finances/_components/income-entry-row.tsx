import type { FC } from 'react';

import {
  Ban,
  CheckCircle2,
  MoreHorizontal,
  Pencil,
  ReceiptText,
  Trash2
} from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { IncomeEntry } from '@/app/api/v1/finances';
import { INCOME_STATUS_TONES } from '@/common/constants';
import { Money } from '@/components/financial';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  TableCell,
  TableRow,
  TableRowHeader,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TruncatedText
} from '@/components/ui';
import { useFormat } from '@/i18n/format';
import { isNonzeroDecimal } from '@/lib/decimal';
import { cn } from '@/lib/utils';

import { CalendarDayText } from './finance-display';

export type IncomeRowActionKind =
  'receive-income' | 'edit-income' | 'cancel-income' | 'delete-income';

export const INCOME_COLUMN_VISIBILITY = {
  category: 'max-lg:hidden',
  expectedDate: 'max-md:hidden',
  status: 'max-sm:hidden',
  actions: 'max-sm:hidden'
} as const;

export const incomeRowActionsOf = (
  income: Pick<IncomeEntry, 'recurringIncomeId' | 'receivedAmount' | 'status'>
) => {
  const hasReceived = isNonzeroDecimal(income.receivedAmount);
  const isRecurring = income.recurringIncomeId !== null;
  const isOpen = income.status === 'EXPECTED' || income.status === 'OVERDUE';

  return {
    canReceive: isOpen,
    canViewReceipts: hasReceived,
    canCancelOccurrence:
      isRecurring && !hasReceived && income.status !== 'CANCELLED',
    canDelete: !isRecurring && !hasReceived
  };
};

const partialPercentOf = (received: string, total: string) =>
  Number(total) > 0
    ? Math.max(
        0,
        Math.min(100, Math.round((Number(received) / Number(total)) * 100))
      )
    : 0;

export const IncomeEntryRow: FC<{
  income: IncomeEntry;
  onAction: (kind: IncomeRowActionKind, income: IncomeEntry) => void;
}> = ({ income, onAction }) => {
  const t = useTranslations('finances.income');
  const tActions = useTranslations('common.actions');
  const { formatMoney } = useFormat();
  const actions = incomeRowActionsOf(income);
  const isPartial =
    isNonzeroDecimal(income.receivedAmount) && income.status !== 'RECEIVED';
  const progress = isPartial
    ? partialPercentOf(income.receivedAmount, income.amount)
    : 0;
  const partialText = isPartial
    ? t('entries.partialProgress', {
        received: formatMoney(income.receivedAmount, income.currency),
        total: formatMoney(income.amount, income.currency),
        remaining: formatMoney(income.outstandingAmount, income.currency)
      })
    : null;

  const renderStatusBadge = (className?: string) => (
    <span
      className={cn(
        'inline-flex rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        INCOME_STATUS_TONES[income.status],
        className
      )}
    >
      {t(`statuses.${income.status}`)}
    </span>
  );

  const renderDesktopActions = () => (
    <div className="flex justify-end gap-0.5">
      {actions.canReceive && (
        <IconButton
          icon={CheckCircle2}
          label={t('entries.receive')}
          onClick={() => onAction('receive-income', income)}
        />
      )}

      {actions.canViewReceipts && (
        <IconButton
          icon={ReceiptText}
          label={t('entries.receipts')}
          onClick={() => onAction('receive-income', income)}
        />
      )}

      <IconButton
        icon={Pencil}
        label={tActions('edit')}
        onClick={() => onAction('edit-income', income)}
      />

      {actions.canCancelOccurrence && (
        <IconButton
          icon={Ban}
          label={t('entries.cancelOccurrence')}
          onClick={() => onAction('cancel-income', income)}
        />
      )}

      {actions.canDelete && (
        <IconButton
          icon={Trash2}
          variant="ghost-destructive"
          label={tActions('delete')}
          onClick={() => onAction('delete-income', income)}
        />
      )}
    </div>
  );

  const renderMobileActions = () => (
    <div className="mt-1.5 flex items-center justify-end gap-0.5 sm:hidden">
      {actions.canReceive && (
        <IconButton
          icon={CheckCircle2}
          label={t('entries.receive')}
          onClick={() => onAction('receive-income', income)}
        />
      )}

      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t('entries.columns.actions')}
              >
                <MoreHorizontal size={16} aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>

          <TooltipContent>{t('entries.columns.actions')}</TooltipContent>
        </Tooltip>

        <DropdownMenuContent align="end">
          {actions.canViewReceipts && (
            <DropdownMenuItem
              onSelect={() => onAction('receive-income', income)}
            >
              <ReceiptText size={16} aria-hidden="true" className="mr-2" />

              {t('entries.receipts')}
            </DropdownMenuItem>
          )}

          <DropdownMenuItem onSelect={() => onAction('edit-income', income)}>
            <Pencil size={16} aria-hidden="true" className="mr-2" />

            {tActions('edit')}
          </DropdownMenuItem>

          {actions.canCancelOccurrence && (
            <DropdownMenuItem
              onSelect={() => onAction('cancel-income', income)}
            >
              <Ban size={16} aria-hidden="true" className="mr-2" />

              {t('entries.cancelOccurrence')}
            </DropdownMenuItem>
          )}

          {actions.canDelete && (
            <>
              <DropdownMenuSeparator />

              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onSelect={() => onAction('delete-income', income)}
              >
                <Trash2 size={16} aria-hidden="true" className="mr-2" />

                {tActions('delete')}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <TableRow>
      <TableRowHeader className="py-3">
        <div className="flex min-w-0 flex-col gap-1">
          <TruncatedText className="font-medium wrap-anywhere sm:max-w-44 sm:truncate md:max-w-64">
            {income.description}
          </TruncatedText>

          <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground lg:hidden">
            <span>{t(`categories.${income.category}`)}</span>

            <span aria-hidden="true" className="md:hidden">
              ·
            </span>

            <span className="whitespace-nowrap md:hidden">
              <CalendarDayText day={income.expectedDate} />
            </span>
          </div>

          {partialText !== null && (
            <div className="w-full max-w-72 space-y-1">
              <div
                role="progressbar"
                aria-label={t('entries.partialProgressLabel')}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
                aria-valuetext={partialText}
                className="h-1.5 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-positive transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <p className="text-xs text-muted-foreground tabular-nums">
                {partialText}
              </p>
            </div>
          )}

          {renderStatusBadge('mt-1 self-start sm:hidden')}
        </div>
      </TableRowHeader>

      <TableCell className={INCOME_COLUMN_VISIBILITY.category}>
        {t(`categories.${income.category}`)}
      </TableCell>

      <TableCell
        className={cn(
          'whitespace-nowrap',
          INCOME_COLUMN_VISIBILITY.expectedDate
        )}
      >
        <CalendarDayText day={income.expectedDate} />
      </TableCell>

      <TableCell className={INCOME_COLUMN_VISIBILITY.status}>
        {renderStatusBadge()}
      </TableCell>

      <TableCell className="text-right tabular-nums">
        <span className="font-medium whitespace-nowrap">
          <Money value={income.amount} currency={income.currency} />
        </span>

        {renderMobileActions()}
      </TableCell>

      <TableCell className={cn('text-right', INCOME_COLUMN_VISIBILITY.actions)}>
        {renderDesktopActions()}
      </TableCell>
    </TableRow>
  );
};
