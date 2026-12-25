import { useId, useState, type FC, type ReactNode } from 'react';

import Link from 'next/link';

import { useTranslations } from 'use-intl';

import type { CalendarMonth } from '@/app/api/v1/finances';
import { Money } from '@/components/financial';
import {
  Button,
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
import { roundCeilingOf } from '@/lib/chart-scale';
import { isNonzeroDecimal } from '@/lib/decimal';
import { cn } from '@/lib/utils';
import type { DecimalString } from '@/types';

export type ChartSeries<Key extends string> = Record<'key', Key> &
  Record<'label', string> &
  Record<'color', string>;

export type MonthColumn<Key extends string> = Record<'month', CalendarMonth> &
  Record<'values', Record<Key, DecimalString>> &
  Partial<Record<'href', string>>;

type MonthColumnChartProps<Key extends string> = {
  title: string;
  currency: string;
  series: ReadonlyArray<ChartSeries<Key>>;
  columns: ReadonlyArray<MonthColumn<Key>>;
  layout: 'grouped' | 'stacked';
  linkLabel?: string;
};

export type CategoryBar = Record<'key' | 'label' | 'color', string> &
  Record<'value', DecimalString> &
  Record<'share', DecimalString | null> &
  Partial<Record<'href' | 'detail', string>> &
  Partial<Record<'icon', ReactNode>>;

const DENSE_COLUMN_COUNT = 12;

const COLUMN_GAP_CLASS = 'gap-1 @md:gap-2';
const DENSE_COLUMN_GAP_CLASS = 'gap-0.5 @md:gap-1 @xl:gap-2';

const MONTH_LABEL_CLASSES = {
  short: '@max-[1.75rem]:hidden',
  narrow: '@min-[1.75rem]:hidden'
};
const DENSE_MONTH_LABEL_CLASSES = {
  short: '@max-[1.25rem]:hidden',
  narrow: '@min-[1.25rem]:hidden'
};

const columnCentreOf = (index: number, count: number) =>
  `${((index + 0.5) / count) * 100}%`;

const highestOf = (amounts: ReadonlyArray<number>) => Math.max(0, ...amounts);

const percentOfScale = (amount: number, top: number) =>
  top === 0 ? 0 : Math.max(0, (amount / top) * 100);

const sumOfValues = (values: ReadonlyArray<DecimalString>) =>
  values.reduce((total, value) => total + Number(value), 0);

const SeriesLegend: FC<
  Record<
    'series',
    ReadonlyArray<Pick<ChartSeries<string>, 'key' | 'label' | 'color'>>
  >
> = ({ series }) => (
  <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
    {series.map(({ key, label, color }) => (
      <li key={key} className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className={cn('size-2.5 shrink-0 rounded-[2px]', color)}
        />

        {label}
      </li>
    ))}
  </ul>
);

const ColumnTooltip = <Key extends string>({
  column,
  series,
  currency,
  centre,
  linkLabel
}: Record<'column', MonthColumn<Key>> &
  Record<'series', ReadonlyArray<ChartSeries<Key>>> &
  Record<'currency' | 'centre', string> &
  Partial<Record<'linkLabel', string>>) => {
  const { formatCalendarMonth, formatMoney } = useFormat();

  return (
    <div
      aria-hidden="true"
      style={{ left: centre, translate: `-${centre} 0` }}
      className="pointer-events-none invisible absolute bottom-full z-10 mb-2 w-max min-w-[min(10rem,100%)] max-w-full space-y-1 rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground opacity-0 shadow-elevated transition-opacity group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100"
    >
      <p className="font-semibold">
        {formatCalendarMonth(column.month) ?? column.month}
      </p>

      {series.map(({ key, label, color }) => (
        <p
          key={key}
          className="flex flex-wrap items-center justify-between gap-x-4"
        >
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span
              aria-hidden="true"
              className={cn('size-2 rounded-[2px]', color)}
            />

            {label}
          </span>

          <span className="font-medium tabular-nums">
            {formatMoney(column.values[key], currency)}
          </span>
        </p>
      ))}

      {column.href !== undefined && linkLabel !== undefined && (
        <p className="pt-1 text-muted-foreground">{linkLabel}</p>
      )}
    </div>
  );
};

const ColumnMarks = <Key extends string>({
  column,
  series,
  layout,
  top
}: Record<'column', MonthColumn<Key>> &
  Record<'series', ReadonlyArray<ChartSeries<Key>>> &
  Record<'layout', MonthColumnChartProps<Key>['layout']> &
  Record<'top', number>) => {
  if (layout === 'grouped')
    return (
      <div className="flex h-full w-full items-end justify-center gap-0.5">
        {series.map(({ key, color }) => {
          const value = column.values[key];

          return (
            <span
              key={key}
              style={{ height: `${percentOfScale(Number(value), top)}%` }}
              className={cn(
                'w-full max-w-6 origin-bottom rounded-t-[4px] motion-safe:animate-column-grow',
                isNonzeroDecimal(value) && 'min-h-0.5',
                color
              )}
            />
          );
        })}
      </div>
    );

  const shown = series.filter(({ key }) =>
    isNonzeroDecimal(column.values[key])
  );
  const total = sumOfValues(shown.map(({ key }) => column.values[key]));

  return (
    <div className="flex h-full w-full items-end justify-center">
      <div
        style={{ height: `${percentOfScale(total, top)}%` }}
        className="flex w-full origin-bottom motion-safe:animate-column-grow max-w-6 flex-col-reverse gap-0.5"
      >
        {shown.map(({ key, color }, index) => (
          <span
            key={key}
            style={{ flexGrow: Number(column.values[key]) }}
            className={cn(
              'min-h-0.5 basis-0',
              index === shown.length - 1 && 'rounded-t-[4px]',
              color
            )}
          />
        ))}
      </div>
    </div>
  );
};

const ChartTable = <Key extends string>({
  title,
  currency,
  series,
  columns
}: Pick<
  MonthColumnChartProps<Key>,
  'title' | 'currency' | 'series' | 'columns'
>) => {
  const t = useTranslations('finances.charts');
  const { formatCalendarMonth } = useFormat();

  return (
    <Table label={t('table', { title })}>
      <TableCaption className="sr-only">
        {t('caption', { title, currency })}
      </TableCaption>

      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>{t('month')}</TableHead>

          {series.map(({ key, label }) => (
            <TableHead key={key} className="text-right whitespace-nowrap">
              {label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>

      <TableBody>
        {columns.map((column) => (
          <TableRow key={column.month}>
            <TableRowHeader className="whitespace-nowrap">
              {column.href === undefined ? (
                (formatCalendarMonth(column.month) ?? column.month)
              ) : (
                <Link
                  href={column.href}
                  className="rounded-sm hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus"
                >
                  {formatCalendarMonth(column.month) ?? column.month}
                </Link>
              )}
            </TableRowHeader>

            {series.map(({ key }) => (
              <TableCell
                key={key}
                className="text-right whitespace-nowrap tabular-nums"
              >
                <Money value={column.values[key]} currency={currency} />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};

export const MonthColumnChart = <Key extends string>({
  title,
  currency,
  series,
  columns,
  layout,
  linkLabel
}: MonthColumnChartProps<Key>) => {
  const t = useTranslations('finances.charts');
  const {
    formatCalendarMonth,
    formatCompactMoney,
    formatMoney,
    formatNarrowCalendarMonth,
    formatShortCalendarMonth
  } = useFormat();
  const tableId = useId();
  const [isTableShown, setIsTableShown] = useState(false);

  const top = roundCeilingOf(
    highestOf(
      columns.flatMap(({ values }) => {
        const amounts = series.map(({ key }) => values[key]);

        return layout === 'stacked'
          ? [sumOfValues(amounts)]
          : amounts.map(Number);
      })
    )
  );

  const isDense = columns.length > DENSE_COLUMN_COUNT;
  const gapClass = isDense ? DENSE_COLUMN_GAP_CLASS : COLUMN_GAP_CLASS;
  const labelClasses = isDense
    ? DENSE_MONTH_LABEL_CLASSES
    : MONTH_LABEL_CLASSES;

  const describe = (column: MonthColumn<Key>) =>
    t('column', {
      month: formatCalendarMonth(column.month) ?? column.month,
      values: series
        .map(({ key, label }) =>
          t('columnValue', {
            label,
            amount: formatMoney(column.values[key], currency)
          })
        )
        .join(', ')
    });

  return (
    <figure className="@container flex flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SeriesLegend series={series} />

        <Button
          variant="ghost"
          size="xs"
          className="-mr-2.5 ml-auto"
          aria-expanded={isTableShown}
          aria-controls={tableId}
          onClick={() => setIsTableShown((isShown) => !isShown)}
        >
          {isTableShown ? t('hideTable') : t('showTable')}
        </Button>
      </div>

      <div className="grid flex-1 grid-cols-[auto_minmax(0,1fr)] grid-rows-[auto_1fr_auto] @md:gap-x-2">
        <div
          aria-hidden="true"
          className={cn(
            'col-start-1 row-start-2 flex flex-col text-right text-[0.6875rem] text-muted-foreground tabular-nums @max-md:hidden',
            top > 0 ? 'justify-between' : 'justify-end'
          )}
        >
          {top > 0 && (
            <>
              <span className="-translate-y-1/2">
                {formatCompactMoney(top, currency)}
              </span>

              <span>{formatCompactMoney(top / 2, currency)}</span>
            </>
          )}

          <span className="translate-y-1/2">
            {formatCompactMoney(0, currency)}
          </span>
        </div>

        <p
          aria-hidden="true"
          className="col-start-2 row-start-1 mb-1 text-[0.6875rem] text-muted-foreground tabular-nums @md:hidden"
        >
          {formatCompactMoney(top, currency)}
        </p>

        <div className="relative col-start-2 row-start-2 min-h-44">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 border-t border-border/60"
          />

          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-1/2 border-t border-border/60"
          />

          <ul
            className={cn(
              'group/columns relative flex h-full items-end border-b border-border',
              gapClass
            )}
          >
            {columns.map((column, index) => {
              const marks = (
                <>
                  <ColumnMarks
                    column={column}
                    series={series}
                    layout={layout}
                    top={top}
                  />

                  <ColumnTooltip
                    column={column}
                    series={series}
                    currency={currency}
                    centre={columnCentreOf(index, columns.length)}
                    linkLabel={linkLabel}
                  />
                </>
              );
              const markClass =
                'group flex h-full min-w-0 flex-1 rounded-t-sm outline-hidden hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-focus';

              return (
                <li
                  key={column.month}
                  className="flex h-full min-w-0 flex-1 transition-opacity duration-150 pointer-fine:not-hover:group-has-[li:hover]/columns:opacity-45"
                >
                  {column.href === undefined ? (
                    <span
                      role="img"
                      aria-label={describe(column)}
                      className={markClass}
                    >
                      {marks}
                    </span>
                  ) : (
                    <Link
                      href={column.href}
                      aria-label={
                        linkLabel === undefined
                          ? describe(column)
                          : t('columnWithLink', {
                              description: describe(column),
                              link: linkLabel
                            })
                      }
                      className={markClass}
                    >
                      {marks}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        <div
          aria-hidden="true"
          className={cn(
            'col-start-2 row-start-3 mt-1.5 flex text-[0.6875rem] text-muted-foreground',
            gapClass
          )}
        >
          {columns.map(({ month }, index) => (
            <span
              key={month}
              className="@container flex min-w-0 flex-1 justify-center whitespace-nowrap"
            >
              {(!isDense || index % 2 === 0) && (
                <>
                  <span className={labelClasses.short}>
                    {formatShortCalendarMonth(month)}
                  </span>

                  <span className={labelClasses.narrow}>
                    {formatNarrowCalendarMonth(month)}
                  </span>
                </>
              )}
            </span>
          ))}
        </div>
      </div>

      <div id={tableId} hidden={!isTableShown}>
        {isTableShown && (
          <ChartTable
            title={title}
            currency={currency}
            series={series}
            columns={columns}
          />
        )}
      </div>
    </figure>
  );
};

export const CategoryBars: FC<
  Record<'bars', ReadonlyArray<CategoryBar>> & Record<'currency', string>
> = ({ bars, currency }) => {
  const { formatPercent } = useFormat();
  const highest = highestOf(bars.map(({ value }) => Number(value)));

  return (
    <ul className="space-y-2">
      {bars.map(({ key, label, value, share, href, detail, color, icon }) => {
        const content = (
          <>
            {icon}

            <span className="block min-w-0 flex-1 space-y-1.5">
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 font-medium">{label}</span>

                <span className="shrink-0 tabular-nums">
                  <Money value={value} currency={currency} />

                  {share !== null && (
                    <span className="ml-1.5 text-xs text-muted-foreground">
                      {formatPercent(share)}
                    </span>
                  )}
                </span>
              </span>

              <span
                aria-hidden="true"
                className="block h-2 rounded-full bg-muted"
              >
                <span
                  style={{
                    width: `${percentOfScale(Number(value), highest)}%`
                  }}
                  className={cn(
                    'block h-full origin-left rounded-full motion-safe:animate-bar-grow',
                    color,
                    isNonzeroDecimal(value) && 'min-w-1'
                  )}
                />
              </span>

              {detail !== undefined && (
                <span className="block text-xs text-muted-foreground">
                  {detail}
                </span>
              )}
            </span>
          </>
        );

        return (
          <li key={key}>
            {href === undefined ? (
              <div className="flex items-center gap-3 py-1">{content}</div>
            ) : (
              <Link
                href={href}
                className="-mx-2 flex items-center gap-3 rounded-md px-2 py-1 outline-hidden transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-focus"
              >
                {content}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
};
