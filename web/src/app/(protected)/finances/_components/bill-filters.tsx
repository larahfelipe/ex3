import {
  useId,
  useMemo,
  useRef,
  useState,
  type FC,
  type ReactNode
} from 'react';

import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  SlidersHorizontal,
  X
} from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { SortOrder } from '@/app/api/v1/finances';
import {
  DEFAULT_CURRENCY,
  EXPENSE_CATEGORIES,
  EXPENSE_KINDS,
  EXPENSE_STATUS_FILTERS
} from '@/common/constants';
import { currencyFractionDigits } from '@/common/utils';
import { DatePicker } from '@/components/date-picker';
import { MoneyInput } from '@/components/money-input';
import {
  Button,
  IconButton,
  Label,
  SearchableSelect,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui';
import { useFormat, type Format } from '@/i18n/format';
import { srOnly } from '@/i18n/rich-text';
import type { Translator } from '@/i18n/translator';
import { pastedAmountIssueOf } from '@/lib/amount-issues';
import {
  compareDecimals,
  decimalPlacesOf,
  isStorableDecimal
} from '@/lib/decimal';
import { APPEAR_CLASS } from '@/lib/motion';
import { cn } from '@/lib/utils';
import type { DecimalString } from '@/types';

import {
  firstOrderOf,
  hasRefinementIn,
  SORT_FIELDS,
  type BillListing,
  type Refine
} from './bill-listing';

type ActiveFilter = Record<'label', string> &
  Record<'refinement', Partial<BillListing>>;

type AmountLimit = Record<'side', 'min' | 'max'> &
  Record<'value', DecimalString>;

type AmountFilterProps = Record<'label', string> &
  Record<'value', DecimalString | undefined> &
  Record<'decimals', number> &
  Partial<Record<'limit', AmountLimit>> &
  Record<'onCommit', (value: DecimalString | undefined) => void>;

const ALL_OPTION = 'all';
const ACTIVE_FILTER_CLASS =
  'border-primary/50 bg-primary/5 text-foreground hover:border-primary/70';

const REVERSED_ORDER: Record<SortOrder, SortOrder> = {
  asc: 'desc',
  desc: 'asc'
};

const PANEL_FILTERS = [
  'kind',
  'category',
  'dueFrom',
  'dueTo',
  'minAmount',
  'maxAmount'
] as const satisfies ReadonlyArray<keyof BillListing>;

const dayText = (day: string, { formatCalendarDay }: Format) =>
  formatCalendarDay(day) ?? day;

const activeFiltersOf = (
  {
    status,
    kind,
    category,
    currency,
    dueFrom,
    dueTo,
    minAmount,
    maxAmount
  }: BillListing,
  t: Translator<'bills.filters.chips'>,
  tFinances: Translator<'finances'>,
  format: Format
): Array<ActiveFilter> =>
  [
    status === undefined
      ? null
      : {
          label: t('status', { value: tFinances(`statusFilters.${status}`) }),
          refinement: { status: undefined }
        },
    kind === undefined
      ? null
      : {
          label: t('kind', { value: tFinances(`kinds.${kind}`) }),
          refinement: { kind: undefined }
        },
    category === undefined
      ? null
      : {
          label: t('category', {
            value: tFinances(`categories.${category}`)
          }),
          refinement: { category: undefined }
        },
    currency === undefined
      ? null
      : {
          label: t('currency', { currency }),
          refinement: { currency: undefined }
        },
    dueFrom === undefined
      ? null
      : {
          label: t('dueFrom', { day: dayText(dueFrom, format) }),
          refinement: { dueFrom: undefined }
        },
    dueTo === undefined
      ? null
      : {
          label: t('dueTo', { day: dayText(dueTo, format) }),
          refinement: { dueTo: undefined }
        },
    minAmount === undefined
      ? null
      : {
          label: t('minAmount', {
            amount: format.formatQuantity(minAmount)
          }),
          refinement: { minAmount: undefined }
        },
    maxAmount === undefined
      ? null
      : {
          label: t('maxAmount', {
            amount: format.formatQuantity(maxAmount)
          }),
          refinement: { maxAmount: undefined }
        }
  ].filter((filter) => filter !== null);

const isPastLimit = (value: DecimalString, limit: AmountLimit | undefined) => {
  if (limit === undefined) return false;

  const order = compareDecimals(value, limit.value);

  return limit.side === 'max' ? order > 0 : order < 0;
};

const AmountFilter: FC<AmountFilterProps> = ({
  label,
  value,
  decimals,
  limit,
  onCommit
}) => {
  const t = useTranslations('bills.filters');
  const tValidation = useTranslations('validation');
  const format = useFormat();
  const inputId = useId();
  const errorId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [issue, setIssue] = useState<string | null>(null);

  const shown = draft ?? value ?? '';

  const edit = (typed: string) => {
    setDraft(typed);
    setIssue(null);
  };

  const commit = () => {
    if (draft === null) return;

    const next = isStorableDecimal(draft) ? draft : undefined;

    if (next !== undefined && isPastLimit(next, limit)) {
      setIssue(
        t(limit?.side === 'max' ? 'minAboveMax' : 'maxBelowMin', {
          amount: format.formatDecimal(
            limit?.value ?? '0',
            Math.max(decimals, decimalPlacesOf(limit?.value ?? '0'))
          )
        })
      );

      return;
    }

    setDraft(null);
    if (next !== value) onCommit(next);
  };

  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={inputId} className="text-xs text-muted-foreground">
        {label}
      </Label>

      <MoneyInput
        id={inputId}
        value={shown}
        decimals={decimals}
        placeholder={t('anyAmount')}
        aria-invalid={issue !== null}
        aria-describedby={issue === null ? undefined : errorId}
        className={cn(
          'h-(--control-height)',
          value !== undefined && ACTIVE_FILTER_CLASS
        )}
        onValueChange={edit}
        onRejectedPaste={(reading) =>
          setIssue(pastedAmountIssueOf(reading, tValidation, format))
        }
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') commit();
        }}
      />

      {issue !== null && (
        <p id={errorId} className={cn('text-xs text-negative', APPEAR_CLASS)}>
          {issue}
        </p>
      )}
    </div>
  );
};

