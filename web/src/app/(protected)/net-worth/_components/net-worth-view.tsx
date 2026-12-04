'use client';

import { useState, type FC } from 'react';

import Link from 'next/link';

import { ArrowUpRight, Layers, ReceiptText } from 'lucide-react';
import { useTranslations } from 'use-intl';

import {
  APP_ROUTES,
  billsRouteFor,
  DEFAULT_CURRENCY,
  OFFERED_CURRENCIES
} from '@/common/constants';
import { EmptyState, ErrorState, LoadingState } from '@/components/data-state';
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
import { useNetWorth } from '@/hooks/use-net-worth';
import { selectActivePortfolio } from '@/hooks/use-portfolio';
import { cn } from '@/lib/utils';

export const NetWorthView: FC = () => {
  const t = useTranslations('netWorth');
  const [requestedCurrency, setRequestedCurrency] = useState<string | null>(
    null
  );
  const query = useNetWorth(requestedCurrency);
  const snapshot = query.data;
  const selectedCurrency =
    requestedCurrency ?? snapshot?.currency ?? DEFAULT_CURRENCY;

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title={t('title')}
        description={t('description')}
        action={
          <Select value={selectedCurrency} onValueChange={setRequestedCurrency}>
            <SelectTrigger aria-label={t('currencyLabel')} className="h-9 w-24">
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

      {query.isPending && !snapshot && (
        <LoadingState label={t('loading')}>
          <div className="space-y-4">
            <Skeleton aria-hidden="true" className="h-32 w-full rounded-2xl" />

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

      {query.isError && !snapshot && (
        <ErrorState
          message={t('loadFailed')}
          onRetry={() => void query.refetch()}
        />
      )}

      {snapshot && (
        <>
          <Card className="min-w-0">
            <CardContent className="min-w-0 pt-5">
              <dl className={METRIC_ROW_CLASS}>
                <Metric
                  label={t('metrics.netWorth')}
                  info={t('metrics.netWorthInfo')}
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
                  valueClassName={cn(
                    PROMINENT_VALUE_CLASS,
                    snapshot.liabilities.count > 0 && 'text-negative'
                  )}
                >
                  <Money
                    value={snapshot.liabilities.total}
                    currency={snapshot.currency}
                  />
                </Metric>
              </dl>
            </CardContent>
          </Card>

          {!snapshot.isComplete && (
            <InfoNote>
              {t('incompleteWarning', {
                missingQuotes: snapshot.assets.missingQuoteCount,
                unpricedLiabilities: snapshot.liabilities.unpricedCount
              })}
            </InfoNote>
          )}

          <div className="grid min-w-0 gap-6 lg:grid-cols-2">
            <Card className="min-w-0">
              <SectionHeader
                id="net-worth-assets"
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
                    className="h-auto p-0"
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
                {snapshot.assets.byPortfolio.length === 0 ? (
                  <EmptyState
                    icon={Layers}
                    message={t('assets.empty')}
                    action={{
                      label: t('assets.managePortfolios'),
                      href: APP_ROUTES.Protected.Portfolios
                    }}
                  />
                ) : (
                  <Table label={t('assets.title')}>
                    <TableCaption className="sr-only">
                      {t('assets.title')}
                    </TableCaption>

                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('assets.columns.portfolio')}</TableHead>

                        <TableHead className="text-right">
                          {t('assets.columns.share')}
                        </TableHead>

                        <TableHead className="text-right">
                          {t('assets.columns.value')}
                        </TableHead>

                        <TableHead className="text-right">
                          {t('assets.columns.profitLoss')}
                        </TableHead>
                      </TableRow>
                    </TableHeader>

                    <TableBody>
                      {snapshot.assets.byPortfolio.map((slice) => (
                        <TableRow key={slice.id}>
                          <TableRowHeader>
                            <Link
                              href={APP_ROUTES.Protected.Overview}
                              onClick={() => selectActivePortfolio(slice.id)}
                              className="font-medium underline-offset-4 hover:underline"
                            >
                              {slice.name}
                            </Link>
                          </TableRowHeader>

                          <TableCell className="text-right tabular-nums">
                            <Percentage value={slice.allocation} />
                          </TableCell>

                          <TableCell className="text-right font-medium tabular-nums">
                            <Money
                              value={slice.totalValue}
                              currency={snapshot.currency}
                            />
                          </TableCell>

                          <TableCell className="text-right tabular-nums">
                            <ProfitLoss
                              value={slice.profitLoss}
                              percent={slice.profitLossPercent}
                              currency={snapshot.currency}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <SectionHeader
                id="net-worth-liabilities"
                title={t('liabilities.title')}
                description={t('liabilities.description', {
                  count: snapshot.liabilities.count
                })}
                action={
                  <Button
                    asChild
                    variant="link"
                    size="sm"
                    className="h-auto p-0"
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
                          <TableHead>{t('liabilities.columns.kind')}</TableHead>

                          <TableHead className="text-right">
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
                            ['recurring', snapshot.liabilities.byKind.recurring]
                          ] as const
                        ).map(([key, bucket]) => (
                          <TableRow key={key}>
                            <TableRowHeader>
                              {t(`liabilities.kinds.${key}`)}
                            </TableRowHeader>

                            <TableCell className="text-right tabular-nums">
                              {bucket.count}
                            </TableCell>

                            <TableCell className="text-right font-medium tabular-nums">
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
                        className="block min-w-0 rounded-lg border p-3 transition-colors hover:bg-muted/50"
                      >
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
                      </Link>

                      <Link
                        href={APP_ROUTES.Protected.FinanceCards}
                        className="block min-w-0 rounded-lg border p-3 transition-colors hover:bg-muted/50"
                      >
                        <Metric as="div" label={t('liabilities.creditCards')}>
                          <Money
                            value={snapshot.liabilities.creditCards.amount}
                            currency={snapshot.currency}
                          />
                        </Metric>
                      </Link>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
};
