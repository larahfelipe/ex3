'use client';

import { useId, type FC } from 'react';

import Link from 'next/link';

import { ArrowLeft, Layers, RefreshCw, Wallet } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { APP_ROUTES, DEFAULT_CURRENCY } from '@/common/constants';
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
  Percentage,
  ProfitLoss,
  PROMINENT_VALUE_CLASS
} from '@/components/financial';
import { InfoTip } from '@/components/info-tip';
import { MarketDataNotice } from '@/components/market-data-notice';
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
import { useConsolidatedPortfolio } from '@/hooks/use-portfolio';
import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

import { ConcentrationCard } from './concentration-card';
import { ConsolidatedIncomeCard } from './consolidated-income-card';
import { MergedAssetsCard } from './merged-assets-card';

export const ConsolidatedView: FC = () => {
  const t = useTranslations('investments');
  const tConsolidated = useTranslations('investments.consolidated');
  const tNav = useTranslations('navigation.pages');
  const tExclusion = useTranslations('portfolios.exclusion');
  const { formatQuoteTime } = useFormat();
  const summaryHeadingId = useId();
  const byPortfolioHeadingId = useId();
  const byTypeHeadingId = useId();

  const [requestedCurrency, setRequestedCurrency] = useDisplayCurrencyParam();
  const query = useConsolidatedPortfolio(requestedCurrency);
  const consolidated = query.data;
  const selectedCurrency =
    requestedCurrency ??
    consolidated?.overview.baseCurrency ??
    DEFAULT_CURRENCY;

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title={tNav('consolidated')}
        description={tConsolidated('description')}
        navigation={
          <Button
            asChild
            variant="link"
            size="sm"
            className="-my-2 h-auto gap-1.5 px-0 py-2 text-muted-foreground sm:my-0 sm:py-0"
          >
            <Link href={APP_ROUTES.Protected.Portfolios}>
              <ArrowLeft aria-hidden="true" className="size-4" />

              {tConsolidated('backToPortfolios')}
            </Link>
          </Button>
        }
        action={
          <div className="flex items-center gap-2 max-sm:w-full">
            <DisplayCurrencySelect
              label={tConsolidated('currencyLabel')}
              value={selectedCurrency}
              onChange={setRequestedCurrency}
            />

            <IconButton
              icon={RefreshCw}
              variant="outline"
              size="icon"
              label={tConsolidated('refresh')}
              aria-disabled={query.isFetching}
              iconClassName={query.isFetching ? 'animate-spin' : undefined}
              onClick={() => {
                if (!query.isFetching) void query.refetch();
              }}
            />
          </div>
        }
      />

      {query.isPending && !consolidated && (
        <LoadingState label={tConsolidated('loading')}>
          <div className="space-y-6">
            <Skeleton aria-hidden="true" className="h-36 w-full rounded-2xl" />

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

      {query.isError && !consolidated && (
        <ErrorState
          message={tConsolidated('loadFailed')}
          onRetry={() => void query.refetch()}
        />
      )}

      {query.isRefetchError && (
        <StaleState
          isRetrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      )}

      {consolidated !== undefined &&
        consolidated.overview.portfolioCount === 0 &&
        consolidated.excludedPortfolios.length > 0 && (
          <EmptyState
            icon={Layers}
            title={tExclusion('allExcludedTitle')}
            message={tExclusion('allExcluded')}
            action={{
              label: tExclusion('openPortfolios'),
              href: APP_ROUTES.Protected.Portfolios
            }}
          />
        )}

      {consolidated !== undefined &&
        consolidated.overview.portfolioCount === 0 &&
        consolidated.excludedPortfolios.length === 0 && (
          <EmptyState
            icon={Wallet}
            title={t('overview.noPortfolioTitle')}
            message={t('overview.noPortfolio')}
            action={{
              label: t('overview.createPortfolio'),
              href: APP_ROUTES.Protected.Portfolios
            }}
          />
        )}

      {consolidated !== undefined &&
        consolidated.overview.portfolioCount > 0 && (
          <div
            aria-busy={query.isPlaceholderData}
            className={cn(
              'min-w-0 space-y-6 transition-opacity',
              query.isPlaceholderData && 'opacity-60'
            )}
          >
            <section aria-labelledby={summaryHeadingId} className="min-w-0">
              <Card className="min-w-0">
                <SectionHeader
                  id={summaryHeadingId}
                  title={tConsolidated('summaryTitle')}
                />

                <CardContent className="min-w-0 space-y-5">
                  <dl className={METRIC_ROW_CLASS}>
                    <Metric
                      label={t('metrics.totalValue')}
                      info={t('overview.value.definitions.totalValue', {
                        currency: consolidated.overview.baseCurrency
                      })}
                      className="max-sm:basis-full"
                      valueClassName={HEADLINE_VALUE_CLASS}
                    >
                      <Money
                        value={consolidated.overview.totalValue}
                        currency={consolidated.overview.baseCurrency}
                      />
                    </Metric>

                    <Metric
                      label={t('metrics.dayChange')}
                      info={t('overview.value.definitions.dayChange')}
                      valueClassName={PROMINENT_VALUE_CLASS}
                    >
                      <ProfitLoss
                        value={consolidated.overview.dayChange}
                        percent={consolidated.overview.dayChangePercent}
                        currency={consolidated.overview.baseCurrency}
                      />
                    </Metric>

                    <Metric
                      label={t('metrics.invested')}
                      info={t('overview.value.definitions.invested', {
                        currency: consolidated.overview.baseCurrency
                      })}
                      valueClassName={PROMINENT_VALUE_CLASS}
                    >
                      <Money
                        value={consolidated.overview.investedValue}
                        currency={consolidated.overview.baseCurrency}
                      />
                    </Metric>

                    <Metric
                      label={t('metrics.profitLoss')}
                      info={t('overview.value.definitions.profitLoss')}
                      valueClassName={PROMINENT_VALUE_CLASS}
                    >
                      <ProfitLoss
                        value={consolidated.overview.profitLoss}
                        percent={consolidated.overview.profitLossPercent}
                        currency={consolidated.overview.baseCurrency}
                      />
                    </Metric>
                  </dl>

                  <MarketDataNotice
                    marketData={consolidated.marketData}
                    heldPositionCount={consolidated.overview.heldPositionCount}
                    baseCurrency={consolidated.overview.baseCurrency}
                    linkSymbols={false}
                  />

                  {consolidated.overview.quotedAt && (
                    <p className="flex items-start gap-0.5 text-sm text-muted-foreground">
                      <span>
                        {t.rich('metrics.pricesAsOf', {
                          time: formatQuoteTime(consolidated.overview.quotedAt),
                          quoted: (chunks) => (
                            <time dateTime={consolidated.overview.quotedAt}>
                              {chunks}
                            </time>
                          )
                        })}
                      </span>

                      <InfoTip label={t('overview.value.pricesTip')}>
                        {t('overview.value.pricesExplanation')}
                      </InfoTip>
                    </p>
                  )}
                </CardContent>
              </Card>
            </section>

            <ConcentrationCard concentration={consolidated.concentration} />

            <div className="grid min-w-0 gap-6 xl:grid-cols-2">
              <section
                aria-labelledby={byPortfolioHeadingId}
                className="min-w-0"
              >
                <Card className="h-full min-w-0">
                  <SectionHeader
                    id={byPortfolioHeadingId}
                    title={tConsolidated('byPortfolioTitle')}
                  />

                  <CardContent className="min-w-0 space-y-4">
                    <PortfolioSlicesTable
                      label={tConsolidated('byPortfolioTitle')}
                      slices={consolidated.byPortfolio}
                      currency={consolidated.overview.baseCurrency}
                      columns={{
                        portfolio: tConsolidated('portfolioCol'),
                        share: t('metrics.share'),
                        value: t('metrics.totalValue'),
                        profitLoss: t('metrics.profitLoss')
                      }}
                    />

                    <ExcludedPortfoliosNote
                      portfolios={consolidated.excludedPortfolios}
                    />
                  </CardContent>
                </Card>
              </section>

              <section aria-labelledby={byTypeHeadingId} className="min-w-0">
                <Card className="h-full min-w-0">
                  <SectionHeader
                    id={byTypeHeadingId}
                    title={tConsolidated('byTypeTitle')}
                  />

                  <CardContent className="min-w-0">
                    {consolidated.allocation.byType.length === 0 ? (
                      <EmptyState
                        icon={Layers}
                        message={t('allocation.empty')}
                      />
                    ) : (
                      <Table label={tConsolidated('byTypeTitle')}>
                        <TableCaption className="sr-only">
                          {tConsolidated('byTypeTitle')}
                        </TableCaption>

                        <TableHeader>
                          <TableRow>
                            <TableHead>{t('allocation.views.type')}</TableHead>

                            <TableHead className="text-right">
                              {t('metrics.share')}
                            </TableHead>

                            <TableHead className="text-right max-sm:hidden">
                              {t('metrics.value')}
                            </TableHead>
                          </TableRow>
                        </TableHeader>

                        <TableBody>
                          {consolidated.allocation.byType.map((row) => (
                            <TableRow key={row.type}>
                              <TableRowHeader>
                                {t(`instrumentTypes.${row.type}`)}
                              </TableRowHeader>

                              <TableCell className="text-right whitespace-nowrap tabular-nums">
                                <Percentage value={row.allocation} />

                                <span className="block text-xs text-muted-foreground sm:hidden">
                                  <Money
                                    value={row.marketValue}
                                    currency={
                                      consolidated.overview.baseCurrency
                                    }
                                  />
                                </span>
                              </TableCell>

                              <TableCell className="text-right font-medium whitespace-nowrap tabular-nums max-sm:hidden">
                                <Money
                                  value={row.marketValue}
                                  currency={consolidated.overview.baseCurrency}
                                />
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </section>
            </div>

            <MergedAssetsCard
              assets={consolidated.allocation.byAsset}
              baseCurrency={consolidated.overview.baseCurrency}
            />

            <ConsolidatedIncomeCard income={consolidated.income} />
          </div>
        )}
    </div>
  );
};
