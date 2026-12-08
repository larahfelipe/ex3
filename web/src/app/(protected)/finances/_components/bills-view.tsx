'use client';

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FC
} from 'react';

import { useSearchParams } from 'next/navigation';

import { Plus, ReceiptText, Search } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { Expense } from '@/app/api/v1/finances';
import {
  BILL_DETAIL_PARAM,
  billsRouteFor,
  FINANCE_LIMITS
} from '@/common/constants';
import { updateUrlQuery } from '@/common/utils';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  NoResultsState,
  StaleState
} from '@/components/data-state';
import { PageHeader } from '@/components/page-header';
import { PageNavigation } from '@/components/page-navigation';
import { SectionHeader } from '@/components/section-header';
import {
  Button,
  Card,
  CardContent,
  DialogPresence,
  Input,
  Label,
  Skeleton,
  Table,
  TableBody,
  TableCaption,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui';
import {
  useExpenses,
  useFinanceAlerts,
  useRecordPayment,
  useReferenceDay
} from '@/hooks/use-finances';
import type { Translator } from '@/i18n/translator';
import { shiftCalendarDay } from '@/lib/dates';
import { FIRST_PAGE } from '@/lib/pagination';
import { cn } from '@/lib/utils';

import { BillDialogs } from './bill-dialogs';
import { BillFilters } from './bill-filters';
import {
  hasRefinementIn,
  listingFrom,
  NO_REFINEMENT,
  orderedRange,
  paramsFor,
  unitsOfAmount,
  type Refine
} from './bill-listing';
import { BillRow, COLUMN_VISIBILITY } from './bill-row';
import { AddBillDialog } from './expense-form-dialog';
import { AlertTotals } from './finance-summary';
import { PaymentFormDialog } from './payment-form-dialog';

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;
const SKELETON_ROWS = Array.from({ length: 8 }, (_, row) => row);

const pageDetailOf = (
  {
    page,
    total,
    items
  }: Record<'page' | 'total', number> & Record<'items', ReadonlyArray<Expense>>,
  t: Translator<'bills'>
) => {
  if (items.length === 0) return t('count', { total });

  const first = (page - 1) * PAGE_SIZE + 1;

  return t('range', { first, last: first + items.length - 1, total });
};

const AlertsStrip: FC = () => {
  const t = useTranslations('bills.alerts');
  const { data } = useFinanceAlerts();
  const today = useReferenceDay();

  if (data === undefined) return null;

  const { overdue, dueSoon, reminders } = data;
  const { reminderLeadDays } = reminders;

  if (overdue.count === 0 && dueSoon.count === 0) return null;

  return (
    <div
      className={cn(
        'grid gap-3',
        overdue.count > 0 && dueSoon.count > 0 && 'sm:grid-cols-2'
      )}
    >
      {overdue.count > 0 && (
        <AlertTotals
          tone="negative"
          title={t('overdue', { count: overdue.count })}
          totals={overdue.totals}
          href={billsRouteFor({ status: 'OVERDUE' })}
        />
      )}

      {dueSoon.count > 0 && (
        <AlertTotals
          tone="warning"
          title={t('dueSoon', {
            count: dueSoon.count,
            days: reminderLeadDays
          })}
          totals={dueSoon.totals}
          href={billsRouteFor({
            status: 'PENDING',
            dueFrom: today,
            dueTo: shiftCalendarDay(today, reminderLeadDays) ?? today,
            ...(reminders.remindUpcomingBills ? {} : { kind: 'INSTALLMENT' })
          })}
        />
      )}
    </div>
  );
};

export const BillsView: FC = () => {
  const t = useTranslations('bills');
  const searchParams = useSearchParams();
  const today = useReferenceDay();
  const listing = useMemo(() => listingFrom(searchParams), [searchParams]);
  const openBillId = searchParams.get(BILL_DETAIL_PARAM);

  const [isAdding, setIsAdding] = useState(false);
  const [payingExpense, setPayingExpense] = useState<Expense | null>(null);
  const [searchInput, setSearchInput] = useState(() => listing.search ?? '');
  const committedSearch = useRef(listing.search);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const headingId = useId();
  const searchId = useId();

  const { mutateAsync: recordPayment } = useRecordPayment();

  const dueRange = orderedRange(
    listing.dueFrom,
    listing.dueTo,
    (from, to) => from > to
  );
  const amountRange = orderedRange(
    listing.minAmount,
    listing.maxAmount,
    (from, to) => unitsOfAmount(from) > unitsOfAmount(to)
  );

  const {
    data,
    isError,
    isRefetchError,
    isFetching,
    isPlaceholderData,
    refetch
  } = useExpenses({
    page: listing.page,
    pageSize: PAGE_SIZE,
    sortBy: listing.sortBy,
    sortOrder: listing.sortOrder,
    search: listing.search,
    status: listing.status,
    kind: listing.kind,
    category: listing.category,
    currency: listing.currency,
    dueFrom: dueRange.from,
    dueTo: dueRange.to,
    minAmount: amountRange.from,
    maxAmount: amountRange.to
  });

  const searchTerm = searchInput.trim();
  const isLoading = data === undefined && !isError;
  const hasRefinement = hasRefinementIn(listing);

  const refine = useCallback<Refine>(
    (refinement) =>
      updateUrlQuery(
        paramsFor(searchParams, { ...listing, page: FIRST_PAGE, ...refinement })
      ),
    [listing, searchParams]
  );

  useEffect(() => {
    const search = searchTerm || undefined;

    if (search === listing.search) return;

    const timeout = setTimeout(() => {
      committedSearch.current = search;
      refine({ search });
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timeout);
  }, [searchTerm, listing.search, refine]);

  useEffect(() => {
    if (listing.search === committedSearch.current) return;

    committedSearch.current = listing.search;
    setSearchInput(listing.search ?? '');
  }, [listing.search]);

  const clearRefinements = () => {
    setSearchInput('');
    refine(NO_REFINEMENT);
    searchInputRef.current?.focus();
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

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t('description')}
        action={
          <Button
            size="sm"
            className="gap-1.5 max-sm:w-full"
            onClick={() => setIsAdding(true)}
          >
            <Plus size={16} aria-hidden="true" />

            {t('add')}
          </Button>
        }
      />

      <AlertsStrip />

      <section aria-labelledby={headingId} className="min-w-0">
        <Card>
          <SectionHeader id={headingId} title={t('allBills')} />

          <CardContent className="space-y-4">
            <div role="search" aria-label={t('filter')}>
              <BillFilters
                listing={listing}
                refine={refine}
                searchField={
                  <>
                    <Label htmlFor={searchId} className="sr-only">
                      {t('search')}
                    </Label>

                    <Input
                      ref={searchInputRef}
                      id={searchId}
                      type="search"
                      placeholder={t('searchPlaceholder')}
                      maxLength={FINANCE_LIMITS.SearchMaxLength}
                      value={searchInput}
                      onChange={({ target }) => setSearchInput(target.value)}
                      className="h-(--control-height)"
                      leftElement={
                        <Search
                          aria-hidden="true"
                          size={16}
                          className="text-muted-foreground"
                        />
                      }
                    />
                  </>
                }
                onClear={clearRefinements}
              />
            </div>

            <div
              aria-busy={isLoading || isPlaceholderData}
              className="space-y-4"
            >
              {isLoading && (
                <LoadingState label={t('loading')}>
                  <div aria-hidden="true" className="divide-y border-b">
                    {SKELETON_ROWS.map((row) => (
                      <div
                        key={row}
                        className="flex items-center gap-4 px-2 py-3"
                      >
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-4 w-40" />

                          <Skeleton className="h-3 w-28" />
                        </div>

                        <Skeleton
                          className={cn('h-4 w-24', COLUMN_VISIBILITY.due)}
                        />

                        <Skeleton className="h-4 w-20" />

                        <Skeleton
                          className={cn(
                            'h-5 w-16 rounded-full',
                            COLUMN_VISIBILITY.status
                          )}
                        />

                        <Skeleton
                          className={cn('h-8 w-12', COLUMN_VISIBILITY.pay)}
                        />
                      </div>
                    ))}
                  </div>
                </LoadingState>
              )}

              {data === undefined && isError && (
                <ErrorState message={t('loadFailed')} onRetry={refetch} />
              )}

              {isRefetchError && (
                <StaleState isRetrying={isFetching} onRetry={refetch} />
              )}

              {data?.total === 0 && !hasRefinement && (
                <EmptyState
                  icon={ReceiptText}
                  title={t('emptyTitle')}
                  message={t('empty')}
                  action={{
                    label: t('add'),
                    onSelect: () => setIsAdding(true)
                  }}
                />
              )}

              {data?.total === 0 && hasRefinement && (
                <NoResultsState
                  message={t('noResults')}
                  onClear={clearRefinements}
                />
              )}

              {data !== undefined &&
                data.total > 0 &&
                data.items.length === 0 && (
                  <EmptyState
                    message={t('emptyPage', { page: data.page })}
                    action={{
                      label: t('goToPage', { page: data.totalPages }),
                      onSelect: () => refine({ page: data.totalPages })
                    }}
                  />
                )}

              {data !== undefined && data.items.length > 0 && (
                <Table
                  label={t('table')}
                  className={cn(
                    'transition-opacity',
                    isPlaceholderData && 'opacity-60'
                  )}
                >
                  <TableCaption className="sr-only">
                    {t('caption', {
                      field: t(`sort.fields.${listing.sortBy}`),
                      order: listing.sortOrder
                    })}
                  </TableCaption>

                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>{t('columns.bill')}</TableHead>

                      <TableHead className={COLUMN_VISIBILITY.due}>
                        {t('columns.due')}
                      </TableHead>

                      <TableHead className="text-right">
                        {t('columns.amount')}
                      </TableHead>

                      <TableHead
                        className={cn('text-right', COLUMN_VISIBILITY.status)}
                      >
                        {t('columns.status')}
                      </TableHead>

                      <TableHead className={cn('w-0', COLUMN_VISIBILITY.pay)}>
                        <span className="sr-only">{t('columns.actions')}</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {data.items.map((expense) => (
                      <BillRow
                        key={expense.id}
                        expense={expense}
                        href={billHref(expense.id)}
                        today={today}
                        onPay={setPayingExpense}
                      />
                    ))}
                  </TableBody>
                </Table>
              )}

              {data !== undefined && data.total > 0 && (
                <div className="sm:flex sm:justify-end">
                  <PageNavigation
                    label={t('pages')}
                    page={data.page}
                    totalPages={data.totalPages}
                    detail={pageDetailOf(data, t)}
                    onPageChange={(page) => refine({ page })}
                  />
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </section>

      <DialogPresence>
        {openBillId !== null && (
          <BillDialogs
            key={openBillId}
            expenseId={openBillId}
            onClose={closeBill}
          />
        )}

        {payingExpense !== null && (
          <PaymentFormDialog
            key={`pay-${payingExpense.id}`}
            target={{ kind: 'record', expense: payingExpense }}
            onCancel={() => setPayingExpense(null)}
            onSubmit={async (payment) => {
              await recordPayment({ ...payment, expenseId: payingExpense.id });
              setPayingExpense(null);
            }}
          />
        )}

        {isAdding && (
          <AddBillDialog key="add" onClose={() => setIsAdding(false)} />
        )}
      </DialogPresence>
    </div>
  );
};
