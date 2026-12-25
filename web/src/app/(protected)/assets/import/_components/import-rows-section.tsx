import {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FC
} from 'react';

import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { ImportPreviewRow } from '@/app/api/v1/transaction-imports';
import { TRANSACTION_IMPORT, TRANSACTION_TYPE_TONES } from '@/common/constants';
import { EmptyState } from '@/components/data-state';
import { Price, Quantity, UnavailableValue } from '@/components/financial';
import { PageNavigation } from '@/components/page-navigation';
import { SectionHeader } from '@/components/section-header';
import {
  Button,
  Card,
  CardContent,
  Label,
  SegmentedControl,
  SegmentedControlItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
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
import { FIRST_PAGE } from '@/lib/pagination';
import {
  costsOf,
  IMPORT_ROW_FILTERS,
  isSelectableRow,
  rowIdOf,
  rowsMatching,
  type ImportRowFilter
} from '@/lib/transaction-import';
import { cn } from '@/lib/utils';

import {
  ImportStatusBadge,
  rowNotesOf,
  rowReferenceOf
} from './import-display';

type ImportRowsSectionProps = Record<'rows', Array<ImportPreviewRow>> &
  Record<'selection', ReadonlySet<string>> &
  Record<'isLocked', boolean> &
  Record<'onSelectionChange', (selection: ReadonlySet<string>) => void>;

const COLUMN_COUNT = 9;

const CHECKBOX_CLASS =
  'size-4 shrink-0 cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-40';

const CHECKBOX_LABEL_CLASS =
  '-m-2 inline-flex size-10 cursor-pointer items-center justify-center has-disabled:cursor-not-allowed sm:m-0 sm:size-auto';

const SelectAllCheckbox: FC<
  Record<'label', string> &
    Record<'checked' | 'indeterminate' | 'disabled', boolean> &
    Record<'onChange', VoidFunction>
> = ({ label, checked, indeterminate, disabled, onChange }) => {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <label className={CHECKBOX_LABEL_CLASS}>
      <input
        ref={ref}
        type="checkbox"
        aria-label={label}
        checked={checked}
        disabled={disabled}
        className={CHECKBOX_CLASS}
        onChange={onChange}
      />
    </label>
  );
};

