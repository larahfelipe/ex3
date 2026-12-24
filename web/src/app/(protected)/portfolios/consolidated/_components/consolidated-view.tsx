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
import { EmberPlate } from '@/components/ember-plate';
import { ExcludedPortfoliosNote } from '@/components/excluded-portfolios-note';
import { Money, Percentage } from '@/components/financial';
import { PageHeader } from '@/components/page-header';
import { PortfolioSlicesTable } from '@/components/portfolio-slices-table';
import { PortfolioValueSummary } from '@/components/portfolio-value-summary';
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
import { cn } from '@/lib/utils';

import { ConcentrationCard } from './concentration-card';
import { ConsolidatedIncomeCard } from './consolidated-income-card';
import { MergedAssetsCard } from './merged-assets-card';

export const ConsolidatedView: FC = () => {
  const t = useTranslations('investments');
  const tConsolidated = useTranslations('investments.consolidated');
  const tNav = useTranslations('navigation.pages');
  const tExclusion = useTranslations('portfolios.exclusion');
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
              <EmberPlate>
                <SectionHeader
                  id={summaryHeadingId}
                  title={tConsolidated('summaryTitle')}
                />

                <CardContent>
                  <PortfolioValueSummary
                    overview={consolidated.overview}
                    marketData={consolidated.marketData}
                    linkSymbols={false}
                  />
                </CardContent>
              </EmberPlate>
            </section>

            <ConcentrationCard concentration={consolidated.concentration} />

            <div className="grid min-w-0 gap-6 xl:grid-cols-2">
              <section
                aria-labelledby={byPortfolioHeadingId}
                className="min-w-0"
              >
                <Card frame="open" className="h-full min-w-0">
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
                <Card frame="open" className="h-full min-w-0">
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
