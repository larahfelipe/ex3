import { useCallback, useId, useMemo, useRef, type FC } from 'react';

import { useSearchParams } from 'next/navigation';

import {
  ArrowDown,
  ArrowDownWideNarrow,
  ArrowUp,
  ArrowUpDown,
  ArrowUpNarrowWide,
  ChartCandlestick,
  EyeOff,
  Search,
  X,
  type LucideIcon
} from 'lucide-react';
import { useTranslations } from 'use-intl';

import type {
  PositionListingParams,
  PositionSortField,
  PositionStatus,
  SortOrder
} from '@/app/api/v1/portfolio';
import type { Portfolio } from '@/app/api/v1/portfolios';
import { INSTRUMENT_TYPES } from '@/common/constants';
import { updateUrlQuery } from '@/common/utils';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  NoResultsState,
  StaleState
} from '@/components/data-state';
import { PageNavigation } from '@/components/page-navigation';
import { RefreshPortfolioButton } from '@/components/refresh-portfolio-button';
import { SectionHeader } from '@/components/section-header';
import {
  Button,
  Card,
  CardContent,
  IconButton,
  Input,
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
import { useDebouncedSearch } from '@/hooks/use-debounced-search';
import { usePositions } from '@/hooks/use-portfolio';
import { FIRST_PAGE, pageNumberFrom } from '@/lib/pagination';
import { cn } from '@/lib/utils';

import { COLUMN_VISIBILITY, PositionRow } from './position-row';

type PositionsTableProps = Record<'portfolio', Portfolio> &
  Record<'onAddAsset', VoidFunction> &
  Record<'onAddTransaction' | 'onDeleteAsset', (symbol: string) => void>;

type StatusChoice = PositionStatus | typeof ALL_OPTION;

type PositionListing = Required<
  Pick<PositionListingParams, 'page' | 'pageSize' | 'sortBy' | 'sortOrder'>
> &
  Pick<PositionListingParams, 'search' | 'type'> &
  Partial<Record<'status', StatusChoice>>;

type PositionColumnField = Exclude<PositionSortField, 'profitLossPercent'>;

type PositionColumn = Record<'field', PositionColumnField> &
  Record<'className', string>;

const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZES = [DEFAULT_PAGE_SIZE, 25, 50];
const DEFAULT_SORT_FIELD: PositionSortField = 'symbol';

const LISTING_PARAMS = {
  Page: 'page',
  PageSize: 'pageSize',
  SortBy: 'sortBy',
  SortOrder: 'sortOrder',
  Search: 'search',
  Type: 'type',
  Status: 'status'
} as const;

const SEARCH_MAX_LENGTH = 120;

const ALL_OPTION = 'all';

const POSITION_STATUSES: Array<PositionStatus> = ['open', 'closed'];

const STATUS_CHOICES: Array<StatusChoice> = [ALL_OPTION, ...POSITION_STATUSES];

const POSITION_SORT_FIELDS: Array<PositionSortField> = [
  'symbol',
  'quantity',
  'averageCost',
  'marketPrice',
  'marketValue',
  'allocation',
  'profitLoss',
  'profitLossPercent'
];

const POSITION_COLUMNS: Array<PositionColumn> = [
  { field: 'symbol', className: '' },
  { field: 'quantity', className: COLUMN_VISIBILITY.quantity },
  { field: 'averageCost', className: COLUMN_VISIBILITY.averageCost },
  { field: 'marketPrice', className: COLUMN_VISIBILITY.price },
  { field: 'marketValue', className: '' },
  { field: 'allocation', className: COLUMN_VISIBILITY.allocation },
  { field: 'profitLoss', className: COLUMN_VISIBILITY.profitLoss }
];

const SKELETON_ROWS = Array.from(
  { length: DEFAULT_PAGE_SIZE },
  (_, row) => row
);

const ACTIVE_FILTER_CLASS =
  'border-primary/50 bg-primary/5 text-foreground hover:border-primary/70';

const REVERSED_ORDER: Record<SortOrder, SortOrder> = {
  asc: 'desc',
  desc: 'asc'
};

const ARIA_SORT: Record<SortOrder, 'ascending' | 'descending'> = {
  asc: 'ascending',
  desc: 'descending'
};

const SORT_ICONS: Record<SortOrder, LucideIcon> = {
  asc: ArrowUp,
  desc: ArrowDown
};

const SORT_ORDERS: Array<SortOrder> = ['asc', 'desc'];

const firstOrderOf = (field: PositionSortField): SortOrder =>
  field === 'symbol' ? 'asc' : 'desc';

const DEFAULT_SORT_ORDER = firstOrderOf(DEFAULT_SORT_FIELD);

const listingFrom = (params: URLSearchParams): PositionListing => {
  const sortBy =
    POSITION_SORT_FIELDS.find(
      (field) => field === params.get(LISTING_PARAMS.SortBy)
    ) ?? DEFAULT_SORT_FIELD;

  const search = params
    .get(LISTING_PARAMS.Search)
    ?.trim()
    .slice(0, SEARCH_MAX_LENGTH);

  return {
    page: pageNumberFrom(params.get(LISTING_PARAMS.Page)),
    pageSize:
      PAGE_SIZES.find(
        (size) => String(size) === params.get(LISTING_PARAMS.PageSize)
      ) ?? DEFAULT_PAGE_SIZE,
    sortBy,
    sortOrder:
      SORT_ORDERS.find(
        (order) => order === params.get(LISTING_PARAMS.SortOrder)
      ) ?? firstOrderOf(sortBy),
    search: search || undefined,
    type: INSTRUMENT_TYPES.find(
      (type) => type === params.get(LISTING_PARAMS.Type)
    ),
    status: STATUS_CHOICES.find(
      (status) => status === params.get(LISTING_PARAMS.Status)
    )
  };
};

export const positionStatusOf = (
  requested: StatusChoice | undefined,
  hidesClosedPositions: boolean
) => {
  const defaultChoice: StatusChoice = hidesClosedPositions
    ? 'open'
    : ALL_OPTION;
  const choice = requested ?? defaultChoice;

  return {
    choice,
    isRefined: choice !== defaultChoice,
    filter: choice === ALL_OPTION ? undefined : choice,
    paramFor: (next: StatusChoice) =>
      next === defaultChoice ? undefined : next
  };
};

const writeParam = (
  params: URLSearchParams,
  name: string,
  value: string | undefined
) => (value === undefined ? params.delete(name) : params.set(name, value));

const paramsFor = (current: URLSearchParams, listing: PositionListing) => {
  const params = new URLSearchParams(current);

  const hasDefaultSort =
    listing.sortBy === DEFAULT_SORT_FIELD &&
    listing.sortOrder === DEFAULT_SORT_ORDER;

  writeParam(
    params,
    LISTING_PARAMS.Page,
    listing.page === FIRST_PAGE ? undefined : String(listing.page)
  );
  writeParam(
    params,
    LISTING_PARAMS.PageSize,
    listing.pageSize === DEFAULT_PAGE_SIZE
      ? undefined
      : String(listing.pageSize)
  );
  writeParam(
    params,
    LISTING_PARAMS.SortBy,
    hasDefaultSort ? undefined : listing.sortBy
  );
  writeParam(
    params,
    LISTING_PARAMS.SortOrder,
    hasDefaultSort ? undefined : listing.sortOrder
  );
  writeParam(params, LISTING_PARAMS.Search, listing.search);
  writeParam(params, LISTING_PARAMS.Type, listing.type);
  writeParam(params, LISTING_PARAMS.Status, listing.status);

  return params;
};

export const PositionsTable: FC<PositionsTableProps> = ({
  portfolio,
  onAddAsset,
  onAddTransaction,
  onDeleteAsset
}) => {
  const t = useTranslations('investments');
  const tCommon = useTranslations('common');
  const searchParams = useSearchParams();
  const listing = useMemo(() => listingFrom(searchParams), [searchParams]);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const status = positionStatusOf(
    listing.status,
    portfolio.hideClosedPositions
  );

  const query = useMemo(
    () => ({ ...listing, status: status.filter }),
    [listing, status.filter]
  );

  const {
    data,
    isError,
    isRefetchError,
    isFetching,
    isPlaceholderData,
    refetch
  } = usePositions(portfolio, query);

  const headingId = useId();
  const searchId = useId();
  const typeId = useId();
  const statusId = useId();
  const sortId = useId();
  const pageSizeId = useId();

  const isLoading = data === undefined && !isError;
  const hasRefinement =
    listing.search !== undefined ||
    listing.type !== undefined ||
    status.isRefined;
  const hiddenClosedCount =
    portfolio.hideClosedPositions && !status.isRefined
      ? (data?.statusCounts.closed ?? 0)
      : 0;

  const refine = useCallback(
    (refinement: Partial<PositionListing>) =>
      updateUrlQuery(
        paramsFor(searchParams, { ...listing, page: FIRST_PAGE, ...refinement })
      ),
    [listing, searchParams]
  );

  const searchFor = useCallback(
    (search: string | undefined) => refine({ search }),
    [refine]
  );
  const [searchInput, setSearchInput] = useDebouncedSearch(
    listing.search,
    searchFor
  );

  const sortBy = (field: PositionSortField) =>
    refine({
      sortBy: field,
      sortOrder:
        field === listing.sortBy
          ? REVERSED_ORDER[listing.sortOrder]
          : firstOrderOf(field)
    });

  const showClosedPositions = () =>
    refine({ status: status.paramFor(ALL_OPTION) });

  const clearRefinements = () => {
    setSearchInput('');
    refine({ search: undefined, type: undefined, status: undefined });
    searchInputRef.current?.focus();
  };

  const SortOrderIcon =
    listing.sortOrder === 'asc' ? ArrowUpNarrowWide : ArrowDownWideNarrow;

  const tableHeader = (
    <TableHeader>
      <TableRow className="hover:bg-transparent">
        {POSITION_COLUMNS.map(({ field, className }) => {
          const isSorted =
            field === listing.sortBy ||
            (field === 'profitLoss' && listing.sortBy === 'profitLossPercent');
          const SortIcon = isSorted
            ? SORT_ICONS[listing.sortOrder]
            : ArrowUpDown;

          return (
            <TableHead
              key={field}
              aria-sort={isSorted ? ARIA_SORT[listing.sortOrder] : undefined}
              className={cn(
                'whitespace-nowrap',
                field !== 'symbol' && 'text-right',
                className
              )}
            >
              <button
                type="button"
                onClick={() => sortBy(field)}
                className={cn(
                  'group inline-flex min-h-6 items-center gap-1 rounded-sm font-medium transition-colors ring-offset-background hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2',
                  field !== 'symbol' && 'flex-row-reverse',
                  isSorted && 'text-foreground'
                )}
              >
                {t(`positions.columns.${field}`)}

                <SortIcon
                  aria-hidden="true"
                  className={cn(
                    'size-3.5 transition-opacity',
                    !isSorted &&
                      'opacity-0 group-hover:opacity-60 group-focus-visible:opacity-60'
                  )}
                />
              </button>
            </TableHead>
          );
        })}

        <TableHead className="w-10 pr-0 pl-1 sm:px-2">
          <span className="sr-only">{t('positions.actions')}</span>
        </TableHead>
      </TableRow>
    </TableHeader>
  );

  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <Card>
        <SectionHeader
          id={headingId}
          title={t('positions.title')}
          action={<RefreshPortfolioButton portfolio={portfolio} />}
        />

        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
            <div
              role="search"
              aria-label={t('positions.filter')}
              className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center"
            >
              <Label htmlFor={searchId} className="sr-only">
                {t('positions.search')}
              </Label>

              <div className="sm:w-56 xl:w-64">
                <Input
                  ref={searchInputRef}
                  id={searchId}
                  type="search"
                  placeholder={t('positions.searchPlaceholder')}
                  maxLength={SEARCH_MAX_LENGTH}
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
                  rightElement={
                    searchInput !== '' ? (
                      <IconButton
                        icon={X}
                        label={tCommon('actions.clearSearch')}
                        className="size-7 text-muted-foreground hover:text-foreground"
                        onClick={() => {
                          setSearchInput('');
                          searchInputRef.current?.focus();
                        }}
                      />
                    ) : undefined
                  }
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 max-sm:grid max-sm:w-full max-sm:grid-cols-1 min-[420px]:max-sm:grid-cols-2">
                <Label htmlFor={typeId} className="sr-only">
                  {t('positions.type')}
                </Label>

                <Select
                  value={listing.type ?? ALL_OPTION}
                  onValueChange={(value) =>
                    refine({
                      type: INSTRUMENT_TYPES.find((type) => type === value)
                    })
                  }
                >
                  <SelectTrigger
                    id={typeId}
                    className={cn(
                      'h-(--control-height) w-auto min-w-0 gap-2 max-sm:w-full',
                      listing.type !== undefined && ACTIVE_FILTER_CLASS
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent>
                    <SelectItem value={ALL_OPTION}>
                      {t('positions.allTypes')}
                    </SelectItem>

                    {INSTRUMENT_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {t(`instrumentTypes.${type}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Label htmlFor={statusId} className="sr-only">
                  {t('positions.status')}
                </Label>

                <Select
                  value={status.choice}
                  onValueChange={(value) => {
                    const choice = STATUS_CHOICES.find(
                      (statusChoice) => statusChoice === value
                    );

                    if (choice !== undefined)
                      refine({ status: status.paramFor(choice) });
                  }}
                >
                  <SelectTrigger
                    id={statusId}
                    className={cn(
                      'h-(--control-height) w-auto min-w-0 gap-2 max-sm:w-full',
                      status.isRefined && ACTIVE_FILTER_CLASS
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent>
                    <SelectItem value={ALL_OPTION}>
                      {t('positions.allStatuses')}
                    </SelectItem>

                    {POSITION_STATUSES.map((status) => (
                      <SelectItem key={status} value={status}>
                        {t(`positions.statuses.${status}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {hasRefinement && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1.5 text-muted-foreground max-sm:w-full min-[420px]:max-sm:col-span-2"
                    onClick={clearRefinements}
                  >
                    <X aria-hidden="true" className="size-4" />

                    {t('positions.clear')}
                  </Button>
                )}
              </div>
            </div>

            <div
              role="group"
              aria-label={t('positions.sort')}
              className="flex items-center gap-2"
            >
              <Label htmlFor={sortId} className="sr-only">
                {t('positions.sortBy')}
              </Label>

              <Select
                value={listing.sortBy}
                onValueChange={(value) => {
                  const field = POSITION_SORT_FIELDS.find(
                    (sortField) => sortField === value
                  );

                  if (field !== undefined)
                    refine({ sortBy: field, sortOrder: firstOrderOf(field) });
                }}
              >
                <SelectTrigger
                  id={sortId}
                  className="h-(--control-height) w-auto min-w-0 gap-2 max-sm:flex-1"
                >
                  <span className="min-w-0 text-left">
                    <span
                      aria-hidden="true"
                      className="mr-1.5 text-muted-foreground"
                    >
                      {t('positions.sortBy')}
                    </span>

                    <SelectValue />
                  </span>
                </SelectTrigger>

                <SelectContent>
                  {POSITION_SORT_FIELDS.map((field) => (
                    <SelectItem key={field} value={field}>
                      {t(`positions.sortFields.${field}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <IconButton
                icon={SortOrderIcon}
                variant="outline"
                size="icon"
                label={
                  listing.sortOrder === 'desc'
                    ? t('positions.descending')
                    : t('positions.ascending')
                }
                aria-pressed={listing.sortOrder === 'desc'}
                onClick={() =>
                  refine({ sortOrder: REVERSED_ORDER[listing.sortOrder] })
                }
              />
            </div>
          </div>

          <div aria-busy={isLoading || isPlaceholderData} className="space-y-4">
            {isLoading && (
              <LoadingState label={t('positions.loading')}>
                <div aria-hidden="true" className="divide-y border-b">
                  {SKELETON_ROWS.map((row) => (
                    <div
                      key={row}
                      className="flex items-center gap-4 px-2 py-3"
                    >
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-16" />

                        <Skeleton className="h-3 w-32" />
                      </div>

                      <Skeleton
                        className={cn('h-4 w-12', COLUMN_VISIBILITY.quantity)}
                      />

                      <Skeleton
                        className={cn(
                          'h-4 w-20',
                          COLUMN_VISIBILITY.averageCost
                        )}
                      />

                      <Skeleton
                        className={cn('h-4 w-20', COLUMN_VISIBILITY.price)}
                      />

                      <Skeleton className="h-4 w-24" />

                      <Skeleton
                        className={cn('h-4 w-12', COLUMN_VISIBILITY.allocation)}
                      />

                      <Skeleton
                        className={cn('h-4 w-20', COLUMN_VISIBILITY.profitLoss)}
                      />

                      <Skeleton className="size-8 rounded-md" />
                    </div>
                  ))}
                </div>
              </LoadingState>
            )}

            {data === undefined && isError && (
              <ErrorState
                message={t('positions.loadFailed')}
                onRetry={refetch}
              />
            )}

            {isRefetchError && (
              <StaleState isRetrying={isFetching} onRetry={refetch} />
            )}

            {data?.total === 0 && !hasRefinement && hiddenClosedCount > 0 && (
              <EmptyState
                icon={EyeOff}
                title={t('positions.allClosedTitle')}
                message={t('positions.allClosed', {
                  count: hiddenClosedCount
                })}
                action={{
                  label: t('positions.showClosed'),
                  onSelect: showClosedPositions
                }}
              />
            )}

            {data !== undefined &&
              hiddenClosedCount > 0 &&
              (data.total > 0 || hasRefinement) && (
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                  <EyeOff aria-hidden="true" className="size-4 shrink-0" />

                  {t('positions.closedHidden', { count: hiddenClosedCount })}

                  <Button
                    variant="link"
                    size="xxs"
                    className="px-0"
                    onClick={showClosedPositions}
                  >
                    {t('positions.showClosed')}
                  </Button>
                </p>
              )}

            {data?.total === 0 && !hasRefinement && hiddenClosedCount === 0 && (
              <EmptyState
                icon={ChartCandlestick}
                title={t('positions.emptyTitle')}
                message={t('positions.empty')}
                action={{
                  label: t('positions.addAsset'),
                  onSelect: onAddAsset
                }}
              />
            )}

            {data?.total === 0 && hasRefinement && (
              <NoResultsState
                message={t('positions.noResults')}
                onClear={clearRefinements}
              />
            )}

            {data !== undefined &&
              data.total > 0 &&
              data.items.length === 0 && (
                <EmptyState
                  message={t('positions.emptyPage', { page: data.page })}
                  action={{
                    label: t('positions.goToPage', { page: data.totalPages }),
                    onSelect: () => refine({ page: data.totalPages })
                  }}
                />
              )}

            {data !== undefined && data.items.length > 0 && (
              <Table
                label={t('positions.table')}
                className={cn(
                  'transition-opacity',
                  isPlaceholderData && 'opacity-60'
                )}
              >
                <TableCaption className="sr-only">
                  {t('positions.caption', {
                    currency: portfolio.baseCurrency,
                    field: t(`positions.sortFields.${listing.sortBy}`),
                    order: listing.sortOrder
                  })}
                </TableCaption>

                {tableHeader}

                <TableBody>
                  {data.items.map((position) => (
                    <PositionRow
                      key={position.symbol}
                      position={position}
                      onAddTransaction={onAddTransaction}
                      onDeleteAsset={onDeleteAsset}
                    />
                  ))}
                </TableBody>
              </Table>
            )}

            {data !== undefined && data.total > 0 && (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <Label
                    htmlFor={pageSizeId}
                    className="text-sm font-normal text-muted-foreground"
                  >
                    {t('positions.rowsPerPage')}
                  </Label>

                  <Select
                    value={String(listing.pageSize)}
                    onValueChange={(value) =>
                      refine({
                        pageSize:
                          PAGE_SIZES.find((size) => String(size) === value) ??
                          DEFAULT_PAGE_SIZE
                      })
                    }
                  >
                    <SelectTrigger
                      id={pageSizeId}
                      className="h-(--control-height) w-20"
                    >
                      <SelectValue />
                    </SelectTrigger>

                    <SelectContent>
                      {PAGE_SIZES.map((size) => (
                        <SelectItem key={size} value={String(size)}>
                          {size}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <PageNavigation
                  label={t('positions.pages')}
                  page={data.page}
                  totalPages={data.totalPages}
                  detail={t('positions.count', { count: data.total })}
                  onPageChange={(page) => refine({ page })}
                />
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  );
};
