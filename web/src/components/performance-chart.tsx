import { useId, useMemo, useState, type FC } from 'react';

import { useSearchParams } from 'next/navigation';

import { ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import type {
  PerformanceBenchmark,
  PerformancePoint,
  PerformanceRange,
  PerformanceSummary,
  PortfolioPerformance
} from '@/app/api/v1/portfolio';
import type { Portfolio } from '@/app/api/v1/portfolios';
import { updateUrlQuery } from '@/common/utils';
import {
  benchmarkLabelOf,
  BenchmarkPicker,
  benchmarkSymbolOf,
  chosenBenchmarkOf,
  knownBenchmarkKeyOf,
  NO_BENCHMARK
} from '@/components/benchmark-picker';
import { EmptyState, LoadingState } from '@/components/data-state';
import { Money, ProfitLoss, Trend } from '@/components/financial';
import { InfoNote } from '@/components/info-note';
import { InfoTip, TextWithInfoTip } from '@/components/info-tip';
import { PerformanceStatistics } from '@/components/performance-statistics';
import { QuerySection } from '@/components/query-section';
import { MAX_PLOTTED_POINTS, SeriesChart } from '@/components/series-chart';
import {
  Button,
  Label,
  SegmentedControl,
  SegmentedControlItem,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader
} from '@/components/ui';
import {
  usePerformance,
  useSavePortfolioPreference
} from '@/hooks/use-portfolio';
import { useFormat } from '@/i18n/format';
import { isNotFoundError } from '@/lib/axios';
import { APPEAR_CLASS } from '@/lib/motion';
import { cn } from '@/lib/utils';
import type { DecimalString, Maybe } from '@/types';

type PerformanceChartProps = Record<'portfolio', Portfolio> &
  Partial<Record<'symbol', string>>;

type PerformanceMetric = 'value' | 'return';

type PerformanceSeriesProps = Pick<
  PortfolioPerformance,
  'series' | 'baseCurrency' | 'summary' | 'benchmark'
> &
  Record<'metric', PerformanceMetric> &
  Record<'period' | 'seriesLabel', string>;

type LegendLineProps = Record<'label', string> &
  Partial<Record<'dashed', boolean>>;

const RANGE_PARAM = 'range';
const METRIC_PARAM = 'metric';
const BENCHMARK_PARAM = 'benchmark';
const REAL_RETURN_PARAM = 'realReturn';

const DEFAULT_RANGE: PerformanceRange = '1Y';
const HISTORY_RANGE: PerformanceRange = 'MAX';
const DEFAULT_METRIC: PerformanceMetric = 'value';

const PERFORMANCE_RANGES: PerformanceRange[] = [
  '1W',
  '1M',
  '3M',
  '6M',
  '1Y',
  'YTD',
  'MAX'
];

const PERFORMANCE_METRICS: PerformanceMetric[] = ['value', 'return'];

const ZERO_RETURN: DecimalString = '0';

const RETURN_TICK_FORMAT: Intl.NumberFormatOptions = {
  maximumFractionDigits: 1
};

const plottedSeriesOf = (
  series: ReadonlyArray<PerformancePoint>
): ReadonlyArray<PerformancePoint> => {
  if (series.length <= MAX_PLOTTED_POINTS) return series;

  const stride = Math.ceil(series.length / MAX_PLOTTED_POINTS);
  const sampled = series.filter((_, index) => index % stride === 0);
  const last = series.at(-1);

  return last === undefined || sampled.at(-1) === last
    ? sampled
    : [...sampled, last];
};

const benchmarkReturnsOn = (
  points: ReadonlyArray<PerformancePoint>,
  benchmark: Maybe<PerformanceBenchmark>
): ReadonlyArray<Maybe<DecimalString>> => {
  if (!benchmark) return [];

  const returnsByDate = new Map(
    benchmark.series.map(({ date, twr }) => [date, twr])
  );

  return points.map(({ date }) => returnsByDate.get(date));
};

const LegendLine: FC<LegendLineProps> = ({ label, dashed }) => (
  <li className="flex items-center gap-1.5">
    <svg aria-hidden="true" viewBox="0 0 16 2" className="h-0.5 w-4 shrink-0">
      <line
        x1={0}
        y1={1}
        x2={16}
        y2={1}
        strokeWidth={2}
        strokeDasharray={dashed ? '4 2' : undefined}
        className={dashed ? 'stroke-chart-2' : 'stroke-primary'}
      />
    </svg>

    {label}
  </li>
);

const PeriodSummary: FC<
  Record<'summary', PerformanceSummary> &
    Record<'baseCurrency' | 'period', string>
> = ({ summary, baseCurrency, period }) => {
  const t = useTranslations('investments.performance');
  const { formatMoney } = useFormat();

  return (
    <div className="space-y-0.5 text-sm">
      <p className="flex flex-wrap items-center gap-x-2">
        <span className="font-medium">
          <ProfitLoss
            value={summary.valueChange}
            percent={summary.valueChangePercent}
            currency={baseCurrency}
          />
        </span>

        <span className="text-muted-foreground">{period}</span>

        <InfoTip label={t('valueChangeTip')}>
          <p>{t('valueChangeExplanation')}</p>

          <p className="mt-2">{t('gapsExplanation')}</p>
        </InfoTip>
      </p>

      {summary.netContribution !== ZERO_RETURN && (
        <>
          <p className="text-muted-foreground">
            {t('netContributionNote', {
              amount: formatMoney(summary.netContribution, baseCurrency, {
                signDisplay: 'exceptZero'
              })
            })}
          </p>

          <p className="text-muted-foreground">
            <TextWithInfoTip
              text={t('investmentGainNote', {
                amount: formatMoney(summary.investmentGain, baseCurrency, {
                  signDisplay: 'exceptZero'
                })
              })}
              label={t('investmentGainTip')}
            >
              <p>{t('investmentGainExplanation')}</p>
            </TextWithInfoTip>
          </p>
        </>
      )}
    </div>
  );
};

export const PerformanceSeries: FC<PerformanceSeriesProps> = ({
  series,
  baseCurrency,
  summary,
  benchmark,
  metric,
  period,
  seriesLabel
}) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const t = useTranslations('investments.performance');
  const { formatCompactMoney, formatMoney, formatPercent, formatSeriesDay } =
    useFormat();

  const plotted = useMemo(() => plottedSeriesOf(series), [series]);
  const values = useMemo(
    () => plotted.map(({ value, twr }) => (metric === 'value' ? value : twr)),
    [plotted, metric]
  );
  const benchmarkReturns = useMemo(
    () => benchmarkReturnsOn(plotted, benchmark),
    [plotted, benchmark]
  );
  const comparedKey = knownBenchmarkKeyOf(benchmark?.symbol);
  const benchmarkLabel =
    benchmark === undefined
      ? undefined
      : comparedKey === undefined
        ? benchmark.name
        : t(`benchmarks.${comparedKey}`);
  const isComparing = metric === 'return' && benchmarkLabel !== undefined;
  const hasBenchmarkLine =
    isComparing && benchmark !== undefined && benchmark.series.length > 0;

  const readIndex = activeIndex ?? plotted.length - 1;
  const readPoint = plotted[readIndex] ?? plotted[0];
  const readBenchmarkReturn = benchmarkReturns[readIndex];
  const first = plotted[0];
  const last = plotted[plotted.length - 1];

  const formatSignedPercent = (fraction: Maybe<DecimalString>) =>
    fraction === null || fraction === undefined
      ? t('noBenchmarkReturn')
      : formatPercent(fraction, { signDisplay: 'exceptZero' });

  const describePoint = (index: number) => {
    const point = plotted[index];
    const day = formatSeriesDay(point.date);

    if (metric === 'value')
      return t('pointValue', {
        day,
        value: formatMoney(point.value, baseCurrency),
        invested: formatMoney(point.investedValue, baseCurrency)
      });

    return hasBenchmarkLine && benchmarkLabel !== undefined
      ? t('pointReturnAgainst', {
          day,
          return: formatSignedPercent(point.twr),
          benchmark: benchmarkLabel,
          benchmarkReturn: formatSignedPercent(benchmarkReturns[index])
        })
      : t('pointReturn', { day, return: formatSignedPercent(point.twr) });
  };

  return (
    <figure className="space-y-3">
      <div className="space-y-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="flex items-center gap-1 text-xl font-semibold tabular-nums sm:text-2xl">
            {metric === 'value' ? (
              <Money value={readPoint.value} currency={baseCurrency} />
            ) : (
              <>
                <Trend value={readPoint.twr} />

                <InfoTip label={t('returnTip')}>
                  <p>{t('returnExplanation')}</p>

                  <p className="mt-2">{t('gapsExplanation')}</p>
                </InfoTip>
              </>
            )}
          </p>

          <p className="text-sm text-muted-foreground">
            {activeIndex === null && metric === 'return'
              ? period
              : formatSeriesDay(readPoint.date)}
          </p>
        </div>

        {metric === 'value' && summary !== undefined && (
          <PeriodSummary
            summary={summary}
            baseCurrency={baseCurrency}
            period={period}
          />
        )}

        {hasBenchmarkLine && benchmarkLabel !== undefined && (
          <p className="flex flex-wrap gap-x-2 text-sm">
            <span className="text-muted-foreground">{benchmarkLabel}</span>

            <span className="font-medium">
              {readBenchmarkReturn === null ||
              readBenchmarkReturn === undefined ? (
                <span className="text-muted-foreground">
                  {t('noBenchmarkReturn')}
                </span>
              ) : (
                <Trend value={readBenchmarkReturn} />
              )}
            </span>
          </p>
        )}
      </div>

      {hasBenchmarkLine && benchmarkLabel !== undefined && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <LegendLine label={seriesLabel} />

          <LegendLine dashed label={benchmarkLabel} />
        </ul>
      )}

      <div className="space-y-1">
        <SeriesChart
          key={hasBenchmarkLine ? `${metric}-compared` : metric}
          values={values}
          comparison={hasBenchmarkLine ? benchmarkReturns : undefined}
          activeIndex={activeIndex}
          onActiveIndexChange={setActiveIndex}
          baseline={metric === 'return' ? ZERO_RETURN : undefined}
          formatTick={(amount) =>
            metric === 'value'
              ? formatCompactMoney(amount, baseCurrency)
              : formatPercent(amount, RETURN_TICK_FORMAT)
          }
          label={metric === 'value' ? t('valueChart') : t('returnChart')}
          describePoint={describePoint}
          className={cn('h-48', APPEAR_CLASS)}
          tooltip={
            <>
              <p className="font-medium">{formatSeriesDay(readPoint.date)}</p>

              {metric === 'value' ? (
                <>
                  <p>
                    <Money value={readPoint.value} currency={baseCurrency} />
                  </p>

                  <p className="text-muted-foreground">
                    {t('investedOn', {
                      amount: formatMoney(readPoint.investedValue, baseCurrency)
                    })}
                  </p>
                </>
              ) : (
                <>
                  <p className="flex justify-between gap-3">
                    <span className="text-muted-foreground">{seriesLabel}</span>

                    <Trend value={readPoint.twr} />
                  </p>

                  {hasBenchmarkLine && benchmarkLabel !== undefined && (
                    <p className="flex justify-between gap-3">
                      <span className="text-muted-foreground">
                        {benchmarkLabel}
                      </span>

                      {readBenchmarkReturn === null ||
                      readBenchmarkReturn === undefined ? (
                        <span className="text-muted-foreground">
                          {t('noBenchmarkReturn')}
                        </span>
                      ) : (
                        <Trend value={readBenchmarkReturn} />
                      )}
                    </p>
                  )}
                </>
              )}
            </>
          }
        />

        <figcaption className="flex justify-between gap-4 pl-16 text-xs text-muted-foreground">
          <time dateTime={first.date}>{formatSeriesDay(first.date)}</time>

          {plotted.length > 1 && (
            <time dateTime={last.date}>{formatSeriesDay(last.date)}</time>
          )}
        </figcaption>
      </div>

      {isComparing && (
        <InfoNote className="text-xs">
          {!hasBenchmarkLine
            ? t('benchmarkWithoutCloses', { benchmark: benchmarkLabel })
            : t('benchmarkCaveat', {
                benchmark: benchmarkLabel,
                currency: baseCurrency
              })}
        </InfoNote>
      )}
    </figure>
  );
};

