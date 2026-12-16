import type { FC } from 'react';

import {
  MoreHorizontal,
  Pencil,
  Repeat,
  StopCircle,
  Trash2
} from 'lucide-react';
import { useTranslations } from 'use-intl';

import type {
  GetRecurringIncomesResponseData,
  RecurringIncome
} from '@/app/api/v1/finances';
import { EmptyState, ErrorState, LoadingState } from '@/components/data-state';
import { Money, UnavailableValue } from '@/components/financial';
import { PageNavigation } from '@/components/page-navigation';
import { SectionHeader } from '@/components/section-header';
import {
  Button,
  Card,
  CardContent,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TruncatedText
} from '@/components/ui';
import { cn } from '@/lib/utils';

import { CalendarDayText, SeriesStatusBadge } from './finance-display';

const RECURRING_COLUMN_VISIBILITY = {
  frequency: 'max-lg:hidden',
  nextDate: 'max-md:hidden',
  status: 'max-sm:hidden',
  actions: 'max-sm:hidden'
} as const;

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
  const tActions = useTranslations('common.actions');

  const recurringSeries = data?.items ?? [];

  return (
    <section aria-labelledby="recurring-incomes" className="min-w-0">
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
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t('entries.columns.description')}</TableHead>

                  <TableHead className={RECURRING_COLUMN_VISIBILITY.frequency}>
                    {t('recurring.columns.frequency')}
                  </TableHead>

                  <TableHead className={RECURRING_COLUMN_VISIBILITY.nextDate}>
                    {t('recurring.columns.nextDate')}
                  </TableHead>

                  <TableHead className={RECURRING_COLUMN_VISIBILITY.status}>
                    {t('entries.columns.status')}
                  </TableHead>

                  <TableHead className="text-right">
                    {t('recurring.columns.monthlyEquivalent')}
                  </TableHead>

                  <TableHead
                    className={cn(
                      'text-right',
                      RECURRING_COLUMN_VISIBILITY.actions
                    )}
                  >
                    {t('entries.columns.actions')}
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {recurringSeries.map((series) => (
                  <TableRow key={series.id}>
                    <TableRowHeader className="py-3">
                      <div className="flex min-w-0 flex-col gap-1">
                        <TruncatedText className="font-medium wrap-anywhere sm:max-w-44 sm:truncate md:max-w-64">
                          {series.description}
                        </TruncatedText>

                        <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                          <span>{t(`categories.${series.category}`)}</span>

                          <span aria-hidden="true" className="lg:hidden">
                            ·
                          </span>

                          <span className="lg:hidden">
                            {tFrequencies(series.frequency)}
                          </span>

                          {series.nextExpectedDate && (
                            <>
                              <span aria-hidden="true" className="md:hidden">
                                ·
                              </span>

                              <span className="whitespace-nowrap md:hidden">
                                <CalendarDayText
                                  day={series.nextExpectedDate}
                                />
                              </span>
                            </>
                          )}
                        </div>

                        <SeriesStatusBadge
                          status={series.status}
                          className="mt-1 self-start sm:hidden"
                        />
                      </div>
                    </TableRowHeader>

                    <TableCell
                      className={RECURRING_COLUMN_VISIBILITY.frequency}
                    >
                      {tFrequencies(series.frequency)}
                    </TableCell>

                    <TableCell
                      className={cn(
                        'whitespace-nowrap',
                        RECURRING_COLUMN_VISIBILITY.nextDate
                      )}
                    >
                      {series.nextExpectedDate ? (
                        <CalendarDayText day={series.nextExpectedDate} />
                      ) : (
                        <UnavailableValue />
                      )}
                    </TableCell>

                    <TableCell className={RECURRING_COLUMN_VISIBILITY.status}>
                      <SeriesStatusBadge status={series.status} />
                    </TableCell>

                    <TableCell className="text-right tabular-nums">
                      <span className="font-medium whitespace-nowrap">
                        <Money
                          value={series.monthlyEquivalent}
                          currency={series.currency}
                        />
                      </span>

                      <div className="mt-1.5 flex justify-end sm:hidden">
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
                                  <MoreHorizontal
                                    size={16}
                                    aria-hidden="true"
                                  />
                                </Button>
                              </DropdownMenuTrigger>
                            </TooltipTrigger>

                            <TooltipContent>
                              {t('entries.columns.actions')}
                            </TooltipContent>
                          </Tooltip>

                          <DropdownMenuContent align="end">
                            {series.status === 'ACTIVE' && (
                              <>
                                <DropdownMenuItem
                                  onSelect={() => onEdit(series)}
                                >
                                  <Pencil
                                    size={16}
                                    aria-hidden="true"
                                    className="mr-2"
                                  />

                                  {tActions('edit')}
                                </DropdownMenuItem>

                                <DropdownMenuItem
                                  onSelect={() => onStop(series)}
                                >
                                  <StopCircle
                                    size={16}
                                    aria-hidden="true"
                                    className="mr-2"
                                  />

                                  {t('recurring.stop')}
                                </DropdownMenuItem>

                                <DropdownMenuSeparator />
                              </>
                            )}

                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onSelect={() => onDelete(series)}
                            >
                              <Trash2
                                size={16}
                                aria-hidden="true"
                                className="mr-2"
                              />

                              {tActions('delete')}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>

                    <TableCell
                      className={cn(
                        'text-right',
                        RECURRING_COLUMN_VISIBILITY.actions
                      )}
                    >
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
            <div className="sm:flex sm:justify-end">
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
    </section>
  );
};
