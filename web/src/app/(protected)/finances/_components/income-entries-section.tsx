import { useId, type FC } from 'react';

import { Wallet, X } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type {
  GetIncomesResponseData,
  IncomeEntry,
  IncomeStatusFilter
} from '@/app/api/v1/finances';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  NoResultsState
} from '@/components/data-state';
import { DatePicker } from '@/components/date-picker';
import { PageNavigation } from '@/components/page-navigation';
import { SectionHeader } from '@/components/section-header';
import {
  Button,
  Card,
  CardContent,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCaption,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui';
import { cn } from '@/lib/utils';

import {
  INCOME_COLUMN_VISIBILITY,
  IncomeEntryRow,
  incomeRowActionsOf,
  type IncomeRowActionKind
} from './income-entry-row';

export { incomeRowActionsOf, type IncomeRowActionKind };

export const INCOME_STATUS_FILTERS: ReadonlyArray<IncomeStatusFilter> = [
  'OPEN',
  'EXPECTED',
  'OVERDUE',
  'RECEIVED',
  'CANCELLED'
];

export const ALL_STATUSES_VALUE = '__all__';

const ACTIVE_FILTER_CLASS =
  'border-primary/50 bg-primary/5 text-foreground hover:border-primary/70';

const INCOME_COLUMNS: ReadonlyArray<{
  key:
    | 'description'
    | 'category'
    | 'expectedDate'
    | 'status'
    | 'amount'
    | 'actions';
  right?: boolean;
  visibility?: string;
}> = [
  { key: 'description' },
  { key: 'category', visibility: INCOME_COLUMN_VISIBILITY.category },
  { key: 'expectedDate', visibility: INCOME_COLUMN_VISIBILITY.expectedDate },
  { key: 'status', visibility: INCOME_COLUMN_VISIBILITY.status },
  { key: 'amount', right: true },
  { key: 'actions', right: true, visibility: INCOME_COLUMN_VISIBILITY.actions }
];

export type IncomePeriodFilter = {
  from: string;
  to: string;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  onClear: VoidFunction;
};

export const IncomeEntriesSection: FC<{
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  period: IncomePeriodFilter;
  data?: GetIncomesResponseData;
  isPending: boolean;
  isError: boolean;
  isPlaceholderData: boolean;
  onRetry: VoidFunction;
  onPageChange: (page: number) => void;
  onAddIncome: VoidFunction;
  onAction: (kind: IncomeRowActionKind, income: IncomeEntry) => void;
}> = ({
  statusFilter,
  onStatusFilterChange,
  period,
  data,
  isPending,
  isError,
  isPlaceholderData,
  onRetry,
  onPageChange,
  onAddIncome,
  onAction
}) => {
  const t = useTranslations('finances.income');
  const statusId = useId();
  const fromId = useId();
  const toId = useId();

  const hasFilters =
    statusFilter !== ALL_STATUSES_VALUE ||
    period.from !== '' ||
    period.to !== '';

  const clearAllFilters = () => {
    onStatusFilterChange(ALL_STATUSES_VALUE);
    period.onClear();
  };

  return (
    <section aria-labelledby="income-entries" className="min-w-0">
      <Card>
        <SectionHeader id="income-entries" title={t('entries.title')} />

        <CardContent
          aria-busy={isPending || isPlaceholderData}
          className="space-y-4"
        >
          <div
            role="search"
            aria-label={t('entries.filter')}
            className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end"
          >
            <div className="col-span-2 min-w-0 space-y-1 sm:col-span-1">
              <Label
                htmlFor={statusId}
                className="text-xs text-muted-foreground"
              >
                {t('entries.status')}
              </Label>

              <Select value={statusFilter} onValueChange={onStatusFilterChange}>
                <SelectTrigger
                  id={statusId}
                  className={cn(
                    'h-(--control-height) w-full min-w-36 sm:w-auto',
                    statusFilter !== ALL_STATUSES_VALUE && ACTIVE_FILTER_CLASS
                  )}
                >
                  <SelectValue />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value={ALL_STATUSES_VALUE}>
                    {t('entries.allStatuses')}
                  </SelectItem>

                  {INCOME_STATUS_FILTERS.map((status) => (
                    <SelectItem key={status} value={status}>
                      {t(`statusFilters.${status}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="min-w-0 space-y-1 [&_button]:h-(--control-height)">
              <Label htmlFor={fromId} className="text-xs text-muted-foreground">
                {t('entries.expectedFrom')}
              </Label>

              <DatePicker
                id={fromId}
                value={period.from}
                max={period.to || undefined}
                onValueChange={period.onFromChange}
              />
            </div>

            <div className="min-w-0 space-y-1 [&_button]:h-(--control-height)">
              <Label htmlFor={toId} className="text-xs text-muted-foreground">
                {t('entries.expectedTo')}
              </Label>

              <DatePicker
                id={toId}
                value={period.to}
                min={period.from || undefined}
                onValueChange={period.onToChange}
              />
            </div>

            {(period.from !== '' || period.to !== '') && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="gap-1.5 text-muted-foreground max-sm:col-span-2 max-sm:justify-self-start"
                onClick={period.onClear}
              >
                <X size={14} aria-hidden="true" />

                {t('entries.clearPeriod')}
              </Button>
            )}
          </div>

          {isPending && !data && (
            <LoadingState label={t('entries.loading')}>
              <Skeleton aria-hidden="true" className="h-36 w-full" />
            </LoadingState>
          )}

          {isError && !data && (
            <ErrorState message={t('entries.loadFailed')} onRetry={onRetry} />
          )}

          {data?.total === 0 &&
            (hasFilters ? (
              <NoResultsState
                message={t('entries.noResults')}
                onClear={clearAllFilters}
              />
            ) : (
              <EmptyState
                icon={Wallet}
                message={t('entries.empty')}
                action={{ label: t('addIncome'), onSelect: onAddIncome }}
              />
            ))}

          {data !== undefined && data.total > 0 && data.items.length === 0 && (
            <EmptyState
              message={t('entries.emptyPage', { page: data.page })}
              action={{
                label: t('entries.goToPage', { page: data.totalPages }),
                onSelect: () => onPageChange(data.totalPages)
              }}
            />
          )}

          {data !== undefined && data.items.length > 0 && (
            <Table
              label={t('entries.title')}
              className={cn(
                'transition-opacity',
                isPlaceholderData && 'opacity-60'
              )}
            >
              <TableCaption className="sr-only">
                {t('entries.title')}
              </TableCaption>

              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {INCOME_COLUMNS.map(({ key, right, visibility }) => (
                    <TableHead
                      key={key}
                      className={cn(right && 'text-right', visibility)}
                    >
                      {t(`entries.columns.${key}`)}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>

              <TableBody>
                {data.items.map((income) => (
                  <IncomeEntryRow
                    key={income.id}
                    income={income}
                    onAction={onAction}
                  />
                ))}
              </TableBody>
            </Table>
          )}

          {data !== undefined && data.total > 0 && (
            <div className="sm:flex sm:justify-end">
              <PageNavigation
                label={t('entries.pages')}
                page={data.page}
                totalPages={data.totalPages}
                detail={t('entries.count', { total: data.total })}
                onPageChange={onPageChange}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
};