export const PerformanceChart: FC<PerformanceChartProps> = ({
  portfolio,
  symbol
}) => {
  const searchParams = useSearchParams();
  const { formatCalendarMonth, formatSeriesDay } = useFormat();
  const selectedRange =
    PERFORMANCE_RANGES.find(
      (range) => range === searchParams.get(RANGE_PARAM)
    ) ?? DEFAULT_RANGE;
  const selectedMetric =
    PERFORMANCE_METRICS.find(
      (metric) => metric === searchParams.get(METRIC_PARAM)
    ) ?? DEFAULT_METRIC;
  const benchmarkParam = searchParams.get(BENCHMARK_PARAM);
  const portfolioBenchmark = benchmarkSymbolOf(portfolio.benchmark);
  const selectedBenchmark = chosenBenchmarkOf(
    benchmarkParam,
    portfolio.benchmark
  );
  const isPortfolioBenchmark = selectedBenchmark === portfolioBenchmark;
  const requestedBenchmark =
    selectedMetric === 'return' ? selectedBenchmark : undefined;
  const isRealReturn =
    selectedMetric === 'return' &&
    searchParams.get(REAL_RETURN_PARAM) === 'true';
  const [isTableOpen, setIsTableOpen] = useState(false);
  const t = useTranslations('investments.performance');
  const { mutate: savePreference } = useSavePortfolioPreference(portfolio);

  const comparedQuery = usePerformance(portfolio, {
    range: selectedRange,
    ...(symbol !== undefined && { symbol }),
    ...(requestedBenchmark !== undefined && { benchmark: requestedBenchmark }),
    ...(isRealReturn && { realReturn: 'true' as const })
  });
  const isBenchmarkMissing =
    requestedBenchmark !== undefined &&
    comparedQuery.error !== null &&
    isNotFoundError(comparedQuery.error);
  const uncomparedQuery = usePerformance(
    isBenchmarkMissing ? portfolio : null,
    {
      range: selectedRange,
      ...(symbol !== undefined && { symbol }),
      ...(isRealReturn && { realReturn: 'true' as const })
    }
  );
  const performanceQuery = isBenchmarkMissing ? uncomparedQuery : comparedQuery;
  const { data: performance, isError, isPlaceholderData } = performanceQuery;
  const isSelectedRangeEmpty =
    performance !== undefined &&
    !isPlaceholderData &&
    performance.series.length === 0;

  const historyQuery = usePerformance(
    isSelectedRangeEmpty && selectedRange !== HISTORY_RANGE ? portfolio : null,
    { range: HISTORY_RANGE, ...(symbol !== undefined && { symbol }) }
  );

  const hasRangesToChoose =
    isError ||
    (performance !== undefined && performance.series.length > 0) ||
    (historyQuery.data !== undefined && historyQuery.data.series.length > 0);

  const rangeInputName = useId();
  const metricInputName = useId();
  const benchmarkSelectId = useId();
  const portfolioDefaultId = useId();
  const realReturnSwitchId = useId();

  const updateParam = (name: string, value: string, defaultValue?: string) => {
    const params = new URLSearchParams(searchParams);

    if (value === defaultValue) params.delete(name);
    else params.set(name, value);

    updateUrlQuery(params);
  };

  const seriesLabel = symbol ?? t('portfolioSeries');

  return (
    <QuerySection
      title={t('title')}
      query={performanceQuery}
      errorMessage={t('loadFailed')}
      action={
        hasRangesToChoose && (
          <fieldset className="min-w-0 max-sm:w-full">
            <legend className="sr-only">{t('period')}</legend>

            <SegmentedControl
              isFullWidthBelowSm
              className="max-sm:overflow-x-auto"
            >
              {PERFORMANCE_RANGES.map((range) => (
                <SegmentedControlItem
                  key={range}
                  name={rangeInputName}
                  value={range}
                  checked={range === selectedRange}
                  onChange={() =>
                    updateParam(RANGE_PARAM, range, DEFAULT_RANGE)
                  }
                >
                  {t(`ranges.${range}`)}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          </fieldset>
        )
      }
      loading={
        <LoadingState label={t('loading')}>
          <div className="space-y-4">
            <Skeleton aria-hidden="true" className="h-8 w-56" />

            <Skeleton aria-hidden="true" className="h-48 w-full" />
          </div>
        </LoadingState>
      }
      empty={
        <EmptyState
          message={hasRangesToChoose ? t('emptyPeriod') : t('empty')}
        />
      }
      isEmpty={({ series }) => series.length === 0}
    >
      {({
        series,
        baseCurrency,
        summary,
        benchmark,
        statistics,
        realReturn,
        inflationAvailable,
        inflationAvailableThrough,
        inflationEstimated
      }) => {
        const period = t(`periods.${selectedRange}`);
        const caption =
          symbol === undefined
            ? t('portfolioCaption', { period })
            : t('assetCaption', { symbol, period });
        const comparedBenchmark =
          selectedMetric === 'return' ? benchmark : undefined;
        const benchmarkReturnsByDate = isTableOpen
          ? new Map(
              comparedBenchmark?.series.map(({ date, twr }) => [date, twr])
            )
          : undefined;
        const saveAsPortfolioBenchmark = () => {
          document.getElementById(benchmarkSelectId)?.focus();
          savePreference(
            { benchmark: selectedBenchmark ?? null },
            {
              onSuccess: () =>
                toast.success(
                  selectedBenchmark === undefined
                    ? t('portfolioBenchmarkCleared', {
                        portfolio: portfolio.name
                      })
                    : t('portfolioBenchmarkSaved', {
                        portfolio: portfolio.name,
                        benchmark: benchmarkLabelOf(
                          selectedBenchmark,
                          t,
                          benchmark?.name
                        )
                      })
                )
            }
          );
        };
        const isPortfolioDefaultShown =
          isPortfolioBenchmark && portfolioBenchmark !== undefined;
        const selectedBenchmarkKey = knownBenchmarkKeyOf(selectedBenchmark);
        const selectedBenchmarkLabel =
          selectedBenchmark === undefined
            ? undefined
            : selectedBenchmarkKey !== undefined
              ? t(`benchmarks.${selectedBenchmarkKey}`)
              : selectedBenchmark;
        const formattedIpcaThrough = inflationAvailableThrough
          ? formatCalendarMonth(inflationAvailableThrough)
          : null;
        const realReturnNotice = inflationEstimated
          ? formattedIpcaThrough !== null
            ? t('realReturnEstimatedThrough', { month: formattedIpcaThrough })
            : t('realReturnEstimated')
          : formattedIpcaThrough !== null
            ? t('realReturnNoteThrough', { month: formattedIpcaThrough })
            : t('realReturnNote');

        return (
          <div
            aria-busy={isPlaceholderData}
            className={cn(
              'min-w-0 space-y-4 transition-opacity',
              isPlaceholderData && 'opacity-60'
            )}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
              <fieldset className="min-w-0 max-sm:w-full">
                <legend className="sr-only">{t('metric')}</legend>

                <SegmentedControl isFullWidthBelowSm>
                  {PERFORMANCE_METRICS.map((metric) => (
                    <SegmentedControlItem
                      key={metric}
                      name={metricInputName}
                      value={metric}
                      checked={metric === selectedMetric}
                      onChange={() =>
                        updateParam(METRIC_PARAM, metric, DEFAULT_METRIC)
                      }
                    >
                      {t(`metrics.${metric}`)}
                    </SegmentedControlItem>
                  ))}
                </SegmentedControl>
              </fieldset>

              {selectedMetric === 'return' && (
                <>
                  <div className="flex min-w-0 items-center gap-2 max-sm:w-full">
                    <Label
                      htmlFor={benchmarkSelectId}
                      className="shrink-0 text-sm font-normal text-muted-foreground"
                    >
                      {t('compareWith')}
                    </Label>

                    <BenchmarkPicker
                      id={benchmarkSelectId}
                      aria-describedby={
                        isPortfolioDefaultShown ? portfolioDefaultId : undefined
                      }
                      value={selectedBenchmark}
                      resolvedName={benchmark?.name}
                      className="min-w-0 max-sm:flex-1"
                      onChange={(value) =>
                        updateParam(
                          BENCHMARK_PARAM,
                          benchmarkSymbolOf(value) ?? NO_BENCHMARK,
                          portfolioBenchmark ?? NO_BENCHMARK
                        )
                      }
                    />
                  </div>

                  {isPortfolioDefaultShown && (
                    <span
                      id={portfolioDefaultId}
                      className={cn(
                        'text-sm text-muted-foreground',
                        APPEAR_CLASS
                      )}
                    >
                      {t('portfolioDefault')}
                    </span>
                  )}

                  {!isPortfolioBenchmark && !isBenchmarkMissing && (
                    <Button
                      variant="ghost"
                      size="xs"
                      aria-label={t('useAsDefaultFor', {
                        portfolio: portfolio.name
                      })}
                      className={cn('w-fit max-sm:-ml-2.5', APPEAR_CLASS)}
                      onClick={saveAsPortfolioBenchmark}
                    >
                      {t('useAsDefault')}
                    </Button>
                  )}

                  <div className="flex min-h-11 items-center gap-2 sm:min-h-0">
                    <Switch
                      id={realReturnSwitchId}
                      checked={isRealReturn}
                      onCheckedChange={(checked) =>
                        updateParam(
                          REAL_RETURN_PARAM,
                          checked ? 'true' : 'false',
                          'false'
                        )
                      }
                    />

                    <Label
                      htmlFor={realReturnSwitchId}
                      className="cursor-pointer text-sm font-normal text-muted-foreground"
                    >
                      {t('realReturn')}
                    </Label>
                  </div>
                </>
              )}
            </div>

            {selectedMetric === 'return' &&
              isRealReturn &&
              realReturn === true &&
              inflationAvailable === false && (
                <InfoNote>{t('realReturnUnavailable')}</InfoNote>
              )}

            {selectedMetric === 'return' &&
              isRealReturn &&
              realReturn === true &&
              inflationAvailable === true && (
                <InfoNote>{realReturnNotice}</InfoNote>
              )}

            {selectedMetric === 'return' &&
              isBenchmarkMissing &&
              selectedBenchmarkLabel !== undefined && (
                <InfoNote>
                  {benchmarkParam === null
                    ? t('portfolioBenchmarkNotFound', {
                        benchmark: selectedBenchmarkLabel
                      })
                    : t('benchmarkNotFound', {
                        benchmark: selectedBenchmarkLabel
                      })}
                </InfoNote>
              )}

            <PerformanceSeries
              key={selectedRange}
              series={series}
              baseCurrency={baseCurrency}
              summary={summary}
              benchmark={benchmark}
              metric={selectedMetric}
              period={period}
              seriesLabel={seriesLabel}
            />

            {statistics !== undefined && (
              <PerformanceStatistics
                statistics={statistics}
                isMoneyWeightedOmitted={
                  realReturn === true && inflationAvailable === true
                }
              />
            )}

            <details
              open={isTableOpen}
              className="group"
              onToggle={({ currentTarget }) =>
                setIsTableOpen(currentTarget.open)
              }
            >
              <summary className="inline-flex min-h-11 list-none cursor-pointer items-center gap-1.5 rounded-sm text-sm font-medium text-muted-foreground ring-offset-background transition-colors hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 sm:min-h-0 [&::-webkit-details-marker]:hidden">
                <ChevronDown
                  aria-hidden="true"
                  className="size-4 transition-transform duration-150 group-open:rotate-180"
                />

                {t('showTable')}
              </summary>

              {isTableOpen && (
                <Table label={t('table')} regionClassName="mt-3 max-h-72">
                  <TableCaption className="sr-only">{caption}</TableCaption>

                  <TableHeader className="sticky top-0 z-10 bg-background">
                    <TableRow>
                      <TableHead className="whitespace-nowrap">
                        {t('columns.day')}
                      </TableHead>

                      <TableHead className="text-right whitespace-nowrap">
                        {t('columns.value')}
                      </TableHead>

                      <TableHead className="text-right whitespace-nowrap">
                        {t('columns.invested')}
                      </TableHead>

                      <TableHead className="text-right whitespace-nowrap">
                        {t('columns.netContribution')}
                      </TableHead>

                      <TableHead className="text-right whitespace-nowrap">
                        {t('columns.return')}
                      </TableHead>

                      {comparedBenchmark !== undefined && (
                        <TableHead className="text-right whitespace-nowrap">
                          {t('columns.benchmark', {
                            symbol: comparedBenchmark.symbol
                          })}
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {series.map(
                      ({
                        date,
                        value,
                        investedValue,
                        netContribution,
                        twr
                      }) => (
                        <TableRow key={date}>
                          <TableRowHeader className="whitespace-nowrap">
                            {formatSeriesDay(date)}
                          </TableRowHeader>

                          <TableCell className="text-right font-medium whitespace-nowrap">
                            <Money value={value} currency={baseCurrency} />
                          </TableCell>

                          <TableCell className="text-right whitespace-nowrap">
                            <Money
                              value={investedValue}
                              currency={baseCurrency}
                            />
                          </TableCell>

                          <TableCell className="text-right whitespace-nowrap">
                            <Money
                              signed
                              value={netContribution}
                              currency={baseCurrency}
                            />
                          </TableCell>

                          <TableCell className="text-right whitespace-nowrap">
                            <Trend value={twr} />
                          </TableCell>

                          {comparedBenchmark !== undefined && (
                            <TableCell className="text-right whitespace-nowrap">
                              <Trend
                                value={benchmarkReturnsByDate?.get(date)}
                              />
                            </TableCell>
                          )}
                        </TableRow>
                      )
                    )}
                  </TableBody>
                </Table>
              )}
            </details>
          </div>
        );
      }}
    </QuerySection>
  );
};
