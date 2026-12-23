'use client';

import { useId, type FC } from 'react';

import Link from 'next/link';

import {
  ArrowUpRight,
  Layers,
  ReceiptText,
  RefreshCw,
  TriangleAlert
} from 'lucide-react';
import { useTranslations } from 'use-intl';

import {
  APP_ROUTES,
  billsRouteFor,
  DEFAULT_CURRENCY
} from '@/common/constants';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StaleState
} from '@/components/data-state';
import {
  DisplayCurrencySelect,
  useDisplayCurrencyParam
} from '@/components/display-currency-select';
import { ExcludedPortfoliosNote } from '@/components/excluded-portfolios-note';
import {
  HEADLINE_VALUE_CLASS,
  Metric,
  METRIC_ROW_CLASS,
  Money,
  PROMINENT_VALUE_CLASS
} from '@/components/financial';
import { PageHeader } from '@/components/page-header';
import { PortfolioSlicesTable } from '@/components/portfolio-slices-table';
import { SectionHeader } from '@/components/section-header';
import {
  Button,
  Card,
  CardContent,
  IconButton,
  Skeleton,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader
} from '@/components/ui';
import { useNetWorth } from '@/hooks/use-net-worth';
import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

const HIGHLIGHT_LINK_CLASS =
  'group flex min-w-0 items-start justify-between gap-2 rounded-lg border p-3 ring-offset-background transition-colors hover:bg-muted/50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2';

