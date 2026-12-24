'use client';

import { useEffect, useId, useRef, useState } from 'react';

import Link from 'next/link';

import { ArrowUpDown, Layers, Plus, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { APP_ROUTES, PORTFOLIO_COLORS } from '@/common/constants';
import { ConfirmDeletionDialog } from '@/components/confirm-deletion-dialog';
import { EmptyState, LoadingState } from '@/components/data-state';
import { InfoNote } from '@/components/info-note';
import { PageHeader } from '@/components/page-header';
import { PageNavigation } from '@/components/page-navigation';
import {
  PortfolioFormDialog,
  portfolioUpdateOf
} from '@/components/portfolio-form-dialog';
import { QuerySection } from '@/components/query-section';
import { Button, DialogPresence } from '@/components/ui';
import { usePageParam } from '@/hooks/use-page-param';
import {
  selectActivePortfolio,
  useActivePortfolio,
  useCreatePortfolio,
  useDeletePortfolio,
  useMakeMainPortfolio,
  usePortfolios,
  useUpdatePortfolio
} from '@/hooks/use-portfolio';
import { FIRST_PAGE } from '@/lib/pagination';
import type { Maybe } from '@/types';

import { PortfolioCard } from './_components/portfolio-card';
import { deletionConsequenceOf } from './_components/portfolio-deletion';
import { PortfolioOrderDialog } from './_components/portfolio-order-dialog';

type PortfolioDialog =
  | { kind: 'create' }
  | { kind: 'order' }
  | { kind: 'edit'; portfolio: Portfolio }
  | { kind: 'delete'; portfolio: Portfolio };

const PORTFOLIOS_PAGE_SIZE = 12;
const FEWEST_PORTFOLIOS_TO_ARRANGE = 3;
const PORTFOLIOS_PAGE_PARAM = 'page';

export default function Portfolios() {
  const [requestedPage, goToPage] = usePageParam(PORTFOLIOS_PAGE_PARAM);
  const [dialog, setDialog] = useState<Maybe<PortfolioDialog>>(null);
  const t = useTranslations('portfolios');
  const tNavigation = useTranslations('navigation.pages');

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
  const { mutate: makeMainPortfolio } = useMakeMainPortfolio();

  const listedPortfolios = portfoliosQuery.data?.portfolios;
  const totalPortfolios = portfoliosQuery.data?.pagination.total ?? 0;
  const hasMultiplePortfolios = totalPortfolios > 1;
  const canArrange = totalPortfolios >= FEWEST_PORTFOLIOS_TO_ARRANGE;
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

  const listedColors = new Set(
    (listedPortfolios ?? []).map(({ color }) => color)
  );
  const suggestedColor =
    PORTFOLIO_COLORS.find((color) => !listedColors.has(color)) ?? null;

  const deletionSentenceOf = (portfolio: Portfolio) => {
    const consequence = deletionConsequenceOf(
      portfolio,
      listedPortfolios ?? [],
      activePortfolio?.id
    );

    if (consequence === null) return null;
    if (consequence.kind === 'mainSuccessor')
      return t(
        consequence.isShownNext
          ? 'deletion.mainSuccessorShown'
          : 'deletion.mainSuccessor',
        { name: consequence.name }
      );

    return consequence.name === null
      ? t('deletion.activeFallbackUnlisted')
      : t('deletion.activeFallback', { name: consequence.name });
  };

  const deletionSentence =
    dialog?.kind === 'delete' ? deletionSentenceOf(dialog.portfolio) : null;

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

              {canArrange && (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 max-sm:flex-1"
                  onClick={() => setDialog({ kind: 'order' })}
                >
                  <ArrowUpDown size={16} aria-hidden="true" />

                  {t('arrange')}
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
        surface="open"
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
              <ul
                aria-busy={portfoliosQuery.isPlaceholderData}
                className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
              >
                {portfolios.map((portfolio) => (
                  <PortfolioCard
                    key={portfolio.id}
                    portfolio={portfolio}
                    isActive={portfolio.id === activePortfolio?.id}
                    isSole={total === 1}
                    soleNoteId={solePortfolioNoteId}
                    onActivate={() => activatePortfolio(portfolio)}
                    onConfigure={() => setDialog({ kind: 'edit', portfolio })}
                    onMakeMain={() => makeMainPortfolio(portfolio)}
                    onDelete={() => setDialog({ kind: 'delete', portfolio })}
                  />
                ))}
              </ul>

              {total === 1 && (
                <InfoNote id={solePortfolioNoteId}>{t('soleNote')}</InfoNote>
              )}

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
            suggestedColor={suggestedColor}
            onCancel={closeDialog}
            onSubmit={async (draft) => {
              await createPortfolio(draft);
              closeDialog();
            }}
          />
        )}

        {dialog?.kind === 'order' && (
          <PortfolioOrderDialog key="order" onClose={closeDialog} />
        )}

        {dialog?.kind === 'edit' && (
          <PortfolioFormDialog
            key={`edit-${dialog.portfolio.id}`}
            target={dialog}
            takenNames={namesOtherThan(dialog.portfolio.id)}
            onCancel={closeDialog}
            onSubmit={async (draft) => {
              await updatePortfolio(portfolioUpdateOf(draft, dialog.portfolio));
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

                {deletionSentence !== null && ` ${deletionSentence}`}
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
