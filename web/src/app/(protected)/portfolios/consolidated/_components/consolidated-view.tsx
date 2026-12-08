'use client';

import { useId, type FC } from 'react';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import { ArrowLeft, Layers, Wallet } from 'lucide-react';
import { useTranslations } from 'use-intl';

import {
  APP_ROUTES,
  DEFAULT_CURRENCY,
  OFFERED_CURRENCIES
} from '@/common/constants';
import { updateUrlQuery } from '@/common/utils';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StaleState
} from '@/components/data-state';
import {
  HEADLINE_VALUE_CLASS,
  Metric,
  METRIC_ROW_CLASS,
  Money,
  Percentage,
  ProfitLoss,
  PROMINENT_VALUE_CLASS
} from '@/components/financial';
import { InfoNote } from '@/components/info-note';
import { PageHeader } from '@/components/page-header';
import { SectionHeader } from '@/components/section-header';
import {
  Button,
  Card,
  CardContent,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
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
import {
  selectActivePortfolio,
  useConsolidatedPortfolio
} from '@/hooks/use-portfolio';

import { ConcentrationCard } from './concentration-card';
import { ConsolidatedIncomeCard } from './consolidated-income-card';
import { MergedAssetsCard } from './merged-assets-card';

const CURRENCY_PARAM = 'currency';

export const ConsolidatedView: FC = () => {
  const t = useTranslations('investments');
  const tConsolidated = useTranslations('investments.consolidated');
  const tNav = useTranslations('navigation.pages');
  const searchParams = useSearchParams();
  const currencyId = useId();
  const summaryHeadingId = useId();

  const requestedCurrency =
    OFFERED_CURRENCIES.find(
      (code) => code === searchParams.get(CURRENCY_PARAM)?.toUpperCase()
    ) ?? null;

  const query = useConsolidatedPortfolio(requestedCurrency);
  const consolidated = query.data;
  const selectedCurrency =
    requestedCurrency ??
    consolidated?.overview.baseCurrency ??
    DEFAULT_CURRENCY;

  const changeCurrency = (nextCurrency: string) => {
    const params = new URLSearchParams(searchParams);
    params.set(CURRENCY_PARAM, nextCurrency);
    updateUrlQuery(params);
  };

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
          <div className="flex items-center gap-2">
            <Label
              htmlFor={currencyId}
              className="text-sm font-normal text-muted-foreground"
            >
              {tConsolidated('currencyLabel')}
            </Label>

            <Select value={selectedCurrency} onValueChange={changeCurrency}>
              <SelectTrigger
                id={currencyId}
                className="h-(--control-height) w-28"
              >
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                {OFFERED_CURRENCIES.map((code) => (
                  <SelectItem key={code} value={code}>
                    {code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
        consolidated.overview.portfolioCount === 0 && (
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
          <>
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
                      className="max-sm:basis-full"
                      valueClassName={HEADLINE_VALUE_CLASS}
                    >
                      <Money
                        value={consolidated.overview.totalValue}
                        currency={consolidated.overview.baseCurrency}
                      />
                    </Metric>

                    <Metric
                      label={t('metrics.invested')}
                      valueClassName={PROMINENT_VALUE_CLASS}
                    >
                      <Money
                        value={consolidated.overview.investedValue}
                        currency={consolidated.overview.baseCurrency}
                      />
                    </Metric>

                    <Metric
                      label={t('metrics.profitLoss')}
                      valueClassName={PROMINENT_VALUE_CLASS}
                    >
                      <ProfitLoss
                        value={consolidated.overview.profitLoss}
                        percent={consolidated.overview.profitLossPercent}
                        currency={consolidated.overview.baseCurrency}
                      />
                    </Metric>

                    <Metric
                      label={t('metrics.dayChange')}
                      valueClassName={PROMINENT_VALUE_CLASS}
                    >
                      <ProfitLoss
                        value={consolidated.overview.dayChange}
                        percent={consolidated.overview.dayChangePercent}
                        currency={consolidated.overview.baseCurrency}
                      />
                    </Metric>
                  </dl>

                  {(consolidated.marketData.missingQuotes.length > 0 ||
                    consolidated.marketData.missingRates.length > 0) && (
                    <InfoNote>
                      {tConsolidated('incompleteQuotes', {
                        valued: consolidated.marketData.valuedPositionCount,
                        held: consolidated.overview.heldPositionCount,
                        currency: consolidated.overview.baseCurrency
                      })}
                    </InfoNote>
                  )}
                </CardContent>
              </Card>
            </section>

            <ConcentrationCard concentration={consolidated.concentration} />

            <div className="grid min-w-0 gap-6 xl:grid-cols-2">
              <Card className="min-w-0">
                <SectionHeader
                  id="consolidated-by-portfolio"
                  title={tConsolidated('byPortfolioTitle')}
                />

                <CardContent className="min-w-0">
                  <Table label={tConsolidated('byPortfolioTitle')}>
                    <TableCaption className="sr-only">
                      {tConsolidated('byPortfolioTitle')}
                    </TableCaption>

                    <TableHeader>
                      <TableRow>
                        <TableHead>{tConsolidated('portfolioCol')}</TableHead>

                        <TableHead className="text-right max-sm:hidden">
                          {t('metrics.share')}
                        </TableHead>

                        <TableHead className="text-right">
                          {t('metrics.totalValue')}
                        </TableHead>

                        <TableHead className="text-right max-sm:hidden">
                          {t('metrics.profitLoss')}
                        </TableHead>
                      </TableRow>
                    </TableHeader>

                    <TableBody>
                      {consolidated.byPortfolio.map((slice) => (
                        <TableRow key={slice.id}>
                          <TableRowHeader>
                            <div className="flex min-w-0 flex-col items-start gap-0.5">
                              <Link
                                href={APP_ROUTES.Protected.Overview}
                                onClick={() => selectActivePortfolio(slice.id)}
                                className="font-medium underline-offset-4 hover:underline"
                              >
                                {slice.name}
                              </Link>

                              <span className="text-xs text-muted-foreground">
                                {tConsolidated('portfolioMeta', {
                                  currency: slice.baseCurrency,
                                  count: slice.heldPositionCount
                                })}
                              </span>

                              <span className="text-sm tabular-nums sm:hidden">
                                <ProfitLoss
                                  value={slice.profitLoss}
                                  percent={slice.profitLossPercent}
                                  currency={consolidated.overview.baseCurrency}
                                />
                              </span>
                            </div>
                          </TableRowHeader>

                          <TableCell className="text-right whitespace-nowrap tabular-nums max-sm:hidden">
                            <Percentage value={slice.allocation} />
                          </TableCell>

                          <TableCell className="text-right tabular-nums">
                            <div className="flex flex-col items-end gap-0.5">
                              <span className="font-medium whitespace-nowrap">
                                <Money
                                  value={slice.totalValue}
                                  currency={consolidated.overview.baseCurrency}
                                />
                              </span>

                              <span className="text-xs whitespace-nowrap text-muted-foreground sm:hidden">
                                <Percentage value={slice.allocation} />
                              </span>
                            </div>
                          </TableCell>

                          <TableCell className="text-right whitespace-nowrap tabular-nums max-sm:hidden">
                            <ProfitLoss
                              value={slice.profitLoss}
                              percent={slice.profitLossPercent}
                              currency={consolidated.overview.baseCurrency}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card className="min-w-0">
                <SectionHeader
                  id="consolidated-by-type"
                  title={tConsolidated('byTypeTitle')}
                />

                <CardContent className="min-w-0">
                  {consolidated.allocation.byType.length === 0 ? (
                    <EmptyState icon={Layers} message={t('allocation.empty')} />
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

                          <TableHead className="text-right">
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
                            </TableCell>

                            <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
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
            </div>

            <MergedAssetsCard
              assets={consolidated.allocation.byAsset}
              baseCurrency={consolidated.overview.baseCurrency}
            />

            <ConsolidatedIncomeCard income={consolidated.income} />
          </>
        )}
    </div>
  );
};
