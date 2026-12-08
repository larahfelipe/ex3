import type {
  ExpenseCategory,
  ExpenseKind,
  ExpenseSortField,
  ExpenseStatusFilter,
  SortOrder
} from '@/app/api/v1/finances';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_KINDS,
  EXPENSE_STATUS_FILTERS,
  FINANCE_LIMITS
} from '@/common/constants';
import { isCalendarDay } from '@/lib/dates';
import { DECIMAL_COLUMN, isStorableDecimal, unitsOf } from '@/lib/decimal';
import { FIRST_PAGE, pageNumberFrom } from '@/lib/pagination';
import type { DecimalString } from '@/types';

export type BillListing = Record<'page', number> &
  Record<'sortBy', ExpenseSortField> &
  Record<'sortOrder', SortOrder> &
  Partial<Record<'search' | 'currency', string>> &
  Partial<Record<'status', ExpenseStatusFilter>> &
  Partial<Record<'kind', ExpenseKind>> &
  Partial<Record<'category', ExpenseCategory>> &
  Partial<Record<'dueFrom' | 'dueTo', string>> &
  Partial<Record<'minAmount' | 'maxAmount', DecimalString>>;

export type Refine = (refinement: Partial<BillListing>) => void;

const DEFAULT_SORT_FIELD: ExpenseSortField = 'dueDate';
const LISTING_PARAMS = {
  Page: 'page',
  SortBy: 'sortBy',
  SortOrder: 'sortOrder',
  Search: 'search',
  Status: 'status',
  Kind: 'kind',
  Category: 'category',
  Currency: 'currency',
  DueFrom: 'dueFrom',
  DueTo: 'dueTo',
  MinAmount: 'minAmount',
  MaxAmount: 'maxAmount'
} as const;

export const SORT_FIELDS: Array<ExpenseSortField> = [
  'dueDate',
  'amount',
  'description',
  'createdAt'
];

const SORT_ORDERS: Array<SortOrder> = ['asc', 'desc'];

export const firstOrderOf = (field: ExpenseSortField): SortOrder =>
  field === 'dueDate' || field === 'description' ? 'asc' : 'desc';

const CURRENCY_PATTERN = /^[A-Z]{3}$/;

const dayParamOf = (value: string | null) =>
  value !== null && isCalendarDay(value) ? value : undefined;

const amountParamOf = (value: string | null) =>
  value !== null && isStorableDecimal(value) ? value : undefined;

export const listingFrom = (params: URLSearchParams): BillListing => {
  const sortBy =
    SORT_FIELDS.find((field) => field === params.get(LISTING_PARAMS.SortBy)) ??
    DEFAULT_SORT_FIELD;

  const search = params
    .get(LISTING_PARAMS.Search)
    ?.trim()
    .slice(0, FINANCE_LIMITS.SearchMaxLength);

  const currency = params.get(LISTING_PARAMS.Currency)?.toUpperCase();

  return {
    page: pageNumberFrom(params.get(LISTING_PARAMS.Page)),
    sortBy,
    sortOrder:
      SORT_ORDERS.find(
        (order) => order === params.get(LISTING_PARAMS.SortOrder)
      ) ?? firstOrderOf(sortBy),
    search: search || undefined,
    status: EXPENSE_STATUS_FILTERS.find(
      (status) => status === params.get(LISTING_PARAMS.Status)
    ),
    kind: EXPENSE_KINDS.find(
      (kind) => kind === params.get(LISTING_PARAMS.Kind)
    ),
    category: EXPENSE_CATEGORIES.find(
      (category) => category === params.get(LISTING_PARAMS.Category)
    ),
    currency:
      currency !== undefined && CURRENCY_PATTERN.test(currency)
        ? currency
        : undefined,
    dueFrom: dayParamOf(params.get(LISTING_PARAMS.DueFrom)),
    dueTo: dayParamOf(params.get(LISTING_PARAMS.DueTo)),
    minAmount: amountParamOf(params.get(LISTING_PARAMS.MinAmount)),
    maxAmount: amountParamOf(params.get(LISTING_PARAMS.MaxAmount))
  };
};

const writeParam = (
  params: URLSearchParams,
  name: string,
  value: string | undefined
) => (value === undefined ? params.delete(name) : params.set(name, value));

export const paramsFor = (current: URLSearchParams, listing: BillListing) => {
  const params = new URLSearchParams(current);
  const hasDefaultSort =
    listing.sortBy === DEFAULT_SORT_FIELD &&
    listing.sortOrder === firstOrderOf(DEFAULT_SORT_FIELD);

  writeParam(
    params,
    LISTING_PARAMS.Page,
    listing.page === FIRST_PAGE ? undefined : String(listing.page)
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
  writeParam(params, LISTING_PARAMS.Status, listing.status);
  writeParam(params, LISTING_PARAMS.Kind, listing.kind);
  writeParam(params, LISTING_PARAMS.Category, listing.category);
  writeParam(params, LISTING_PARAMS.Currency, listing.currency);
  writeParam(params, LISTING_PARAMS.DueFrom, listing.dueFrom);
  writeParam(params, LISTING_PARAMS.DueTo, listing.dueTo);
  writeParam(params, LISTING_PARAMS.MinAmount, listing.minAmount);
  writeParam(params, LISTING_PARAMS.MaxAmount, listing.maxAmount);

  return params;
};

export const NO_REFINEMENT: Partial<BillListing> = {
  search: undefined,
  status: undefined,
  kind: undefined,
  category: undefined,
  currency: undefined,
  dueFrom: undefined,
  dueTo: undefined,
  minAmount: undefined,
  maxAmount: undefined
};

export const hasRefinementIn = (listing: BillListing) =>
  Object.keys(NO_REFINEMENT).some(
    (key) => listing[key as keyof BillListing] !== undefined
  );

export const unitsOfAmount = (amount: string) =>
  unitsOf(amount, DECIMAL_COLUMN.SCALE);

export const orderedRange = (
  from: string | undefined,
  to: string | undefined,
  isAfter: (from: string, to: string) => boolean
) =>
  from !== undefined && to !== undefined && isAfter(from, to)
    ? { from: to, to: from }
    : { from, to };
