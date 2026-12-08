'use client';

import {
  useId,
  useMemo,
  useState,
  type FC,
  type ReactNode,
  type SubmitEvent
} from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import {
  ArrowLeft,
  ArrowRightLeft,
  Pencil,
  Plus,
  TriangleAlert
} from 'lucide-react';
import { useTranslations } from 'use-intl';

import type {
  InstrumentType,
  PositionDetail,
  PriceChange,
  PriceClose,
  PriceIndicators,
  ReturnIndicators
} from '@/app/api/v1/portfolio';
import {
  APP_ROUTES,
  assetDetailRoute,
  INSTRUMENT_LIMITS
} from '@/common/constants';
import { signOf, type ValueSign } from '@/common/utils';
import { EmptyState, ErrorState, LoadingState } from '@/components/data-state';
import {
  HEADLINE_VALUE_CLASS,
  Metric,
  METRIC_ROW_CLASS,
  Money,
  Percentage,
  Price,
  ProfitLoss,
  PROMINENT_VALUE_CLASS,
  Quantity,
  Trend
} from '@/components/financial';
import { FormField } from '@/components/form-field';
import { PageHeader } from '@/components/page-header';
import { PerformanceChart } from '@/components/performance-chart';
import { QuerySection } from '@/components/query-section';
import { SectionHeader } from '@/components/section-header';
import { SeriesChart, type SeriesTone } from '@/components/series-chart';
import { SubmitButton } from '@/components/submit-button';
import { TransactionFormDialog } from '@/components/transaction-form-dialog';
import {
  Button,
  Card,
  CardContent,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPresence,
  DialogTitle,
  Input,
  Skeleton
} from '@/components/ui';
import { useMigrateAsset, useUpdateFixedIncomeAsset } from '@/hooks/use-assets';
import {
  useActivePortfolio,
  usePosition,
  usePositionFundamentals,
  usePositionIndicators
} from '@/hooks/use-portfolio';
import { useCreateTransaction } from '@/hooks/use-transactions';
import { useFormat } from '@/i18n/format';
import { apiErrorMessageOf } from '@/lib/api-error-message';
import { isNotFoundError } from '@/lib/axios';
import { APPEAR_CLASS } from '@/lib/motion';
import { cn } from '@/lib/utils';
import type { Children, Maybe } from '@/types';

import { FundamentalsSection } from './asset-fundamentals';
import { AssetTransactions } from './asset-transactions';
import { EditFixedIncomeDialog } from './edit-fixed-income-dialog';

type AssetDetailProps = Record<'symbol', string>;

type DetailSectionProps = Children &
  Record<'title', string> &
  Partial<Record<'action', ReactNode>>;

type PositionSectionProps = Record<'position', PositionDetail>;

type IndicatorsQuery = ReturnType<typeof usePositionIndicators>;

type IndicatorsQueryProps = Record<'query', IndicatorsQuery>;

type MarketSectionProps = PositionSectionProps & IndicatorsQueryProps;

type PriceIndicatorsProps = Record<'prices', PriceIndicators>;

type OpenedPriceChange = Extract<PriceChange, Record<'openedOn', string>>;

type PriceChartProps = Record<'closes', ReadonlyArray<PriceClose>> &
  Record<'currency', string> &
  Record<'tone', SeriesTone> &
  Partial<Record<'className', string>>;

type ReturnsSectionProps = Pick<PositionDetail, 'type'> & IndicatorsQueryProps;

type PositionReturnsProps = Pick<PositionDetail, 'type'> &
  Record<'returns', ReturnIndicators>;

type IncomeKind = 'income' | 'interest';

const INCOME_KINDS: Record<InstrumentType, Maybe<IncomeKind>> = {
  STOCK: 'income',
  ETF: 'income',
  FUND: 'income',
  REIT: 'income',
  BOND: 'interest',
  TREASURY: 'interest',
  CRYPTO: null,
  CASH: null,
  OTHER: null
};

const RECORDED_INCOME_KIND: IncomeKind = 'income';

const WHOLE_BAR_PERCENT = 100;

const FLAT_YEAR_PLACEMENT = 0.5;

const CHANGE_TONES: Record<ValueSign, SeriesTone> = {
  negative: 'negative',
  zero: 'primary',
  positive: 'positive'
};

