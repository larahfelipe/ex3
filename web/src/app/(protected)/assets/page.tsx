'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import { Plus, Upload, Wallet } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { APP_ROUTES } from '@/common/constants';
import { AssetDialogs, type AssetDialog } from '@/components/asset-dialogs';
import { EmptyState, ErrorState, LoadingState } from '@/components/data-state';
import { PageHeader } from '@/components/page-header';
import { PortfolioSettingsButton } from '@/components/portfolio-settings-button';
import { PortfolioSwitcher } from '@/components/portfolio-switcher';
import { Button } from '@/components/ui';
import { usePageParam } from '@/hooks/use-page-param';
import { useActivePortfolio } from '@/hooks/use-portfolio';
import { FIRST_PAGE } from '@/lib/pagination';
import type { Maybe } from '@/types';

import {
  POSITION_LISTING_PARAMS,
  PositionsTable
} from './_components/positions-table';

export default function Assets() {
  const [assetDialog, setAssetDialog] = useState<Maybe<AssetDialog>>(null);
  const hasDeletedAssetRef = useRef(false);
  const addAssetButtonRef = useRef<HTMLButtonElement>(null);
  const t = useTranslations('investments.overview');
  const tImports = useTranslations('imports');
  const tNavigation = useTranslations('navigation.pages');
  const [positionsPage, goToPositionsPage] = usePageParam(
    POSITION_LISTING_PARAMS.Page
  );

  const {
    data: portfolio,
    isPending,
    isError,
    isSuccess,
    refetch
  } = useActivePortfolio();

  const openDialogFor =
    (kind: 'add-transaction' | 'delete-asset') => (symbol: string) =>
      setAssetDialog({ kind, symbol });

  useEffect(() => {
    if (!hasDeletedAssetRef.current || assetDialog !== null) return;

    hasDeletedAssetRef.current = false;
    addAssetButtonRef.current?.focus();
  }, [assetDialog]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={tNavigation('assets')}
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
                  onSwitch={() => {
                    if (positionsPage !== FIRST_PAGE)
                      goToPositionsPage(FIRST_PAGE);
                  }}
                  className="min-w-0 max-sm:w-auto max-sm:flex-1"
                />

                <PortfolioSettingsButton portfolio={portfolio} />
              </div>

              <div className="flex flex-wrap items-center gap-2 max-sm:contents">
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="gap-1.5 max-sm:flex-1"
                >
                  <Link href={APP_ROUTES.Protected.AssetImport}>
                    <Upload size={16} aria-hidden="true" />

                    {tImports('open')}
                  </Link>
                </Button>

                <Button
                  ref={addAssetButtonRef}
                  size="sm"
                  className="gap-1.5 max-sm:flex-1"
                  onClick={() => setAssetDialog({ kind: 'add-asset' })}
                >
                  <Plus size={16} aria-hidden="true" />

                  {t('addAsset')}
                </Button>
              </div>
            </div>
          )
        }
      />

      {isPending && <LoadingState label={t('loading')} className="h-96" />}

      {isError && !portfolio && (
        <ErrorState message={t('loadFailed')} onRetry={refetch} />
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
          <PositionsTable
            portfolio={portfolio}
            onAddAsset={() => setAssetDialog({ kind: 'add-asset' })}
            onAddTransaction={openDialogFor('add-transaction')}
            onDeleteAsset={openDialogFor('delete-asset')}
          />

          <AssetDialogs
            portfolio={portfolio}
            dialog={assetDialog}
            onDialogChange={setAssetDialog}
            onAssetDeleted={() => {
              hasDeletedAssetRef.current = true;
            }}
          />
        </>
      )}
    </div>
  );
}
