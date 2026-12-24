'use client';

import { useState } from 'react';

import Link from 'next/link';

import { ArrowLeft, Wallet } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { APP_ROUTES } from '@/common/constants';
import { EmptyState, ErrorState, LoadingState } from '@/components/data-state';
import { PageHeader } from '@/components/page-header';
import { PortfolioSwitcher } from '@/components/portfolio-switcher';
import { Button } from '@/components/ui';
import { useActivePortfolio } from '@/hooks/use-portfolio';
import { importPortfolioOf } from '@/lib/transaction-import';

import {
  ImportWorkspace,
  type ImportStage
} from './_components/import-workspace';

export default function AssetImport() {
  const t = useTranslations('imports');
  const tOverview = useTranslations('investments.overview');
  const tNavigation = useTranslations('navigation.pages');

  const {
    data: activePortfolio,
    isPending,
    isError,
    isSuccess,
    refetch
  } = useActivePortfolio();
  const [importStage, setImportStage] = useState<ImportStage>('idle');
  const [pinnedPortfolio, setPinnedPortfolio] = useState<Portfolio | null>(
    null
  );

  const portfolio = importPortfolioOf(pinnedPortfolio, activePortfolio);

  const changeImportStage = (stage: ImportStage) => {
    setImportStage(stage);
    setPinnedPortfolio((pinned) =>
      stage === 'idle' ? null : (pinned ?? portfolio ?? null)
    );
  };

  const leaveImport = () => {
    setImportStage('idle');
    setPinnedPortfolio(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={tNavigation('assetImport')}
        isPending={isPending && !portfolio}
        description={
          portfolio ? t('description', { name: portfolio.name }) : undefined
        }
        action={
          portfolio && (
            <PortfolioSwitcher
              portfolio={portfolio}
              lockedHint={
                importStage === 'in-progress' ? t('switchLocked') : undefined
              }
              onSwitch={leaveImport}
            />
          )
        }
        navigation={
          <Button
            asChild
            variant="link"
            size="sm"
            className="-my-2 h-auto gap-1.5 px-0 py-2 text-muted-foreground sm:my-0 sm:py-0"
          >
            <Link href={APP_ROUTES.Protected.Assets}>
              <ArrowLeft aria-hidden="true" className="size-4" />

              {t('back')}
            </Link>
          </Button>
        }
      />

      {isPending && !portfolio && (
        <LoadingState label={tOverview('loading')} className="h-96" />
      )}

      {isError && !portfolio && (
        <ErrorState message={tOverview('loadFailed')} onRetry={refetch} />
      )}

      {isSuccess && !portfolio && (
        <EmptyState
          icon={Wallet}
          title={tOverview('noPortfolioTitle')}
          message={tOverview('noPortfolio')}
          action={{
            label: tOverview('createPortfolio'),
            href: APP_ROUTES.Protected.Portfolios
          }}
        />
      )}

      {portfolio && (
        <ImportWorkspace
          key={portfolio.id}
          portfolio={portfolio}
          onStageChange={changeImportStage}
        />
      )}
    </div>
  );
}
