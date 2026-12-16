import { useId, useMemo, useState, type FC } from 'react';

import { useTranslations } from 'use-intl';

import type {
  PriceChange,
  PriceClose,
  PriceIndicators
} from '@/app/api/v1/portfolio';
import { signOf, type ValueSign } from '@/common/utils';
import { ErrorState, LoadingState } from '@/components/data-state';
import {
  HEADLINE_VALUE_CLASS,
  Metric,
  METRIC_ROW_CLASS,
  Price,
  ProfitLoss,
  PROMINENT_VALUE_CLASS,
  Trend
} from '@/components/financial';
import { SeriesChart, type SeriesTone } from '@/components/series-chart';
import { Skeleton } from '@/components/ui';
import { useFormat } from '@/i18n/format';
import { APPEAR_CLASS } from '@/lib/motion';
import { cn } from '@/lib/utils';

import {
  DetailSection,
  type IndicatorsQueryProps,
  type PositionSectionProps
} from './detail-section';

type MarketSectionProps = PositionSectionProps & IndicatorsQueryProps;

type PriceIndicatorsProps = Record<'prices', PriceIndicators>;

type OpenedPriceChange = Extract<PriceChange, Record<'openedOn', string>>;

type PriceChartProps = Record<'closes', ReadonlyArray<PriceClose>> &
  Record<'currency', string> &
  Record<'tone', SeriesTone> &
  Partial<Record<'className', string>>;

const WHOLE_BAR_PERCENT = 100;

const FLAT_YEAR_PLACEMENT = 0.5;

const CHANGE_TONES: Record<ValueSign, SeriesTone> = {
  negative: 'negative',
  zero: 'primary',
  positive: 'positive'
};

const WHOLE_HISTORY_KEY = 'whole-history';

const closePlacementOf = ({ close, yearLow, yearHigh }: PriceIndicators) => {
  const low = Number(yearLow);
  const span = Number(yearHigh) - low;

  if (span <= 0) return FLAT_YEAR_PLACEMENT;

  return Math.max(0, Math.min(1, (Number(close) - low) / span));
};

const YearRange: FC<PriceIndicatorsProps> = ({ prices }) => {
  const t = useTranslations('investments.asset.market');
  const { formatPercent } = useFormat();
  const { currency, yearLow, yearHigh } = prices;
  const placement = closePlacementOf(prices);
  const closeOffset = `${placement * WHOLE_BAR_PERCENT}%`;

  return (
    <div className="space-y-3">
      <h3 className="text-sm text-muted-foreground">{t('yearRange')}</h3>

      <div
        role="img"
        aria-label={t('yearRangePosition', {
          percent: formatPercent(placement)
        })}
        className="relative h-1.5 rounded-full bg-muted"
      >
        <span
          className="absolute inset-y-0 left-0 rounded-full bg-primary/30"
          style={{ width: closeOffset }}
        />

        <span
          className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-background"
          style={{ left: closeOffset }}
        />
      </div>

      <dl className="flex justify-between gap-4">
        <Metric label={t('yearLow')}>
          <Price value={yearLow} currency={currency} />
        </Metric>

        <Metric label={t('yearHigh')} className="text-right">
          <Price value={yearHigh} currency={currency} />
        </Metric>
      </dl>
    </div>
  );
};

const longestChangeOf = (changes: ReadonlyArray<PriceChange>) =>
  changes.reduce<OpenedPriceChange | undefined>(
    (longest, change) =>
      change.openedOn !== undefined &&
      (longest === undefined || change.openedOn <= longest.openedOn)
        ? change
        : longest,
    undefined
  );

const PriceChart: FC<PriceChartProps> = ({
  closes,
  currency,
  tone,
  className
}) => {
  const t = useTranslations('investments.asset.market');
  const { formatSeriesDay, formatUnitAmount } = useFormat();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const values = useMemo(() => closes.map(({ close }) => close), [closes]);

  const first = closes[0];
  const last = closes[closes.length - 1];
  const active = closes.at(activeIndex ?? -1) ?? last;

  return (
    <figure className={cn('space-y-2', APPEAR_CLASS, className)}>
      <SeriesChart
        values={values}
        activeIndex={activeIndex}
        onActiveIndexChange={setActiveIndex}
        tone={tone}
        baseline={first.close}
        className="h-36"
        label={t('chartLabel')}
        describePoint={(index) =>
          t('closeOn', {
            price: formatUnitAmount(closes[index].close, currency),
            day: formatSeriesDay(closes[index].closedOn)
          })
        }
        tooltip={
          <>
            <p className="font-medium">{formatSeriesDay(active.closedOn)}</p>

            <p>
              <Price value={active.close} currency={currency} />
            </p>
          </>
        }
      />

      <figcaption className="flex justify-between gap-4 text-xs text-muted-foreground">
        <span className="sr-only">
          {t('closesBetween', {
            firstPrice: formatUnitAmount(first.close, currency),
            firstDay: formatSeriesDay(first.closedOn),
            lastPrice: formatUnitAmount(last.close, currency),
            lastDay: formatSeriesDay(last.closedOn)
          })}
        </span>

        <time aria-hidden="true" dateTime={first.closedOn}>
          {formatSeriesDay(first.closedOn)}
        </time>

        <time aria-hidden="true" dateTime={last.closedOn}>
          {formatSeriesDay(last.closedOn)}
        </time>
      </figcaption>
    </figure>
  );
};