const DayFilter: FC<
  Record<'label', string> &
    Record<'value', string | undefined> &
    Partial<Record<'min' | 'max', string>> &
    Record<'onChange', (value: string | undefined) => void>
> = ({ label, value, min, max, onChange }) => {
  const t = useTranslations('bills.filters');
  const pickerId = useId();

  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={pickerId} className="text-xs text-muted-foreground">
        {label}
      </Label>

      <div className="flex gap-1">
        <div
          className={cn(
            'min-w-0 flex-1 [&_button]:h-(--control-height)',
            value !== undefined && '[&_button]:border-primary/50'
          )}
        >
          <DatePicker
            id={pickerId}
            value={value ?? ''}
            min={min}
            max={max}
            onValueChange={(day) => onChange(day)}
          />
        </div>

        {value !== undefined && (
          <IconButton
            icon={X}
            size="icon"
            label={t('clearDay', { label })}
            onClick={() => onChange(undefined)}
          />
        )}
      </div>
    </div>
  );
};

const FilterSelect: FC<
  Record<'label' | 'allLabel' | 'value', string> &
    Record<'options', ReadonlyArray<Record<'value' | 'label', string>>> &
    Record<'isActive', boolean> &
    Record<'onValueChange', (value: string) => void> &
    Partial<Record<'isLabelHidden' | 'isSearchable', boolean>> &
    Partial<Record<'className', string>>
