import type { FC } from 'react';

import { useTranslations } from 'use-intl';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { EmptyState, LoadingState } from '@/components/data-state';
import {
  HERO_VALUE_CLASS,
  Metric,
  METRIC_ROW_CLASS,
  Money,
  MoneyFigure,
  ProfitLoss,
  PROMINENT_VALUE_CLASS
} from '@/components/financial';
import { InfoTip } from '@/components/info-tip';
import { MarketDataNotice } from '@/components/market-data-notice';
import { QuerySection } from '@/components/query-section';
import { RefreshPortfolioButton } from '@/components/refresh-portfolio-button';
import { Skeleton } from '@/components/ui';
import { usePortfolioOverview } from '@/hooks/use-portfolio';
import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

type PortfolioValueCardProps = Record<'portfolio', Portfolio>;

export const PortfolioValueCard: FC<PortfolioValueCardProps> = ({
  portfolio
}) => {
  const overviewQuery = usePortfolioOverview(portfolio);
  const t = useTranslations('investments');
  const { formatQuoteTime } = useFormat();

  return (
    <QuerySection
      title={t('overview.value.title')}
      action={<RefreshPortfolioButton portfolio={portfolio} />}
      isHero
      query={overviewQuery}
      errorMessage={t('overview.value.loadFailed')}
      loading={
        <LoadingState label={t('overview.value.loading')}>
          <div className="space-y-3">
            <Skeleton aria-hidden="true" className="h-9 w-48 max-w-full" />

            <Skeleton aria-hidden="true" className="h-5 w-72 max-w-full" />
          </div>
        </LoadingState>
      }
      empty={<EmptyState message={t('overview.value.empty')} />}
      isEmpty={({ heldPositionCount }) => heldPositionCount === 0}
    >
      {({
        baseCurrency,
        totalValue,
        dayChange,
        dayChangePercent,
        investedValue,
        profitLoss,
        profitLossPercent,
        quotedAt,
        heldPositionCount,
        marketData
      }) => (
        <div className="space-y-6">
          <dl>
            <Metric
              label={t('metrics.totalValue')}
              info={t('overview.value.definitions.totalValue', {
                currency: baseCurrency
              })}
              valueClassName={HERO_VALUE_CLASS}
            >
              <MoneyFigure value={totalValue} currency={baseCurrency} />
            </Metric>
          </dl>

          <dl className={cn(METRIC_ROW_CLASS, 'border-t pt-5')}>
            <Metric
              label={t('metrics.dayChange')}
              info={t('overview.value.definitions.dayChange')}
              valueClassName={PROMINENT_VALUE_CLASS}
            >
              <ProfitLoss
                value={dayChange}
                percent={dayChangePercent}
                currency={baseCurrency}
              />
            </Metric>

            <Metric
              label={t('metrics.invested')}
              info={t('overview.value.definitions.invested', {
                currency: baseCurrency
              })}
              valueClassName={PROMINENT_VALUE_CLASS}
            >
              <Money value={investedValue} currency={baseCurrency} />
            </Metric>

            <Metric
              label={t('metrics.profitLoss')}
              info={t('overview.value.definitions.profitLoss')}
              valueClassName={PROMINENT_VALUE_CLASS}
            >
              <ProfitLoss
                value={profitLoss}
                percent={profitLossPercent}
                currency={baseCurrency}
              />
            </Metric>
          </dl>

          <MarketDataNotice
            marketData={marketData}
            heldPositionCount={heldPositionCount}
            baseCurrency={baseCurrency}
          />

          {quotedAt && (
            <p className="flex items-start gap-0.5 text-sm text-muted-foreground">
              <span>
                {t.rich('metrics.pricesAsOf', {
                  time: formatQuoteTime(quotedAt),
                  quoted: (chunks) => <time dateTime={quotedAt}>{chunks}</time>
                })}
              </span>

              <InfoTip label={t('overview.value.pricesTip')}>
                {t('overview.value.pricesExplanation')}
              </InfoTip>
            </p>
          )}
        </div>
      )}
    </QuerySection>
  );
};
