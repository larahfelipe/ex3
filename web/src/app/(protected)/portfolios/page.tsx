'use client';

import { useEffect, useId, useRef, useState } from 'react';

import Link from 'next/link';

import { Layers, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { APP_ROUTES, STATUS_TONES } from '@/common/constants';
import { ConfirmDeletionDialog } from '@/components/confirm-deletion-dialog';
import { EmptyState, LoadingState } from '@/components/data-state';
import { InfoNote } from '@/components/info-note';
import { PageHeader } from '@/components/page-header';
import { PageNavigation } from '@/components/page-navigation';
import { QuerySection } from '@/components/query-section';
import { Button, DialogPresence, IconButton } from '@/components/ui';
import { usePageParam } from '@/hooks/use-page-param';
import {
  selectActivePortfolio,
  useActivePortfolio,
  useCreatePortfolio,
  useDeletePortfolio,
  usePortfolios,
  useUpdatePortfolio
} from '@/hooks/use-portfolio';
import { FIRST_PAGE } from '@/lib/pagination';
import { cn } from '@/lib/utils';
import { OptimisticLink } from '@/providers/navigation-provider';
import type { Maybe } from '@/types';

import { PortfolioFormDialog } from './_components/portfolio-form-dialog';
import { PortfolioTotalValue } from './_components/portfolio-total-value';

type PortfolioDialog =
  | { kind: 'create' }
  | { kind: 'edit'; portfolio: Portfolio }
  | { kind: 'delete'; portfolio: Portfolio };

const PORTFOLIOS_PAGE_SIZE = 10;
const PORTFOLIOS_PAGE_PARAM = 'page';

export default function Portfolios() {
  const [requestedPage, goToPage] = usePageParam(PORTFOLIOS_PAGE_PARAM);
  const [dialog, setDialog] = useState<Maybe<PortfolioDialog>>(null);
  const t = useTranslations('portfolios');
  const tNavigation = useTranslations('navigation.pages');
  const tActions = useTranslations('common.actions');

  const newPortfolioButtonRef = useRef<HTMLButtonElement>(null);
  const deletedIdRef = useRef<Maybe<string>>(null);
  const solePortfolioNoteId = useId();

  const portfoliosQuery = usePortfolios({
    page: requestedPage,
    limit: PORTFOLIOS_PAGE_SIZE
  });
  const { data: activePortfolio } = useActivePortfolio();

  const { mutateAsync: createPortfolio } = useCreatePortfolio();
  const { mutateAsync: updatePortfolio } = useUpdatePortfolio();
  const { mutateAsync: deletePortfolio } = useDeletePortfolio();

  const listedPortfolios = portfoliosQuery.data?.portfolios;
  const totalPortfolios = portfoliosQuery.data?.pagination.total ?? 0;
  const hasMultiplePortfolios = totalPortfolios > 1;
  const isEmptyList =
    portfoliosQuery.data !== undefined && totalPortfolios === 0;

  useEffect(() => {
    const deletedId = deletedIdRef.current;

    if (!deletedId || dialog !== null || !listedPortfolios) return;
    if (listedPortfolios.some(({ id }) => id === deletedId)) return;

    deletedIdRef.current = null;
    newPortfolioButtonRef.current?.focus();
  }, [dialog, listedPortfolios]);

  const namesOtherThan = (portfolioId: Maybe<Portfolio['id']>) =>
    (listedPortfolios ?? [])
      .filter(({ id }) => id !== portfolioId)
      .map(({ name }) => name);

  const closeDialog = () => setDialog(null);

  const openCreateDialog = () => setDialog({ kind: 'create' });

  const activatePortfolio = ({ id, name }: Portfolio) => {
    if (selectActivePortfolio(id)) toast.success(t('activated', { name }));
    else toast.error(t('storageBlocked'));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={tNavigation('portfolios')}
        description={t('description')}
        action={
          !isEmptyList ? (
            <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
              {hasMultiplePortfolios && (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="gap-1.5 max-sm:flex-1"
                >
                  <Link href={APP_ROUTES.Protected.Consolidated}>
                    <Layers size={16} aria-hidden="true" />

                    {t('consolidatedView')}
                  </Link>
                </Button>
              )}

              <Button
                ref={newPortfolioButtonRef}
                size="sm"
                className="gap-1.5 max-sm:flex-1"
                onClick={openCreateDialog}
              >
                <Plus size={16} aria-hidden="true" />

                {t('newPortfolio')}
              </Button>
            </div>
          ) : undefined
        }
      />

      <QuerySection
        title={t('listTitle')}
        query={portfoliosQuery}
        errorMessage={t('loadFailed')}
        loading={<LoadingState label={t('loading')} />}
        isEmpty={({ pagination }) => pagination.total === 0}
        empty={
          <EmptyState
            icon={Wallet}
            title={t('emptyTitle')}
            message={t('empty')}
            action={{ label: t('createFirst'), onSelect: openCreateDialog }}
          />
        }
      >
        {({ portfolios, pagination: { page, total, totalPages } }) =>
          portfolios.length === 0 ? (
            <EmptyState
              message={t('emptyPage', { page })}
              action={{
                label: t('goToPage', { page: totalPages }),
                onSelect: () => goToPage(totalPages)
              }}
            />
          ) : (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-xl border">
                <ul
                  aria-busy={portfoliosQuery.isPlaceholderData}
                  className="divide-y sm:grid sm:grid-cols-[minmax(0,1fr)_auto_auto]"
                >
                  {portfolios.map((portfolio) => {
                    const isActive = portfolio.id === activePortfolio?.id;

                    return (
                      <li
                        key={portfolio.id}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-3 px-3 py-3 sm:col-span-3 sm:grid-cols-subgrid sm:items-center sm:gap-3"
                      >
                        <div className="min-w-0 space-y-0.5 sm:col-start-1">
                          <p className="flex flex-wrap items-center gap-2 font-medium wrap-anywhere">
                            <OptimisticLink
                              href={APP_ROUTES.Protected.Overview}
                              onClick={() => {
                                if (
                                  !isActive &&
                                  !selectActivePortfolio(portfolio.id)
                                )
                                  toast.error(t('storageBlocked'));
                              }}
                              className="rounded-sm underline-offset-4 ring-offset-background hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
                            >
                              {portfolio.name}
                            </OptimisticLink>

                            {isActive && (
                              <span
                                className={cn(
                                  'rounded-full border px-2 py-0.5 text-xs font-medium',
                                  STATUS_TONES.success
                                )}
                              >
                                {t('active')}
                              </span>
                            )}
                          </p>

                          <p className="text-sm text-muted-foreground">
                            {t('baseCurrency', {
                              currency: portfolio.baseCurrency
                            })}
                          </p>
                        </div>

                        <PortfolioTotalValue
                          portfolio={portfolio}
                          className="col-span-2 sm:col-span-1 sm:col-start-2 sm:row-start-1"
                        />

                        <div className="contents sm:col-start-3 sm:row-start-1 sm:flex sm:items-center sm:justify-end sm:gap-1">
                          {!isActive && (
                            <Button
                              variant="secondary"
                              size="sm"
                              className="col-span-2 w-full sm:mr-1 sm:w-auto"
                              aria-label={t('useNamed', {
                                name: portfolio.name
                              })}
                              onClick={() => activatePortfolio(portfolio)}
                            >
                              {t('use')}
                            </Button>
                          )}

                          <div className="col-start-2 row-start-1 flex shrink-0 items-center justify-end gap-1 sm:contents">
                            <IconButton
                              icon={Pencil}
                              label={tActions('edit')}
                              aria-label={t('editNamed', {
                                name: portfolio.name
                              })}
                              onClick={() =>
                                setDialog({ kind: 'edit', portfolio })
                              }
                            />

                            <IconButton
                              icon={Trash2}
                              variant="ghost-destructive"
                              label={tActions('delete')}
                              aria-disabled={total === 1}
                              aria-describedby={
                                total === 1 ? solePortfolioNoteId : undefined
                              }
                              aria-label={t('deleteNamed', {
                                name: portfolio.name
                              })}
                              onClick={() => {
                                if (total > 1)
                                  setDialog({ kind: 'delete', portfolio });
                              }}
                            />
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {total === 1 && (
                  <InfoNote
                    id={solePortfolioNoteId}
                    className="border-t bg-muted/50 px-3 py-2.5"
                  >
                    {t('soleNote')}
                  </InfoNote>
                )}
              </div>

              {totalPages > FIRST_PAGE && (
                <PageNavigation
                  label={t('pages')}
                  page={page}
                  totalPages={totalPages}
                  onPageChange={goToPage}
                />
              )}
            </div>
          )
        }
      </QuerySection>

      <DialogPresence>
        {dialog?.kind === 'create' && (
          <PortfolioFormDialog
            key="create"
            target={dialog}
            takenNames={namesOtherThan(null)}
            onCancel={closeDialog}
            onSubmit={async (draft) => {
              await createPortfolio(draft);
              closeDialog();
            }}
          />
        )}

        {dialog?.kind === 'edit' && (
          <PortfolioFormDialog
            key={`edit-${dialog.portfolio.id}`}
            target={dialog}
            takenNames={namesOtherThan(dialog.portfolio.id)}
            onCancel={closeDialog}
            onSubmit={async (draft) => {
              await updatePortfolio({
                ...draft,
                portfolioId: dialog.portfolio.id
              });
              closeDialog();
            }}
          />
        )}

        {dialog?.kind === 'delete' && (
          <ConfirmDeletionDialog
            key={`delete-${dialog.portfolio.id}`}
            title={t('deletion.title', { name: dialog.portfolio.name })}
            description={
              <>
                {`${t('deletion.description', { name: dialog.portfolio.name })} `}

                <strong className="font-medium text-foreground">
                  {t('deletion.permanent')}
                </strong>

                {dialog.portfolio.id === activePortfolio?.id &&
                  ` ${t('deletion.activeFallback')}`}
              </>
            }
            confirmLabel={t('deletion.confirm')}
            confirmationPhrase={dialog.portfolio.name}
            failureMessage={t('deletion.failed')}
            onCancel={closeDialog}
            onConfirm={async () => {
              await deletePortfolio({ portfolioId: dialog.portfolio.id });
              deletedIdRef.current = dialog.portfolio.id;
              closeDialog();
            }}
          />
        )}
      </DialogPresence>
    </div>
  );
}
