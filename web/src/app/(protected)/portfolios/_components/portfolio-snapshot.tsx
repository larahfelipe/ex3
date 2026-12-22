import type { FC } from 'react';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { Metric, Money, ProfitLoss, Trend } from '@/components/financial';
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Skeleton,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from '@/components/ui';
import { usePortfolioOverview } from '@/hooks/use-portfolio';
import { isMarketDataDegraded } from '@/lib/market-data';
import { cn } from '@/lib/utils';

type PortfolioSnapshotProps = Record<'portfolio', Portfolio> &
  Partial<Record<'className', string>>;

const STATUS_CLASS = 'text-sm font-normal text-muted-foreground';

export const PortfolioSnapshot: FC<PortfolioSnapshotProps> = ({
  portfolio,
  className
}) => {
  const { data: overview, isError, refetch } = usePortfolioOverview(portfolio);
  const t = useTranslations('portfolios.totalValue');
  const tSnapshot = useTranslations('portfolios.snapshot');
  const tCommon = useTranslations('common');

  const renderValue = () => {
    if (overview === undefined && isError)
      return (
        <span className="flex flex-wrap items-center gap-2">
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
          <Skeleton aria-hidden="true" className="h-7 w-36" />

          <span className="sr-only">{tCommon('states.loading')}</span>
        </>
      );

    if (overview.heldPositionCount === 0)
      return <span className={STATUS_CLASS}>{t('noHoldings')}</span>;

    if (overview.totalValue === undefined)
      return <span className={STATUS_CLASS}>{t('marketDataUnavailable')}</span>;

    const isDegraded = isMarketDataDegraded(overview.marketData);

    return (
      <span className="inline-flex items-center gap-1.5">
        <Money value={overview.totalValue} currency={overview.baseCurrency} />

        {isDegraded && (
          <Popover>
            <Tooltip>
              <TooltipTrigger asChild>
                <PopoverTrigger
                  aria-label={t('degraded')}
                  className="relative -my-0.5 inline-flex size-5 items-center justify-center rounded-sm text-warning ring-offset-background before:absolute before:-inset-2.5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus sm:before:-inset-1 pointer-coarse:before:-inset-2.5"
                >
                  <TriangleAlert aria-hidden="true" className="size-3.5" />
                </PopoverTrigger>
              </TooltipTrigger>

              <TooltipContent>{t('degraded')}</TooltipContent>
            </Tooltip>

            <PopoverContent
              aria-label={t('degraded')}
              className="w-64 max-w-[min(16rem,calc(100vw-1rem))] text-sm font-normal text-pretty"
            >
              {t('degraded')}
            </PopoverContent>
          </Popover>
        )}
      </span>
    );
  };

  const hasDetails = overview !== undefined && overview.heldPositionCount > 0;

  return (
    <dl className={cn('grid grid-cols-3 gap-x-3 gap-y-4', className)}>
      <Metric
        label={t('label')}
        className="col-span-3 space-y-0.5"
        valueClassName="flex min-h-7 items-center text-xl font-semibold tracking-tight tabular-nums"
      >
        {renderValue()}
      </Metric>

      {hasDetails && (
        <>
          <Metric label={tSnapshot('profitLoss')} valueClassName="text-sm">
            <ProfitLoss
              value={overview.profitLoss}
              percent={overview.profitLossPercent}
              currency={overview.baseCurrency}
            />
          </Metric>

          <Metric label={tSnapshot('dayChange')} valueClassName="text-sm">
            <Trend value={overview.dayChangePercent} />
          </Metric>

          <Metric label={tSnapshot('openPositions')} valueClassName="text-sm">
            {tSnapshot('openPositionsCount', {
              count: overview.heldPositionCount
            })}
          </Metric>
        </>
      )}
    </dl>
  );
};
