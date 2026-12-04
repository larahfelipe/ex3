import type { FC } from 'react';

import { Pencil, Repeat, StopCircle, Trash2 } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type {
  GetRecurringIncomesResponseData,
  RecurringIncome
} from '@/app/api/v1/finances';
import { RECURRING_EXPENSE_STATUS_TONES } from '@/common/constants';
import { EmptyState, ErrorState, LoadingState } from '@/components/data-state';
import { Money, UnavailableValue } from '@/components/financial';
import { PageNavigation } from '@/components/page-navigation';
import { SectionHeader } from '@/components/section-header';
import {
  Card,
  CardContent,
  IconButton,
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
import { cn } from '@/lib/utils';

import { CalendarDayText } from './finance-display';

type RecurringIncomesSectionProps = {
  data?: GetRecurringIncomesResponseData;
  isPending: boolean;
  isError: boolean;
  isPlaceholderData: boolean;
  onRetry: VoidFunction;
  onPageChange: (page: number) => void;
  onAdd: VoidFunction;
  onEdit: (series: RecurringIncome) => void;
  onStop: (series: RecurringIncome) => void;
  onDelete: (series: RecurringIncome) => void;
};

export const RecurringIncomesSection: FC<RecurringIncomesSectionProps> = ({
  data,
  isPending,
  isError,
  isPlaceholderData,
  onRetry,
  onPageChange,
  onAdd,
  onEdit,
  onStop,
  onDelete
}) => {
  const t = useTranslations('finances.income');
  const tFrequencies = useTranslations('finances.frequencies');
  const tSeriesStatuses = useTranslations('finances.seriesStatuses');
  const tActions = useTranslations('common.actions');

  const recurringSeries = data?.items ?? [];

  return (
    <Card>
      <SectionHeader
        id="recurring-incomes"
        title={t('recurring.title')}
        description={t('recurring.description')}
      />

      <CardContent
        aria-busy={isPending || isPlaceholderData}
        className="space-y-4"
      >
        {isPending && !data && (
          <LoadingState label={t('recurring.loading')}>
            <Skeleton aria-hidden="true" className="h-28 w-full" />
          </LoadingState>
        )}

        {isError && !data && (
          <ErrorState message={t('recurring.loadFailed')} onRetry={onRetry} />
        )}

        {data !== undefined && data.total === 0 && (
          <EmptyState
            icon={Repeat}
            message={t('recurring.empty')}
            action={{ label: t('addRecurring'), onSelect: onAdd }}
          />
        )}

        {data !== undefined &&
          data.total > 0 &&
          recurringSeries.length === 0 && (
            <EmptyState
              message={t('recurring.emptyPage', { page: data.page })}
              action={{
                label: t('recurring.goToPage', { page: data.totalPages }),
                onSelect: () => onPageChange(data.totalPages)
              }}
            />
          )}

        {recurringSeries.length > 0 && (
          <Table
            label={t('recurring.title')}
            className={cn(
              'transition-opacity',
              isPlaceholderData && 'opacity-60'
            )}
          >
            <TableCaption className="sr-only">
              {t('recurring.title')}
            </TableCaption>

            <TableHeader>
              <TableRow>
                <TableHead>{t('entries.columns.description')}</TableHead>

                <TableHead>{t('recurring.columns.frequency')}</TableHead>

                <TableHead>{t('recurring.columns.nextDate')}</TableHead>

                <TableHead>{t('entries.columns.status')}</TableHead>

                <TableHead className="text-right">
                  {t('recurring.columns.monthlyEquivalent')}
                </TableHead>

                <TableHead className="text-right">
                  {t('entries.columns.actions')}
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {recurringSeries.map((series) => (
                <TableRow key={series.id}>
                  <TableRowHeader>
                    <div className="flex flex-col">
                      <TruncatedText className="max-w-64 truncate font-medium">
                        {series.description}
                      </TruncatedText>

                      <span className="text-xs text-muted-foreground">
                        {t(`categories.${series.category}`)}
                      </span>
                    </div>
                  </TableRowHeader>

                  <TableCell>{tFrequencies(series.frequency)}</TableCell>

                  <TableCell>
                    {series.nextExpectedDate ? (
                      <CalendarDayText day={series.nextExpectedDate} />
                    ) : (
                      <UnavailableValue />
                    )}
                  </TableCell>

                  <TableCell>
                    <span
                      className={cn(
                        'inline-flex rounded-full border px-2 py-0.5 text-xs font-medium',
                        RECURRING_EXPENSE_STATUS_TONES[series.status]
                      )}
                    >
                      {tSeriesStatuses(series.status)}
                    </span>
                  </TableCell>

                  <TableCell className="text-right font-medium tabular-nums">
                    <Money
                      value={series.monthlyEquivalent}
                      currency={series.currency}
                    />
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="flex justify-end gap-0.5">
                      {series.status === 'ACTIVE' && (
                        <>
                          <IconButton
                            icon={Pencil}
                            label={tActions('edit')}
                            onClick={() => onEdit(series)}
                          />

                          <IconButton
                            icon={StopCircle}
                            label={t('recurring.stop')}
                            onClick={() => onStop(series)}
                          />
                        </>
                      )}

                      <IconButton
                        icon={Trash2}
                        variant="ghost-destructive"
                        label={tActions('delete')}
                        onClick={() => onDelete(series)}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {data !== undefined && data.total > 0 && (
          <div className="flex justify-end">
            <PageNavigation
              label={t('recurring.pages')}
              page={data.page}
              totalPages={data.totalPages}
              detail={t('recurring.count', { total: data.total })}
              onPageChange={onPageChange}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
};