const OriginalRow: FC<Record<'row', ImportPreviewRow>> = ({ row }) => {
  const t = useTranslations('imports.rows');

  return (
    <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
      <p className="text-xs font-medium text-muted-foreground uppercase">
        {t('original')}
      </p>

      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(row.cells).map(([header, value]) => (
          <div key={header} className="min-w-0">
            <dt className="text-xs text-muted-foreground wrap-anywhere">
              {header}
            </dt>

            <dd className="wrap-anywhere">
              {value === '' ? (
                <span className="text-muted-foreground">{t('emptyCell')}</span>
              ) : (
                value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
};

export const ImportRowsSection: FC<ImportRowsSectionProps> = ({
  rows,
  selection,
  isLocked,
  onSelectionChange
}) => {
  const t = useTranslations('imports.rows');
  const tAssets = useTranslations('imports.assets');
  const tTypes = useTranslations('transactions.types');
  const { formatCalendarDay, formatPrice, formatQuantity } = useFormat();
  const headingId = useId();
  const filterSelectId = useId();
  const [filter, setFilter] = useState<ImportRowFilter>('all');
  const [requestedPage, setRequestedPage] = useState(FIRST_PAGE);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  const filterCounts = useMemo(
    () =>
      Object.fromEntries(
        IMPORT_ROW_FILTERS.map((option) => [
          option,
          rowsMatching(rows, option, selection).length
        ])
      ) as Record<ImportRowFilter, number>,
    [rows, selection]
  );

  const filteredRows = useMemo(
    () => rowsMatching(rows, filter, selection),
    [rows, filter, selection]
  );
  const totalPages = Math.max(
    FIRST_PAGE,
    Math.ceil(filteredRows.length / TRANSACTION_IMPORT.RowsPageSize)
  );
  const page = Math.min(requestedPage, totalPages);
  const pageRows = useMemo(
    () =>
      filteredRows.slice(
        (page - 1) * TRANSACTION_IMPORT.RowsPageSize,
        page * TRANSACTION_IMPORT.RowsPageSize
      ),
    [filteredRows, page]
  );

  const selectableKeys = useMemo(
    () =>
      filteredRows.flatMap((row) => (isSelectableRow(row) ? [row.key] : [])),
    [filteredRows]
  );
  const checkedCount = useMemo(
    () => selectableKeys.filter((key) => selection.has(key)).length,
    [selectableKeys, selection]
  );
  const isEveryChecked =
    selectableKeys.length > 0 && checkedCount === selectableKeys.length;

  const chooseFilter = (option: ImportRowFilter) => {
    setFilter(option);
    setRequestedPage(FIRST_PAGE);
  };

  const changeSelection = (keys: ReadonlyArray<string>, isChecked: boolean) => {
    const next = new Set(selection);

    for (const key of keys)
      if (isChecked) next.add(key);
      else next.delete(key);

    onSelectionChange(next);
  };

  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <Card frame="open">
        <SectionHeader
          id={headingId}
          title={t('title')}
          description={t('description')}
        />

        <CardContent className="space-y-4">
          <fieldset className="min-w-0 max-md:hidden">
            <legend className="sr-only">{t('filters.label')}</legend>

            <SegmentedControl className="w-fit">
              {IMPORT_ROW_FILTERS.map((option) => (
                <SegmentedControlItem
                  key={option}
                  name={`${headingId}-filter`}
                  value={option}
                  checked={filter === option}
                  onChange={() => chooseFilter(option)}
                >
                  <span>{t(`filters.${option}`)}</span>

                  <span className="ml-1.5 text-xs text-muted-foreground tabular-nums">
                    {filterCounts[option]}
                  </span>
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          </fieldset>

          <div className="flex items-center gap-2 md:hidden">
            <Label
              htmlFor={filterSelectId}
              className="shrink-0 text-sm font-normal text-muted-foreground"
            >
              {t('filters.label')}
            </Label>

            <Select
              value={filter}
              onValueChange={(value) => {
                const option = IMPORT_ROW_FILTERS.find(
                  (candidate) => candidate === value
                );

                if (option !== undefined) chooseFilter(option);
              }}
            >
              <SelectTrigger
                id={filterSelectId}
                className="min-w-0 flex-1 sm:max-w-xs"
              >
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                {IMPORT_ROW_FILTERS.map((option) => (
                  <SelectItem key={option} value={option}>
                    <span>{t(`filters.${option}`)}</span>

                    <span className="ml-1.5 text-xs text-muted-foreground tabular-nums">
                      ({filterCounts[option]})
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {filteredRows.length === 0 ? (
            <EmptyState message={t('empty')} />
          ) : (
            <>
              <Table label={t('label')}>
                <TableCaption className="sr-only">{t('caption')}</TableCaption>

                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <SelectAllCheckbox
                        label={t('selectAll')}
                        checked={isEveryChecked}
                        indeterminate={checkedCount > 0 && !isEveryChecked}
                        disabled={isLocked || selectableKeys.length === 0}
                        onChange={() =>
                          changeSelection(selectableKeys, !isEveryChecked)
                        }
                      />
                    </TableHead>

                    <TableHead className="max-sm:hidden">
                      {t('columns.row')}
                    </TableHead>

                    <TableHead className="max-md:hidden">
                      {t('columns.date')}
                    </TableHead>

                    <TableHead className="max-sm:hidden">
                      {t('columns.type')}
                    </TableHead>

                    <TableHead>{t('columns.asset')}</TableHead>

                    <TableHead className="text-right max-sm:hidden">
                      {t('columns.quantity')}
                    </TableHead>

                    <TableHead className="text-right max-md:hidden">
                      {t('columns.unitPrice')}
                    </TableHead>

                    <TableHead className="text-right max-lg:hidden">
                      {t('columns.costs')}
                    </TableHead>

                    <TableHead>{t('columns.status')}</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {pageRows.map((row) => {
                    const rowId = rowIdOf(row);
                    const originalPanelId = `${headingId}-row-${rowId}`;
                    const reference = rowReferenceOf(row, tAssets);
                    const isExpanded = expandedRowId === rowId;
                    const notes = rowNotesOf(row, t);
                    const { entry } = row;
                    const entryCosts = entry !== null ? costsOf(entry) : null;
                    const hasEntryCosts =
                      entryCosts !== null && isNonzeroDecimal(entryCosts);
                    const isChecked =
                      row.key !== null && selection.has(row.key);

                    return (
                      <Fragment key={rowId}>
                        <TableRow
                          data-state={isChecked ? 'selected' : undefined}
                          className={cn(isExpanded && 'border-b-0')}
                        >
                          <TableCell className="align-top">
                            {isSelectableRow(row) && (
                              <label className={CHECKBOX_LABEL_CLASS}>
                                <input
                                  type="checkbox"
                                  aria-label={t('selectRow', {
                                    row: reference
                                  })}
                                  checked={isChecked}
                                  disabled={isLocked}
                                  className={CHECKBOX_CLASS}
                                  onChange={(event) =>
                                    changeSelection(
                                      [row.key],
                                      event.target.checked
                                    )
                                  }
                                />
                              </label>
                            )}
                          </TableCell>

                          <TableCell className="align-top whitespace-nowrap max-sm:hidden">
                            <Button
                              variant="ghost"
                              size="xxs"
                              className="-ml-2 gap-1 font-normal text-muted-foreground"
                              aria-expanded={isExpanded}
                              aria-controls={originalPanelId}
                              aria-label={
                                isExpanded
                                  ? t('hideOriginal', { row: reference })
                                  : t('showOriginal', { row: reference })
                              }
                              onClick={() =>
                                setExpandedRowId(isExpanded ? null : rowId)
                              }
                            >
                              <ChevronDown
                                aria-hidden="true"
                                className={cn(
                                  'size-3.5 transition-transform',
                                  isExpanded && 'rotate-180'
                                )}
                              />

                              {reference}
                            </Button>
                          </TableCell>

                          <TableCell className="align-top whitespace-nowrap max-md:hidden">
                            {entry === null ? (
                              <UnavailableValue />
                            ) : (
                              <time dateTime={entry.tradeDate}>
                                {formatCalendarDay(entry.tradeDate) ??
                                  entry.tradeDate}
                              </time>
                            )}
                          </TableCell>

                          <TableCell
                            className={cn(
                              'align-top whitespace-nowrap max-sm:hidden',
                              entry !== null &&
                                TRANSACTION_TYPE_TONES[entry.type]
                            )}
                          >
                            {entry === null ? (
                              <UnavailableValue />
                            ) : (
                              tTypes(entry.type)
                            )}
                          </TableCell>

                          <TableRowHeader className="align-top">
                            <div className="flex min-w-0 flex-col items-start gap-0.5">
                              <span className="font-medium">
                                {entry?.symbol ?? <UnavailableValue />}
                              </span>

                              {entry !== null && (
                                <>
                                  <span className="flex flex-wrap items-center gap-x-1.5 text-xs sm:hidden">
                                    <span
                                      className={
                                        TRANSACTION_TYPE_TONES[entry.type]
                                      }
                                    >
                                      {tTypes(entry.type)}
                                    </span>

                                    <span
                                      aria-hidden="true"
                                      className="text-muted-foreground"
                                    >
                                      ·
                                    </span>

                                    <time
                                      dateTime={entry.tradeDate}
                                      className="text-muted-foreground"
                                    >
                                      {formatCalendarDay(entry.tradeDate) ??
                                        entry.tradeDate}
                                    </time>
                                  </span>

                                  <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground tabular-nums sm:hidden">
                                    <span className="whitespace-nowrap">
                                      <Quantity value={entry.quantity} />

                                      {' × '}

                                      {entry.currency ? (
                                        <Price
                                          exact
                                          value={entry.unitPrice}
                                          currency={entry.currency}
                                        />
                                      ) : (
                                        <Quantity value={entry.unitPrice} />
                                      )}
                                    </span>

                                    {hasEntryCosts && entryCosts !== null && (
                                      <span className="whitespace-nowrap">
                                        {t('costsInline', {
                                          costs: entry.currency
                                            ? formatPrice(
                                                entryCosts,
                                                entry.currency
                                              )
                                            : formatQuantity(entryCosts)
                                        })}
                                      </span>
                                    )}
                                  </span>

                                  <time
                                    dateTime={entry.tradeDate}
                                    className="text-xs text-muted-foreground max-sm:hidden md:hidden"
                                  >
                                    {formatCalendarDay(entry.tradeDate) ??
                                      entry.tradeDate}
                                  </time>
                                </>
                              )}

                              <Button
                                variant="ghost"
                                size="xxs"
                                className="-ml-2 mt-0.5 gap-1 font-normal text-muted-foreground sm:hidden"
                                aria-expanded={isExpanded}
                                aria-controls={originalPanelId}
                                aria-label={
                                  isExpanded
                                    ? t('hideOriginal', { row: reference })
                                    : t('showOriginal', { row: reference })
                                }
                                onClick={() =>
                                  setExpandedRowId(isExpanded ? null : rowId)
                                }
                              >
                                <ChevronDown
                                  aria-hidden="true"
                                  className={cn(
                                    'size-3.5 transition-transform',
                                    isExpanded && 'rotate-180'
                                  )}
                                />

                                {reference}
                              </Button>
                            </div>
                          </TableRowHeader>

                          <TableCell className="text-right align-top max-sm:hidden">
                            <Quantity value={entry?.quantity} />
                          </TableCell>

                          <TableCell className="text-right align-top whitespace-nowrap max-md:hidden">
                            {entry?.currency ? (
                              <Price
                                exact
                                value={entry.unitPrice}
                                currency={entry.currency}
                              />
                            ) : (
                              <Quantity value={entry?.unitPrice} />
                            )}
                          </TableCell>

                          <TableCell className="text-right align-top whitespace-nowrap max-lg:hidden">
                            {entry !== null &&
                            hasEntryCosts &&
                            entryCosts !== null ? (
                              entry.currency ? (
                                <Price
                                  exact
                                  value={entryCosts}
                                  currency={entry.currency}
                                />
                              ) : (
                                <Quantity value={entryCosts} />
                              )
                            ) : (
                              <UnavailableValue />
                            )}
                          </TableCell>

                          <TableCell className="min-w-36 align-top lg:min-w-52">
                            <div className="space-y-1">
                              <ImportStatusBadge status={row.status} />

                              {notes.length > 0 && (
                                <ul className="space-y-0.5 text-xs text-muted-foreground">
                                  {notes.map((note) => (
                                    <li key={note}>{note}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>

                        {isExpanded && (
                          <TableRow
                            id={originalPanelId}
                            className="hover:bg-transparent"
                          >
                            <TableCell colSpan={COLUMN_COUNT} className="pt-0">
                              <OriginalRow row={row} />
                            </TableCell>
                          </TableRow>
                        )}
                      </Fragment>
                    );
                  })}
                </TableBody>
              </Table>

              {totalPages > FIRST_PAGE && (
                <PageNavigation
                  label={t('pages')}
                  page={page}
                  totalPages={totalPages}
                  onPageChange={setRequestedPage}
                />
              )}
            </>
          )}
        </CardContent>
      </Card>
    </section>
  );
};
