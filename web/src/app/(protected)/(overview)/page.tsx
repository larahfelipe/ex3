'use client';

import { useRef, useState } from 'react';

import Link from 'next/link';

import { Layers, Plus, Wallet } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { APP_ROUTES } from '@/common/constants';
import { AssetDialogs, type AssetDialog } from '@/components/asset-dialogs';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StaleState
} from '@/components/data-state';
import { PageHeader } from '@/components/page-header';
import { PerformanceChart } from '@/components/performance-chart';
import { PortfolioSettingsButton } from '@/components/portfolio-settings-button';
import { PortfolioSwitcher } from '@/components/portfolio-switcher';
import { Button } from '@/components/ui';
import { usePageParam } from '@/hooks/use-page-param';
import {
  LISTED_PORTFOLIOS_PAGE,
  useActivePortfolio,
  usePortfolios
} from '@/hooks/use-portfolio';
import { useTransactions } from '@/hooks/use-transactions';
import { FIRST_PAGE } from '@/lib/pagination';
import { cn } from '@/lib/utils';
import type { Maybe } from '@/types';

import { AllocationChart } from './_components/allocation-chart';
import {
  GettingStarted,
  useGettingStartedDismissal,
  useGettingStartedStage
} from './_components/getting-started';
import { IncomeSummary } from './_components/income-summary';
import { PortfolioGoalsCard } from './_components/portfolio-goals-card';
import { PortfolioValueCard } from './_components/portfolio-value-card';
import {
  POSITIONS_PAGE_PARAM,
  PositionsSummary
} from './_components/positions-summary';
import {
  RECENT_TRANSACTIONS_PAGE,
  RecentTransactions
} from './_components/recent-transactions';

export default function Overview() {
  const [assetDialog, setAssetDialog] = useState<Maybe<AssetDialog>>(null);
  const guideDismissal = useGettingStartedDismissal();
  const addAssetButtonRef = useRef<HTMLButtonElement>(null);
  const t = useTranslations('investments.overview');
  const tNavigation = useTranslations('navigation.pages');
  const [positionsPage, goToPositionsPage] = usePageParam(POSITIONS_PAGE_PARAM);

  const {
    data: portfolio,
    isPending,
    isError,
    isRefetchError,
    isFetching,
    isSuccess,
    refetch
  } = useActivePortfolio();
  const { data: listedPortfolios } = usePortfolios(LISTED_PORTFOLIOS_PAGE);
  const hasMultiplePortfolios = (listedPortfolios?.pagination.total ?? 0) > 1;

  const recentTransactionsQuery = useTransactions(
    portfolio,
    RECENT_TRANSACTIONS_PAGE
  );
  const recentTransactions = recentTransactionsQuery.data;
  const guideStage = useGettingStartedStage(
    portfolio?.id,
    recentTransactions?.total,
    addAssetButtonRef
  );
  const isGuideDismissed = guideDismissal.isDismissed;
  const isGuideStageShown =
    guideStage === 'open' ||
    guideStage === 'complete' ||
    guideStage === 'leaving';
  const isResolvingGuide =
    !isGuideDismissed &&
    portfolio !== undefined &&
    portfolio !== null &&
    ((recentTransactions === undefined && !recentTransactionsQuery.isError) ||
      (guideDismissal.isPending && isGuideStageShown));
  const isGuideShown =
    !isGuideDismissed && !guideDismissal.isPending && isGuideStageShown;

  const openAddAssetDialog = () => setAssetDialog({ kind: 'add-asset' });

  const resetPositionsPage = () => {
    if (positionsPage !== FIRST_PAGE) goToPositionsPage(FIRST_PAGE);
  };

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title={tNavigation('overview')}
        isPending={isPending}
        description={
          portfolio
            ? t('description', {
                name: portfolio.name,
                currency: portfolio.baseCurrency
              })
            : undefined
        }
        action={
          portfolio && (
            <div className="flex flex-wrap items-center gap-2 max-sm:w-full sm:gap-3">
              <div className="flex min-w-0 items-center gap-2 max-sm:has-[[role=combobox]]:w-full">
                <PortfolioSwitcher
                  portfolio={portfolio}
                  onSwitch={resetPositionsPage}
                  className="min-w-0 max-sm:w-auto max-sm:flex-1"
                />

                <PortfolioSettingsButton portfolio={portfolio} />
              </div>

              <div className="flex flex-wrap items-center gap-2 max-sm:contents">
                {hasMultiplePortfolios && (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="gap-1.5 max-sm:flex-1"
                  >
                    <Link href={APP_ROUTES.Protected.Consolidated}>
                      <Layers size={16} aria-hidden="true" />

                      {t('consolidatedLink')}
                    </Link>
                  </Button>
                )}

                <Button
                  ref={addAssetButtonRef}
                  size="sm"
                  className="gap-1.5 max-sm:flex-1"
                  onClick={openAddAssetDialog}
                >
                  <Plus size={16} aria-hidden="true" />

                  {t('addAsset')}
                </Button>
              </div>
            </div>
          )
        }
      />

      {isPending && (
        <LoadingState label={t('loading')} className="h-64 rounded-2xl" />
      )}

      {isError && !portfolio && (
        <ErrorState message={t('loadFailed')} onRetry={refetch} />
      )}

      {isRefetchError && (
        <StaleState isRetrying={isFetching} onRetry={refetch} />
      )}

      {isSuccess && !portfolio && (
        <EmptyState
          icon={Wallet}
          title={t('noPortfolioTitle')}
          message={t('noPortfolio')}
          action={{
            label: t('createPortfolio'),
            href: APP_ROUTES.Protected.Portfolios
          }}
        />
      )}

      {portfolio && (
        <>
          {isResolvingGuide ? (
            <LoadingState label={t('loading')} className="h-64 rounded-2xl" />
          ) : isGuideShown ? (
            <GettingStarted
              portfolio={portfolio}
              isComplete={guideStage !== 'open'}
              isLeaving={guideStage === 'leaving'}
              onAddAsset={openAddAssetDialog}
              onDismiss={() => {
                addAssetButtonRef.current?.focus();
                guideDismissal.dismiss();
              }}
              onRecordTransaction={(symbol) =>
                setAssetDialog({ kind: 'add-transaction', symbol })
              }
            />
          ) : (
            <div
              className={cn(
                'min-w-0 space-y-6',
                guideStage === 'revealed' &&
                  'animate-in fade-in-0 slide-in-from-bottom-2 duration-500 ease-out'
              )}
            >
              <PortfolioValueCard portfolio={portfolio} />

              <PerformanceChart portfolio={portfolio} />

              <div className="grid min-w-0 gap-6 xl:grid-cols-12">
                <AllocationChart
                  portfolio={portfolio}
                  className="xl:col-span-5"
                />

                <PositionsSummary
                  portfolio={portfolio}
                  onAddAsset={openAddAssetDialog}
                  className="xl:col-span-7"
                />
              </div>

              <IncomeSummary portfolio={portfolio} />

              <PortfolioGoalsCard portfolio={portfolio} />

              <RecentTransactions portfolio={portfolio} />
            </div>
          )}

          <AssetDialogs
            portfolio={portfolio}
            dialog={assetDialog}
            onDialogChange={setAssetDialog}
            offersTransaction={isGuideDismissed || guideStage !== 'open'}
          />
        </>
      )}
    </div>
  );
}