export const NetWorthView: FC = () => {
  const t = useTranslations('netWorth');
  const tExclusion = useTranslations('portfolios.exclusion');
  const { formatList, formatPercent } = useFormat();
  const assetsHeadingId = useId();
  const liabilitiesHeadingId = useId();
  const [requestedCurrency, setRequestedCurrency] = useDisplayCurrencyParam();
  const query = useNetWorth(requestedCurrency);
  const snapshot = query.data;
  const selectedCurrency =
    requestedCurrency ?? snapshot?.currency ?? DEFAULT_CURRENCY;

  const assetsValue =
    snapshot?.assets.total !== null && snapshot?.assets.total !== undefined
      ? Math.max(0, Number(snapshot.assets.total))
      : null;
  const liabilitiesValue =
    snapshot !== undefined
      ? Math.max(0, Number(snapshot.liabilities.total))
      : 0;
  const combinedTotal =
    assetsValue !== null ? assetsValue + liabilitiesValue : 0;
  const assetsShare =
    assetsValue !== null && combinedTotal > 0
      ? assetsValue / combinedTotal
      : null;
  const liabilitiesShare =
    assetsShare !== null ? Math.max(0, 1 - assetsShare) : null;

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title={t('title')}
        description={t('description')}
        action={
          <div className="flex items-center gap-2 max-sm:w-full">
            <DisplayCurrencySelect
              label={t('currencyLabel')}
              value={selectedCurrency}
              onChange={setRequestedCurrency}
            />

            <IconButton
              icon={RefreshCw}
              variant="outline"
              size="icon"
              label={t('refresh')}
              aria-disabled={query.isFetching}
              iconClassName={query.isFetching ? 'animate-spin' : undefined}
              onClick={() => {
                if (!query.isFetching) void query.refetch();
              }}
            />
          </div>
        }
      />

      {query.isPending && !snapshot && (
        <LoadingState label={t('loading')}>
          <div className="space-y-4">
            <Skeleton aria-hidden="true" className="h-32 w-full rounded-2xl" />

            <div className="grid gap-6 xl:grid-cols-2">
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

      {query.isError && !snapshot && (
        <ErrorState
          message={t('loadFailed')}
          onRetry={() => void query.refetch()}
        />
      )}

      {query.isRefetchError && (
        <StaleState
          isRetrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      )}

      {snapshot && (
        <div
          aria-busy={query.isPlaceholderData}
          className={cn(
            'min-w-0 space-y-6 transition-opacity',
            query.isPlaceholderData && 'opacity-60'
          )}
        >
          <Card className="min-w-0">
            <CardContent className="min-w-0 space-y-5 pt-4 sm:pt-5">
              <dl className={METRIC_ROW_CLASS}>
                <Metric
                  label={t('metrics.netWorth')}
                  info={t('metrics.netWorthInfo')}
                  className="max-sm:basis-full"
                  valueClassName={cn(
                    HEADLINE_VALUE_CLASS,
                    snapshot.netWorth !== null &&
                      Number(snapshot.netWorth) < 0 &&
                      'text-negative'
                  )}
                >
                  <Money
                    value={snapshot.netWorth ?? undefined}
                    currency={snapshot.currency}
                  />
                </Metric>

                <Metric
                  label={t('metrics.assets')}
                  info={t('metrics.assetsInfo')}
                  valueClassName={PROMINENT_VALUE_CLASS}
                >
                  <Money
                    value={snapshot.assets.total ?? undefined}
                    currency={snapshot.currency}
                  />
                </Metric>

                <Metric
                  label={t('metrics.liabilities')}
                  info={t('metrics.liabilitiesInfo')}
                  valueClassName={PROMINENT_VALUE_CLASS}
                >
                  <Money
                    value={snapshot.liabilities.total}
                    currency={snapshot.currency}
                  />
                </Metric>
              </dl>

              {assetsShare !== null && liabilitiesShare !== null && (
                <div className="space-y-1.5 border-t pt-4">
                  <div
                    role="img"
                    aria-label={t('proportionLabel')}
                    className="flex h-2 overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className="h-full bg-positive transition-all"
                      style={{ width: `${assetsShare * 100}%` }}
                    />

                    {liabilitiesShare > 0 && (
                      <div
                        className="h-full bg-negative/80 transition-all"
                        style={{ width: `${liabilitiesShare * 100}%` }}
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="size-2 rounded-full bg-positive"
                      />

                      {t('assetsShare', {
                        share: formatPercent(assetsShare)
                      })}
                    </span>

                    <span className="inline-flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="size-2 rounded-full bg-negative/80"
                      />

                      {t('liabilitiesShare', {
                        share: formatPercent(liabilitiesShare)
                      })}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {!snapshot.isComplete && (
            <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm">
              <TriangleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-warning"
              />

              <div className="min-w-0 space-y-1">
                <p>
                  {t('incompleteWarning', {
                    missingQuotes: snapshot.assets.missingQuoteCount,
                    unpricedLiabilities: snapshot.liabilities.unpricedCount
                  })}
                </p>

                {snapshot.liabilities.unpricedCurrencies.length > 0 && (
                  <p className="text-muted-foreground">
                    {t('unpricedCurrenciesNote', {
                      currencies: formatList(
                        snapshot.liabilities.unpricedCurrencies
                      )
                    })}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="grid min-w-0 gap-6 xl:grid-cols-2">
            <section aria-labelledby={assetsHeadingId} className="min-w-0">
              <Card className="h-full min-w-0">
                <SectionHeader
                  id={assetsHeadingId}
                  title={t('assets.title')}
                  description={t('assets.description', {
                    portfolios: snapshot.assets.portfolioCount,
                    positions: snapshot.assets.heldPositionCount
                  })}
                  action={
                    <Button
                      asChild
                      variant="link"
                      size="sm"
                      className="-my-2 h-auto px-0 py-2 sm:my-0 sm:py-0"
                    >
                      <Link
                        href={
                          requestedCurrency !== null
                            ? `${APP_ROUTES.Protected.Consolidated}?currency=${requestedCurrency}`
                            : APP_ROUTES.Protected.Consolidated
                        }
                        className="inline-flex items-center gap-1"
                      >
                        {t('assets.viewConsolidated')}

                        <ArrowUpRight size={14} aria-hidden="true" />
                      </Link>
                    </Button>
                  }
                />

                <CardContent className="min-w-0 space-y-4">
                  {snapshot.assets.byPortfolio.length === 0 ||
                  snapshot.assets.heldPositionCount === 0 ? (
                    <EmptyState
                      icon={Layers}
                      message={
                        snapshot.assets.portfolioCount === 0 &&
                        snapshot.assets.excludedPortfolios.length > 0
                          ? tExclusion('allExcluded')
                          : t('assets.empty')
                      }
                      action={{
                        label: t('assets.managePortfolios'),
                        href: APP_ROUTES.Protected.Portfolios
                      }}
                    />
                  ) : (
                    <PortfolioSlicesTable
                      label={t('assets.title')}
                      slices={snapshot.assets.byPortfolio}
                      currency={snapshot.currency}
                      columns={{
                        portfolio: t('assets.columns.portfolio'),
                        share: t('assets.columns.share'),
                        value: t('assets.columns.value'),
                        profitLoss: t('assets.columns.profitLoss')
                      }}
                    />
                  )}

                  {snapshot.assets.portfolioCount > 0 && (
                    <ExcludedPortfoliosNote
                      portfolios={snapshot.assets.excludedPortfolios}
                    />
                  )}
                </CardContent>
              </Card>
            </section>

            <section aria-labelledby={liabilitiesHeadingId} className="min-w-0">
              <Card className="h-full min-w-0">
                <SectionHeader
                  id={liabilitiesHeadingId}
                  title={t('liabilities.title')}
                  description={t('liabilities.description', {
                    count: snapshot.liabilities.count
                  })}
                  action={
                    <Button
                      asChild
                      variant="link"
                      size="sm"
                      className="-my-2 h-auto px-0 py-2 sm:my-0 sm:py-0"
                    >
                      <Link
                        href={billsRouteFor({ status: 'OPEN' })}
                        className="inline-flex items-center gap-1"
                      >
                        {t('liabilities.viewBills')}

                        <ArrowUpRight size={14} aria-hidden="true" />
                      </Link>
                    </Button>
                  }
                />

                <CardContent className="min-w-0 space-y-4">
                  {snapshot.liabilities.count === 0 ? (
                    <EmptyState
                      icon={ReceiptText}
                      message={t('liabilities.empty')}
                    />
                  ) : (
                    <>
                      <Table label={t('liabilities.title')}>
                        <TableCaption className="sr-only">
                          {t('liabilities.title')}
                        </TableCaption>

                        <TableHeader>
                          <TableRow>
                            <TableHead>
                              {t('liabilities.columns.kind')}
                            </TableHead>

                            <TableHead className="text-right max-sm:hidden">
                              {t('liabilities.columns.bills')}
                            </TableHead>

                            <TableHead className="text-right">
                              {t('liabilities.columns.amount')}
                            </TableHead>
                          </TableRow>
                        </TableHeader>

                        <TableBody>
                          {(
                            [
                              ['oneTime', snapshot.liabilities.byKind.oneTime],
                              [
                                'installments',
                                snapshot.liabilities.byKind.installments
                              ],
                              [
                                'recurring',
                                snapshot.liabilities.byKind.recurring
                              ]
                            ] as const
                          ).map(([key, bucket]) => (
                            <TableRow key={key}>
                              <TableRowHeader>
                                {t(`liabilities.kinds.${key}`)}

                                <span className="block text-xs text-muted-foreground tabular-nums sm:hidden">
                                  {t('liabilities.billCount', {
                                    count: bucket.count
                                  })}
                                </span>
                              </TableRowHeader>

                              <TableCell className="text-right whitespace-nowrap tabular-nums max-sm:hidden">
                                {bucket.count}
                              </TableCell>

                              <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
                                <Money
                                  value={bucket.amount}
                                  currency={snapshot.currency}
                                />
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>

                      <div className="grid min-w-0 gap-3 border-t pt-4 sm:grid-cols-2">
                        <Link
                          href={billsRouteFor({ status: 'OVERDUE' })}
                          className={HIGHLIGHT_LINK_CLASS}
                        >
                          <div className="min-w-0 space-y-1">
                            <Metric
                              as="div"
                              label={t('liabilities.overdue')}
                              valueClassName={cn(
                                snapshot.liabilities.overdue.count > 0 &&
                                  'text-negative'
                              )}
                            >
                              <Money
                                value={snapshot.liabilities.overdue.amount}
                                currency={snapshot.currency}
                              />
                            </Metric>

                            <p className="text-xs text-muted-foreground">
                              {t('liabilities.overdueCount', {
                                count: snapshot.liabilities.overdue.count
                              })}
                            </p>
                          </div>

                          <ArrowUpRight
                            size={15}
                            aria-hidden="true"
                            className="mt-0.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                          />
                        </Link>

                        <Link
                          href={APP_ROUTES.Protected.FinanceCards}
                          className={HIGHLIGHT_LINK_CLASS}
                        >
                          <div className="min-w-0 space-y-1">
                            <Metric
                              as="div"
                              label={t('liabilities.creditCards')}
                            >
                              <Money
                                value={snapshot.liabilities.creditCards.amount}
                                currency={snapshot.currency}
                              />
                            </Metric>

                            <p className="text-xs text-muted-foreground">
                              {t('liabilities.creditCardsCount', {
                                count: snapshot.liabilities.creditCards.count
                              })}
                            </p>
                          </div>

                          <ArrowUpRight
                            size={15}
                            aria-hidden="true"
                            className="mt-0.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                          />
                        </Link>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