const WHOLE_HISTORY_KEY = 'whole-history';

const MIGRATE_SYMBOL_PATTERN = new RegExp(
  `^[A-Z0-9]{1,${INSTRUMENT_LIMITS.SymbolMaxLength}}$`
);

const DetailSection: FC<DetailSectionProps> = ({ title, action, children }) => {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <Card className="h-full">
        <SectionHeader id={headingId} title={title} action={action} />

        <CardContent className="space-y-5">{children}</CardContent>
      </Card>
    </section>
  );
};

const closePlacementOf = ({ close, yearLow, yearHigh }: PriceIndicators) => {
  const low = Number(yearLow);
  const span = Number(yearHigh) - low;

  return span === 0 ? FLAT_YEAR_PLACEMENT : (Number(close) - low) / span;
};

const YearRange: FC<PriceIndicatorsProps> = ({ prices }) => {
  const t = useTranslations('investments.asset.market');
  const { currency, yearLow, yearHigh } = prices;
  const closeOffset = `${closePlacementOf(prices) * WHOLE_BAR_PERCENT}%`;

  return (
    <div className="space-y-3">
      <h3 className="text-sm text-muted-foreground">{t('yearRange')}</h3>

      <div aria-hidden="true" className="relative h-1.5 rounded-full bg-muted">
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

const PriceHistory: FC<IndicatorsQueryProps> = ({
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
    <PriceMovement prices={data.prices} />
  );
};

const MarketSection: FC<MarketSectionProps> = ({
  position: { type, market, currency, sector, quote, fixedIncome },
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

      <PriceHistory query={query} />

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

const PositionSection: FC<PositionSectionProps> = ({
  position: {
    baseCurrency,
    quantity,
    averageCost,
    marketPrice,
    marketValue,
    allocation,
    profitLoss,
    profitLossPercent
  }
}) => {
  const t = useTranslations('investments.asset.position');

  return (
    <DetailSection title={t('title')}>
      <dl className={METRIC_ROW_CLASS}>
        <Metric label={t('marketValue')} valueClassName={HEADLINE_VALUE_CLASS}>
          <Money value={marketValue} currency={baseCurrency} />
        </Metric>

        <Metric
          label={t('unrealizedProfitLoss')}
          valueClassName={PROMINENT_VALUE_CLASS}
        >
          <ProfitLoss
            value={profitLoss}
            percent={profitLossPercent}
            currency={baseCurrency}
          />
        </Metric>
      </dl>

      <dl className="grid grid-cols-2 gap-4 border-t pt-5">
        <Metric label={t('quantity')}>
          <Quantity value={quantity} />
        </Metric>

        <Metric label={t('averageCost')}>
          <Price sensitive value={averageCost} currency={baseCurrency} />
        </Metric>

        <Metric label={t('marketPrice')}>
          <Price value={marketPrice} currency={baseCurrency} />
        </Metric>

        <Metric label={t('allocation')}>
          <Percentage value={allocation} />
        </Metric>
      </dl>
    </DetailSection>
  );
};

const PositionReturns: FC<PositionReturnsProps> = ({
  type,
  returns: {
    currency,
    since,
    realizedProfitLoss,
    income,
    trailingIncome,
    yieldOnCost
  }
}) => {
  const t = useTranslations('investments.asset.returns');
  const { formatExecutionDay } = useFormat();
  const incomeKind =
    INCOME_KINDS[type] ?? (income === '0' ? null : RECORDED_INCOME_KIND);

  return (
    <div className="space-y-5">
      <dl className={METRIC_ROW_CLASS}>
        <Metric
          label={t('realizedProfitLoss')}
          valueClassName={HEADLINE_VALUE_CLASS}
        >
          <ProfitLoss value={realizedProfitLoss} currency={currency} />
        </Metric>

        {incomeKind !== null && (
          <Metric
            label={t('incomeReceived', { kind: incomeKind })}
            valueClassName={PROMINENT_VALUE_CLASS}
          >
            <Money value={income} currency={currency} />
          </Metric>
        )}
      </dl>

      <dl className="grid grid-cols-2 gap-4 border-t pt-5">
        {incomeKind !== null && (
          <>
            <Metric label={t('trailingIncome', { kind: incomeKind })}>
              <Money value={trailingIncome} currency={currency} />
            </Metric>

            <Metric label={t('yieldOnCost')} info={t('yieldOnCostExplanation')}>
              <Percentage value={yieldOnCost} />
            </Metric>
          </>
        )}

        <Metric label={t('since')}>
          <time dateTime={since}>{formatExecutionDay(since)}</time>
        </Metric>
      </dl>
    </div>
  );
};

const ReturnsSection: FC<ReturnsSectionProps> = ({ type, query }) => {
  const t = useTranslations('investments.asset.returns');

  return (
    <QuerySection
      title={t('title')}
      query={query}
      errorMessage={t('loadFailed')}
      loading={<LoadingState label={t('loading')} className="h-32" />}
      isEmpty={({ returns }) => returns === undefined}
      empty={<EmptyState message={t('empty')} />}
    >
      {({ returns }) =>
        returns !== undefined && (
          <PositionReturns type={type} returns={returns} />
        )
      }
    </QuerySection>
  );
};

const FixedIncomeSection: FC<
  PositionSectionProps & Record<'onEdit', VoidFunction>
> = ({ position, onEdit }) => {
  const t = useTranslations('investments.asset.fixedIncome');
  const {
    formatCalendarDay,
    formatCalendarMonth,
    formatPercent,
    formatQuantity
  } = useFormat();
  const fixedIncome = position.fixedIncome;

  if (!fixedIncome) return null;

  const rateLabel = t(`rateFormats.${fixedIncome.indexer}`, {
    rate: formatQuantity(fixedIncome.rate)
  });

  const curveStatus = fixedIncome.curveStatus;
  const curveNotices: Array<string> = [];

  if (curveStatus?.isPartial) {
    const formattedDate = curveStatus.lastIndexDate
      ? formatCalendarDay(curveStatus.lastIndexDate)
      : null;

    curveNotices.push(
      formattedDate !== null
        ? t('curveStatus.partialWithDate', { date: formattedDate })
        : t('curveStatus.partialUnavailable')
    );
  }

  if (curveStatus?.isEstimated) {
    const formattedMonth = curveStatus.lastIndexDate
      ? formatCalendarMonth(curveStatus.lastIndexDate.slice(0, 7))
      : null;

    curveNotices.push(
      formattedMonth !== null
        ? t('curveStatus.estimatedWithMonth', { month: formattedMonth })
        : t('curveStatus.estimated')
    );
  }

  return (
    <DetailSection
      title={t('title')}
      action={
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={onEdit}
        >
          <Pencil size={14} aria-hidden="true" />

          {t('editTrigger')}
        </Button>
      }
    >
      {curveNotices.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm"
        >
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-warning"
          />

          <div className="min-w-0 space-y-1">
            {curveNotices.map((notice) => (
              <p key={notice}>{notice}</p>
            ))}
          </div>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
        <Metric label={t('remuneration')}>{rateLabel}</Metric>

        <Metric label={t('issueDate')}>
          {formatCalendarDay(fixedIncome.issueDate)}
        </Metric>

        {fixedIncome.applicationDate && (
          <Metric label={t('applicationDate')}>
            {formatCalendarDay(fixedIncome.applicationDate)}
          </Metric>
        )}

        {fixedIncome.maturityDate && (
          <Metric label={t('maturityDate')}>
            {formatCalendarDay(fixedIncome.maturityDate)}
          </Metric>
        )}

        {fixedIncome.liquidity && (
          <Metric label={t('liquidity')}>{fixedIncome.liquidity}</Metric>
        )}

        <Metric label={t('taxation')}>
          {fixedIncome.isTaxExempt
            ? t('taxExempt')
            : fixedIncome.taxEstimate !== undefined
              ? t('taxRegressiveRate', {
                  rate: formatPercent(fixedIncome.taxEstimate.taxRate)
                })
              : t('taxRegressive')}
        </Metric>

        {fixedIncome.taxEstimate && (
          <>
            <Metric label={t('holdingDays')}>
              {t('daysCount', { count: fixedIncome.taxEstimate.holdingDays })}
            </Metric>

            <Metric label={t('estimatedTax')}>
              <Money
                value={fixedIncome.taxEstimate.estimatedTax}
                currency={position.baseCurrency}
              />
            </Metric>

            <Metric label={t('netValue')}>
              <Money
                value={fixedIncome.taxEstimate.netMarketValue}
                currency={position.baseCurrency}
              />
            </Metric>
          </>
        )}
      </dl>
    </DetailSection>
  );
};

const MigrateTickerDialog: FC<{
  symbol: string;
  onCancel: VoidFunction;
  onConfirm: (newSymbol: string) => Promise<unknown>;
}> = ({ symbol, onCancel, onConfirm }) => {
  const t = useTranslations('investments.asset.migrate');
  const tActions = useTranslations('common.actions');
  const tErrors = useTranslations('errors');
  const formId = useId();
  const [newSymbol, setNewSymbol] = useState('');
  const [issue, setIssue] = useState<Maybe<string>>(null);
  const [isSaving, setIsSaving] = useState(false);

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = newSymbol.trim().toUpperCase();

    if (!MIGRATE_SYMBOL_PATTERN.test(cleaned) || cleaned === symbol) {
      setIssue(t('invalid'));

      return;
    }

    setIsSaving(true);
    setIssue(null);

    try {
      await onConfirm(cleaned);
    } catch (error) {
      setIssue(apiErrorMessageOf(error, tErrors, t('failed')));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={() => {
        if (!isSaving) onCancel();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title', { symbol })}</DialogTitle>

          <DialogDescription>{t('description', { symbol })}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <form id={formId} noValidate className="space-y-3" onSubmit={submit}>
            <FormField label={t('newSymbol')} error={issue ?? undefined}>
              {(control) => (
                <Input
                  {...control}
                  maxLength={INSTRUMENT_LIMITS.SymbolMaxLength}
                  autoCapitalize="characters"
                  placeholder={t('placeholder')}
                  value={newSymbol}
                  onChange={({ target }) =>
                    setNewSymbol(target.value.toUpperCase())
                  }
                />
              )}
            </FormField>
          </form>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" disabled={isSaving} onClick={onCancel}>
            {tActions('cancel')}
          </Button>

          <SubmitButton form={formId} isPending={isSaving}>
            {t('confirm')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const AssetDetail: FC<AssetDetailProps> = ({ symbol }) => {
  const router = useRouter();
  const t = useTranslations('investments');
  const {
    data: portfolio,
    isPending,
    isError,
    isSuccess,
    refetch
  } = useActivePortfolio();
  const positionQuery = usePosition(portfolio, symbol);
  const indicatorsQuery = usePositionIndicators(portfolio, symbol);
  const fundamentalsQuery = usePositionFundamentals(portfolio, symbol);
  const { mutateAsync: createTransaction } = useCreateTransaction(portfolio);
  const { mutateAsync: migrateAsset } = useMigrateAsset(portfolio);
  const { mutateAsync: updateFixedIncome } =
    useUpdateFixedIncomeAsset(portfolio);
  const [isAddingTransaction, setIsAddingTransaction] = useState(false);
  const [isMigratingTicker, setIsMigratingTicker] = useState(false);
  const [isEditingFixedIncome, setIsEditingFixedIncome] = useState(false);
  const { data: position, error: positionError } = positionQuery;

  const isPositionPending =
    portfolio !== undefined && portfolio !== null && positionQuery.isPending;
  const isAssetMissing =
    positionError !== null && isNotFoundError(positionError);
  const heldPosition = isAssetMissing ? undefined : position;

  const aliasesSummary =
    heldPosition?.aliases && heldPosition.aliases.length > 0
      ? t('asset.previousTickers', {
          symbols: heldPosition.aliases
            .map(({ oldSymbol }) => oldSymbol)
            .join(', ')
        })
      : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title={heldPosition?.symbol ?? symbol.toUpperCase()}
        isPending={isPending || isPositionPending}
        description={
          heldPosition
            ? aliasesSummary
              ? `${heldPosition.name} · ${aliasesSummary}`
              : heldPosition.name
            : undefined
        }
        action={
          portfolio &&
          heldPosition && (
            <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
              {heldPosition.fixedIncome === undefined && (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 max-sm:flex-1"
                  onClick={() => setIsMigratingTicker(true)}
                >
                  <ArrowRightLeft size={16} aria-hidden="true" />

                  {t('asset.migrate.trigger')}
                </Button>
              )}

              <Button
                size="sm"
                className="gap-1.5 max-sm:flex-1"
                onClick={() => setIsAddingTransaction(true)}
              >
                <Plus size={16} aria-hidden="true" />

                {t('asset.addTransaction')}
              </Button>
            </div>
          )
        }
        navigation={
          <Button
            asChild
            variant="link"
            size="sm"
            className="-my-2 h-auto gap-1.5 px-0 py-2 text-muted-foreground sm:my-0 sm:py-0"
          >
            <Link href={APP_ROUTES.Protected.Assets}>
              <ArrowLeft aria-hidden="true" className="size-4" />

              {t('asset.back')}
            </Link>
          </Button>
        }
      />

      {isPending && (
        <LoadingState label={t('overview.loading')} className="h-64" />
      )}

      {isError && !portfolio && (
        <ErrorState message={t('overview.loadFailed')} onRetry={refetch} />
      )}

      {isSuccess && !portfolio && (
        <EmptyState
          message={t('overview.noPortfolio')}
          action={{
            label: t('overview.createPortfolio'),
            href: APP_ROUTES.Protected.Portfolios
          }}
        />
      )}

      {isPositionPending && (
        <LoadingState label={t('asset.loading')}>
          <div className="space-y-6">
            <Skeleton aria-hidden="true" className="h-72 w-full rounded-2xl" />

            <div className="grid gap-6 lg:grid-cols-2">
              <Skeleton
                aria-hidden="true"
                className="h-64 w-full rounded-2xl"
              />

              <Skeleton
                aria-hidden="true"
                className="h-64 w-full rounded-2xl"
              />
            </div>
          </div>
        </LoadingState>
      )}

      {isAssetMissing && (
        <EmptyState
          message={t('asset.notHeld', { symbol: symbol.toUpperCase() })}
          action={{
            label: t('asset.viewAssets'),
            href: APP_ROUTES.Protected.Assets
          }}
        />
      )}

      {positionError !== null && !isAssetMissing && position === undefined && (
        <ErrorState
          message={t('asset.loadFailed')}
          onRetry={positionQuery.refetch}
        />
      )}

      {portfolio && heldPosition && (
        <>
          <FixedIncomeSection
            position={heldPosition}
            onEdit={() => setIsEditingFixedIncome(true)}
          />

          <MarketSection position={heldPosition} query={indicatorsQuery} />

          <div className="grid gap-6 lg:grid-cols-2">
            <PositionSection position={heldPosition} />

            <ReturnsSection type={heldPosition.type} query={indicatorsQuery} />
          </div>

          <FundamentalsSection query={fundamentalsQuery} />

          <PerformanceChart
            portfolio={portfolio}
            symbol={heldPosition.symbol}
          />

          <AssetTransactions
            portfolio={portfolio}
            symbol={heldPosition.symbol}
          />

          <DialogPresence>
            {isAddingTransaction && (
              <TransactionFormDialog
                key="add-transaction"
                portfolio={portfolio}
                target={{
                  kind: 'create',
                  symbol: heldPosition.symbol,
                  currency: portfolio.baseCurrency
                }}
                onCancel={() => setIsAddingTransaction(false)}
                onSubmit={async (draft) => {
                  await createTransaction({
                    ...draft,
                    assetSymbol: heldPosition.symbol
                  });
                  setIsAddingTransaction(false);
                }}
              />
            )}

            {isMigratingTicker && heldPosition.fixedIncome === undefined && (
              <MigrateTickerDialog
                key="migrate-ticker"
                symbol={heldPosition.symbol}
                onCancel={() => setIsMigratingTicker(false)}
                onConfirm={async (newSymbol) => {
                  await migrateAsset({
                    symbol: heldPosition.symbol,
                    newSymbol
                  });
                  setIsMigratingTicker(false);
                  router.replace(assetDetailRoute(newSymbol));
                }}
              />
            )}

            {isEditingFixedIncome && heldPosition.fixedIncome && (
              <EditFixedIncomeDialog
                key="edit-fixed-income"
                position={heldPosition}
                fixedIncome={heldPosition.fixedIncome}
                onCancel={() => setIsEditingFixedIncome(false)}
                onConfirm={async (fixedIncome) => {
                  await updateFixedIncome({
                    symbol: heldPosition.symbol,
                    fixedIncome
                  });
                  setIsEditingFixedIncome(false);
                }}
              />
            )}
          </DialogPresence>
        </>
      )}
    </div>
  );
};