const PriceMovement: FC<PriceIndicatorsProps> = ({ prices }) => {
  const t = useTranslations('investments');
  const { formatSeriesDay } = useFormat();
  const { currency, close, closedOn, changes, closes } = prices;
  const rangeInputName = useId();
  const [selectedRange, setSelectedRange] = useState(
    () => longestChangeOf(changes)?.range
  );
  const selected = changes.find(
    (change): change is OpenedPriceChange =>
      change.range === selectedRange && change.openedOn !== undefined
  );
  const chartCloses = useMemo(
    () =>
      selected === undefined
        ? closes
        : closes.filter((dayClose) => dayClose.closedOn >= selected.openedOn),
    [closes, selected]
  );

  return (
    <div className={cn('space-y-4 border-t pt-5', APPEAR_CLASS)}>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <fieldset className="min-w-0 xl:col-start-1 xl:row-start-1">
          <legend className="mb-3 text-sm text-muted-foreground">
            {t('asset.market.priceChange')}
          </legend>

          <div className="flex flex-wrap gap-2">
            {changes.map(({ range, change }) => (
              <label
                key={range}
                className="block min-w-[5.25rem] flex-1 cursor-pointer space-y-1 rounded-lg border border-transparent bg-muted px-2 py-2 ring-offset-background transition-colors hover:border-input has-checked:border-primary/40 has-checked:bg-primary/10 has-focus-visible:ring-2 has-focus-visible:ring-focus has-focus-visible:ring-offset-2 has-disabled:cursor-not-allowed has-disabled:opacity-50 has-disabled:hover:border-transparent sm:px-2.5"
              >
                <input
                  type="radio"
                  name={rangeInputName}
                  value={range}
                  checked={range === selectedRange}
                  disabled={change === undefined}
                  onChange={() => setSelectedRange(range)}
                  className="sr-only"
                />

                <span className="block text-sm text-muted-foreground">
                  {t(`performance.ranges.${range}`)}
                </span>

                <span className="block text-sm font-semibold tabular-nums sm:text-base">
                  <Trend value={change} hasArrow={false} />
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {chartCloses.length > 1 && (
          <PriceChart
            key={selectedRange ?? WHOLE_HISTORY_KEY}
            closes={chartCloses}
            currency={currency}
            tone={
              selected === undefined
                ? 'primary'
                : CHANGE_TONES[signOf(selected.change)]
            }
            className="xl:col-span-2 xl:row-start-2"
          />
        )}

        <div className="xl:col-start-2 xl:row-start-1">
          <YearRange prices={prices} />
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {t.rich('asset.market.changesSince', {
          day: formatSeriesDay(closedOn),
          price: () => <Price value={close} currency={currency} />,
          closed: (chunks) => <time dateTime={closedOn}>{chunks}</time>
        })}
      </p>
    </div>
  );
};

const PriceHistory: FC<IndicatorsQueryProps & Record<'symbol', string>> = ({
  symbol,
  query: { data, isError, refetch }
}) => {
  const t = useTranslations('investments.asset.market');

  if (data === undefined)
    return (
      <div className="border-t pt-5">
        {isError ? (
          <ErrorState message={t('historyLoadFailed')} onRetry={refetch} />
        ) : (
          <LoadingState label={t('historyLoading')}>
            <div className="space-y-4">
              <Skeleton aria-hidden="true" className="h-16 w-full" />

              <Skeleton aria-hidden="true" className="h-36 w-full" />
            </div>
          </LoadingState>
        )}
      </div>
    );

  return data.prices === undefined ? null : (
    <PriceMovement key={symbol} prices={data.prices} />
  );
};

export const MarketSection: FC<MarketSectionProps> = ({
  position: { symbol, type, market, currency, sector, quote, fixedIncome },
  query
}) => {
  const t = useTranslations('investments');
  const { formatQuoteTime, formatSeriesDay } = useFormat();

  return (
    <DetailSection title={t('asset.market.title')}>
      <div className="space-y-3">
        <dl className={METRIC_ROW_CLASS}>
          <Metric
            label={t('asset.market.price')}
            valueClassName={HEADLINE_VALUE_CLASS}
          >
            <Price value={quote?.price} currency={quote?.currency} />
          </Metric>

          <Metric
            label={t('asset.market.dayChange')}
            valueClassName={PROMINENT_VALUE_CLASS}
          >
            <ProfitLoss
              unit
              value={quote?.dayChange}
              percent={quote?.dayChangePercent}
              currency={quote?.currency}
            />
          </Metric>

          <Metric
            label={t('asset.market.previousClose')}
            valueClassName={PROMINENT_VALUE_CLASS}
          >
            <Price value={quote?.previousClose} currency={quote?.currency} />
          </Metric>
        </dl>

        {quote !== undefined && (
          <p className="text-sm text-muted-foreground">
            {fixedIncome !== undefined
              ? t.rich('asset.fixedIncome.curveDateAsOf', {
                  date: formatSeriesDay(quote.timestamp),
                  quoted: (chunks) => (
                    <time dateTime={quote.timestamp.slice(0, 10)}>
                      {chunks}
                    </time>
                  )
                })
              : t.rich('asset.market.priceAsOf', {
                  time: formatQuoteTime(quote.timestamp),
                  quoted: (chunks) => (
                    <time dateTime={quote.timestamp}>{chunks}</time>
                  )
                })}
          </p>
        )}
      </div>

      <PriceHistory symbol={symbol} query={query} />

      <dl className="grid grid-cols-2 gap-4 border-t pt-5 md:grid-cols-4">
        <Metric label={t('asset.market.type')}>
          {t(`instrumentTypes.${type}`)}
        </Metric>

        {typeof market === 'string' && (
          <Metric label={t('asset.market.market')}>{market}</Metric>
        )}

        {typeof currency === 'string' && (
          <Metric label={t('asset.market.currency')}>{currency}</Metric>
        )}

        {typeof sector === 'string' && (
          <Metric label={t('asset.market.sector')}>{sector}</Metric>
        )}
      </dl>
    </DetailSection>
  );
};
