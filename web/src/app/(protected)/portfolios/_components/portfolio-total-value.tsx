import type { FC } from 'react';

import { useTranslations } from 'use-intl';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { Metric, Money } from '@/components/financial';
import { Button, Skeleton } from '@/components/ui';
import { usePortfolioOverview } from '@/hooks/use-portfolio';
import { cn } from '@/lib/utils';

type PortfolioTotalValueProps = Record<'portfolio', Portfolio> &
  Partial<Record<'className', string>>;

const STATUS_CLASS = 'text-sm font-normal text-muted-foreground';

export const PortfolioTotalValue: FC<PortfolioTotalValueProps> = ({
  portfolio,
  className
}) => {
  const { data: overview, isError, refetch } = usePortfolioOverview(portfolio);
  const t = useTranslations('portfolios.totalValue');
  const tCommon = useTranslations('common');

  const renderValue = () => {
    if (overview === undefined && isError)
      return (
        <span className="flex flex-wrap items-center gap-2 sm:justify-end">
          <span className="text-sm font-normal text-negative">
            {t('loadFailed')}
          </span>

          <Button
            variant="outline"
            size="xxs"
            aria-label={t('retry', { name: portfolio.name })}
            onClick={() => void refetch()}
          >
            {tCommon('actions.retry')}
          </Button>
        </span>
      );

    if (overview === undefined)
      return (
        <>
          <Skeleton aria-hidden="true" className="h-6 w-28" />

          <span className="sr-only">{tCommon('states.loading')}</span>
        </>
      );

    if (overview.heldPositionCount === 0)
      return <span className={STATUS_CLASS}>{t('noHoldings')}</span>;

    if (overview.totalValue === undefined)
      return <span className={STATUS_CLASS}>{t('marketDataUnavailable')}</span>;

    return (
      <Money value={overview.totalValue} currency={overview.baseCurrency} />
    );
  };

  return (
    <dl
      className={cn(
        'shrink-0 text-right max-sm:w-full max-sm:text-left',
        className
      )}
    >
      <Metric
        label={t('label')}
        className="space-y-0.5"
        valueClassName="flex min-h-6 items-center justify-end tabular-nums max-sm:justify-start"
      >
        {renderValue()}
      </Metric>
    </dl>
  );
};
