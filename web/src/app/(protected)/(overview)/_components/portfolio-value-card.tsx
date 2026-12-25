import type { FC } from 'react';

import { useTranslations } from 'use-intl';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { EmptyState, LoadingState } from '@/components/data-state';
import { PortfolioValueSummary } from '@/components/portfolio-value-summary';
import { QuerySection } from '@/components/query-section';
import { RefreshPortfolioButton } from '@/components/refresh-portfolio-button';
import { Skeleton } from '@/components/ui';
import { usePortfolioOverview } from '@/hooks/use-portfolio';

type PortfolioValueCardProps = Record<'portfolio', Portfolio>;

export const PortfolioValueCard: FC<PortfolioValueCardProps> = ({
  portfolio
}) => {
  const overviewQuery = usePortfolioOverview(portfolio);
  const t = useTranslations('investments');

  return (
    <QuerySection
      title={t('overview.value.title')}
      action={<RefreshPortfolioButton portfolio={portfolio} />}
      surface="sheet"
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
      {({ marketData, ...overview }) => (
        <PortfolioValueSummary overview={overview} marketData={marketData} />
      )}
    </QuerySection>
  );
};