> = ({
  label,
  allLabel,
  value,
  options,
  isActive,
  onValueChange,
  isLabelHidden = false,
  isSearchable = false,
  className
}) => {
  const triggerId = useId();
  const triggerClass = cn(
    'h-(--control-height)',
    isActive && ACTIVE_FILTER_CLASS
  );
  const searchableOptions = useMemo(
    () => [{ value: ALL_OPTION, label: allLabel }, ...options],
    [allLabel, options]
  );

  return (
    <div className={cn('min-w-0', !isLabelHidden && 'space-y-1.5', className)}>
      <Label
        htmlFor={triggerId}
        className={isLabelHidden ? 'sr-only' : 'text-xs text-muted-foreground'}
      >
        {label}
      </Label>

      {isSearchable ? (
        <SearchableSelect
          id={triggerId}
          value={value}
          options={searchableOptions}
          className={triggerClass}
          onValueChange={onValueChange}
        />
      ) : (
        <Select value={value} onValueChange={onValueChange}>
          <SelectTrigger id={triggerId} className={triggerClass}>
            <SelectValue />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value={ALL_OPTION}>{allLabel}</SelectItem>

            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
};

const BillSort: FC<
  Record<'listing', BillListing> & Record<'refine', Refine>
> = ({ listing, refine }) => {
  const t = useTranslations('bills.sort');
  const sortId = useId();
  const SortOrderIcon =
    listing.sortOrder === 'asc' ? ArrowUpNarrowWide : ArrowDownWideNarrow;

  return (
    <div
      role="group"
      aria-label={t('label')}
      className="flex items-center gap-2 max-sm:w-full"
    >
      <Label htmlFor={sortId} className="sr-only">
        {t('by')}
      </Label>

      <Select
        value={listing.sortBy}
        onValueChange={(value) => {
          const field = SORT_FIELDS.find((sortField) => sortField === value);

          if (field !== undefined)
            refine({ sortBy: field, sortOrder: firstOrderOf(field) });
        }}
      >
        <SelectTrigger
          id={sortId}
          className="h-(--control-height) w-auto gap-1.5 max-sm:flex-1"
        >
          <span className="min-w-0 text-left">
            <span aria-hidden="true" className="mr-1.5 text-muted-foreground">
              {t('by')}
            </span>

            <SelectValue />
          </span>
        </SelectTrigger>

        <SelectContent>
          {SORT_FIELDS.map((field) => (
            <SelectItem key={field} value={field}>
              {t(`fields.${field}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <IconButton
        icon={SortOrderIcon}
        variant="outline"
        size="icon"
        label={t('descending')}
        aria-pressed={listing.sortOrder === 'desc'}
        onClick={() => refine({ sortOrder: REVERSED_ORDER[listing.sortOrder] })}
      />
    </div>
  );
};

export const BillFilters: FC<
  Record<'listing', BillListing> &
    Record<'refine', Refine> &
    Record<'searchField', ReactNode> &
    Record<'onClear', VoidFunction>
> = ({ listing, refine, searchField, onClear }) => {
  const t = useTranslations('bills.filters');
  const tChips = useTranslations('bills.filters.chips');
  const tFinances = useTranslations('finances');
  const tActions = useTranslations('common.actions');
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelFilterCount = PANEL_FILTERS.filter(
    (filter) => listing[filter] !== undefined
  ).length;
  const [isPanelOpen, setIsPanelOpen] = useState(() => panelFilterCount > 0);
  const format = useFormat();
  const activeFilters = useMemo(
    () => activeFiltersOf(listing, tChips, tFinances, format),
    [listing, tChips, tFinances, format]
  );
  const statusOptions = useMemo(
    () =>
      EXPENSE_STATUS_FILTERS.map((status) => ({
        value: status,
        label: tFinances(`statusFilters.${status}`)
      })),
    [tFinances]
  );
  const kindOptions = useMemo(
    () =>
      EXPENSE_KINDS.map((kind) => ({
        value: kind,
        label: tFinances(`kinds.${kind}`)
      })),
    [tFinances]
  );
  const categoryOptions = useMemo(
    () =>
      EXPENSE_CATEGORIES.map((category) => ({
        value: category,
        label: tFinances(`categories.${category}`)
      })),
    [tFinances]
  );
  const amountDecimals = currencyFractionDigits(
    listing.currency ?? DEFAULT_CURRENCY
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 basis-full xl:min-w-52 xl:basis-0 xl:flex-1">
          {searchField}
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto sm:min-w-0 sm:flex-1 xl:flex-none">
          <FilterSelect
            isLabelHidden
            label={t('status')}
            allLabel={t('allStatuses')}
            value={listing.status ?? ALL_OPTION}
            options={statusOptions}
            isActive={listing.status !== undefined}
            className="min-w-0 flex-1 sm:max-w-44 xl:w-44 xl:flex-none"
            onValueChange={(value) =>
              refine({
                status: EXPENSE_STATUS_FILTERS.find(
                  (status) => status === value
                )
              })
            }
          />

          <Button
            ref={toggleRef}
            variant="outline"
            size="sm"
            aria-expanded={isPanelOpen}
            aria-controls={panelId}
            className={cn(
              'shrink-0 gap-1.5',
              panelFilterCount > 0 && !isPanelOpen && ACTIVE_FILTER_CLASS
            )}
            onClick={() => setIsPanelOpen((isOpen) => !isOpen)}
          >
            <SlidersHorizontal aria-hidden="true" className="size-4" />

            <span>{t('more')}</span>

            {panelFilterCount > 0 && (
              <span className="rounded-full bg-primary px-1.5 text-xs leading-5 font-semibold text-primary-foreground tabular-nums">
                {t.rich('activeCount', {
                  count: panelFilterCount,
                  hidden: srOnly
                })}
              </span>
            )}
          </Button>
        </div>

        <BillSort listing={listing} refine={refine} />
      </div>

      <div
        id={panelId}
        hidden={!isPanelOpen}
        className="grid gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2 xl:grid-cols-3"
      >
        <FilterSelect
          label={t('kind')}
          allLabel={t('allKinds')}
          value={listing.kind ?? ALL_OPTION}
          options={kindOptions}
          isActive={listing.kind !== undefined}
          onValueChange={(value) =>
            refine({ kind: EXPENSE_KINDS.find((kind) => kind === value) })
          }
        />

        <FilterSelect
          label={t('category')}
          allLabel={t('allCategories')}
          value={listing.category ?? ALL_OPTION}
          options={categoryOptions}
          isActive={listing.category !== undefined}
          isSearchable
          className="xl:col-span-2"
          onValueChange={(value) =>
            refine({
              category: EXPENSE_CATEGORIES.find(
                (category) => category === value
              )
            })
          }
        />

        <DayFilter
          label={t('dueFrom')}
          value={listing.dueFrom}
          max={listing.dueTo}
          onChange={(dueFrom) => refine({ dueFrom })}
        />

        <DayFilter
          label={t('dueTo')}
          value={listing.dueTo}
          min={listing.dueFrom}
          onChange={(dueTo) => refine({ dueTo })}
        />

        <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:col-span-2 xl:col-span-1">
          <AmountFilter
            label={t('minAmount')}
            value={listing.minAmount}
            decimals={amountDecimals}
            limit={
              listing.maxAmount === undefined
                ? undefined
                : { side: 'max', value: listing.maxAmount }
            }
            onCommit={(minAmount) => refine({ minAmount })}
          />

          <AmountFilter
            label={t('maxAmount')}
            value={listing.maxAmount}
            decimals={amountDecimals}
            limit={
              listing.minAmount === undefined
                ? undefined
                : { side: 'min', value: listing.minAmount }
            }
            onCommit={(maxAmount) => refine({ maxAmount })}
          />
        </div>
      </div>

      {hasRefinementIn(listing) && (
        <div
          role="group"
          aria-label={t('inForce')}
          className="flex flex-wrap items-center gap-2"
        >
          {activeFilters.map(({ label, refinement }) => (
            <Button
              key={label}
              variant="outline"
              size="xs"
              className={cn('gap-1.5 font-normal', ACTIVE_FILTER_CLASS)}
              onClick={() => {
                refine(refinement);
                toggleRef.current?.focus();
              }}
            >
              {label}

              <X aria-hidden="true" className="size-3.5" />

              <span className="sr-only">{t('remove')}</span>
            </Button>
          ))}

          <Button
            variant="ghost"
            size="xs"
            className="gap-1.5 text-muted-foreground"
            onClick={onClear}
          >
            <X aria-hidden="true" className="size-4" />

            {tActions('clearAll')}
          </Button>
        </div>
      )}
    </div>
  );
};
