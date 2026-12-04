'use client';

import type { FC } from 'react';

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
import { EmptyState, LoadingState } from '@/components/data-state';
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
import { QuerySection } from '@/components/query-section';
import { SectionHeader } from '@/components/section-header';
import {
  Button,
  Card,
  CardContent,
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

  const requestedCurrency =
    OFFERED_CURRENCIES.find(
      (code) => code === searchParams.get(CURRENCY_PARAM)?.toUpperCase()
    ) ?? null;

  const query = useConsolidatedPortfolio(requestedCurrency);
  const selectedCurrency =
    requestedCurrency ?? query.data?.overview.baseCurrency ?? DEFAULT_CURRENCY;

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
            className="h-auto gap-1.5 p-0 text-muted-foreground"
          >
            <Link href={APP_ROUTES.Protected.Portfolios}>
              <ArrowLeft aria-hidden="true" className="size-4" />

              {tConsolidated('backToPortfolios')}
            </Link>
          </Button>
        }
        action={
          <Select value={selectedCurrency} onValueChange={changeCurrency}>
            <SelectTrigger
              aria-label={tConsolidated('currencyLabel')}
              className="w-28"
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
        }
      />

      <QuerySection
        title={tConsolidated('summaryTitle')}
        query={query}
        errorMessage={tConsolidated('loadFailed')}
        loading={
          <LoadingState label={tConsolidated('loading')}>
            <Skeleton aria-hidden="true" className="h-32 w-full" />
          </LoadingState>
        }
        isEmpty={({ overview }) => overview.portfolioCount === 0}
        empty={
          <EmptyState
            icon={Wallet}
            title={t('overview.noPortfolioTitle')}
            message={t('overview.noPortfolio')}
            action={{
              label: t('overview.createPortfolio'),
              href: APP_ROUTES.Protected.Portfolios
            }}
          />
        }
      >
        {({
          overview,
          marketData,
          allocation,
          concentration,
          byPortfolio,
          income
        }) => (
          <div className="min-w-0 space-y-6">
            <dl className={METRIC_ROW_CLASS}>
              <Metric
                label={t('metrics.totalValue')}
                valueClassName={HEADLINE_VALUE_CLASS}
              >
                <Money
                  value={overview.totalValue}
                  currency={overview.baseCurrency}
                />
              </Metric>

              <Metric
                label={t('metrics.invested')}
                valueClassName={PROMINENT_VALUE_CLASS}
              >
                <Money
                  value={overview.investedValue}
                  currency={overview.baseCurrency}
                />
              </Metric>

              <Metric
                label={t('metrics.profitLoss')}
                valueClassName={PROMINENT_VALUE_CLASS}
              >
                <ProfitLoss
                  value={overview.profitLoss}
                  percent={overview.profitLossPercent}
                  currency={overview.baseCurrency}
                />
              </Metric>

              <Metric
                label={t('metrics.dayChange')}
                valueClassName={PROMINENT_VALUE_CLASS}
              >
                <ProfitLoss
                  value={overview.dayChange}
                  percent={overview.dayChangePercent}
                  currency={overview.baseCurrency}
                />
              </Metric>
            </dl>

            {(marketData.missingQuotes.length > 0 ||
              marketData.missingRates.length > 0) && (
              <InfoNote>
                {tConsolidated('incompleteQuotes', {
                  valued: marketData.valuedPositionCount,
                  held: overview.heldPositionCount,
                  currency: overview.baseCurrency
                })}
              </InfoNote>
            )}

            <ConcentrationCard concentration={concentration} />

            <div className="grid min-w-0 gap-6 lg:grid-cols-2">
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

                        <TableHead className="text-right">
                          {t('metrics.share')}
                        </TableHead>

                        <TableHead className="text-right">
                          {t('metrics.totalValue')}
                        </TableHead>

                        <TableHead className="text-right">
                          {t('metrics.profitLoss')}
                        </TableHead>
                      </TableRow>
                    </TableHeader>

                    <TableBody>
                      {byPortfolio.map((slice) => (
                        <TableRow key={slice.id}>
                          <TableRowHeader>
                            <div className="flex min-w-0 flex-col">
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
                            </div>
                          </TableRowHeader>

                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            <Percentage value={slice.allocation} />
                          </TableCell>

                          <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
                            <Money
                              value={slice.totalValue}
                              currency={overview.baseCurrency}
                            />
                          </TableCell>

                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            <ProfitLoss
                              value={slice.profitLoss}
                              percent={slice.profitLossPercent}
                              currency={overview.baseCurrency}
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
                  {allocation.byType.length === 0 ? (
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
                        {allocation.byType.map((row) => (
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
                                currency={overview.baseCurrency}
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
              assets={allocation.byAsset}
              baseCurrency={overview.baseCurrency}
            />

            <ConsolidatedIncomeCard income={income} />
          </div>
        )}
      </QuerySection>
    </div>
  );
};
