'use client';

import { useMemo, useState, type FC } from 'react';

import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';

import {
  CreditCard as CreditCardIcon,
  Pencil,
  Plus,
  Trash2
} from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { CreditCard, StatementSummary } from '@/app/api/v1/finances';
import { DEFAULT_CURRENCY } from '@/common/constants';
import { updateUrlQuery } from '@/common/utils';
import { ConfirmDeletionDialog } from '@/components/confirm-deletion-dialog';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StaleState
} from '@/components/data-state';
import { Money, Percentage } from '@/components/financial';
import { PageHeader } from '@/components/page-header';
import {
  Button,
  Card,
  CardContent,
  DialogPresence,
  IconButton,
  Skeleton
} from '@/components/ui';
import {
  useCreditCards,
  useCreditCardStatements,
  useDeleteCreditCard,
  usePayCreditCardStatement,
  useReferenceDay,
  useUpdateCreditCard
} from '@/hooks/use-finances';
import { calendarMonthOfDay } from '@/lib/dates';
import { cn } from '@/lib/utils';
import type { DecimalString, Maybe } from '@/types';

import {
  CardStatementsPanel,
  sortStatementsForDisplay
} from './card-statements-panel';
import {
  AddCreditCardDialog,
  CreditCardFormDialog
} from './credit-card-dialogs';
import { CardLabel } from './credit-card-display';
const PayStatementDialog = dynamic(() =>
  import('./pay-statement-dialog').then((module) => module.PayStatementDialog)
);

type CardDialog =
  | { kind: 'add' }
  | { kind: 'edit'; card: CreditCard }
  | { kind: 'delete'; card: CreditCard }
  | { kind: 'pay'; card: CreditCard; statement: StatementSummary };

const barPercentOfRatio = (ratio: DecimalString | null | undefined) =>
  ratio ? Math.max(0, Math.min(100, Number(ratio) * 100)) : null;

const CardTile: FC<{
  card: CreditCard;
  isSelected: boolean;
  onSelect: VoidFunction;
  onEdit: VoidFunction;
  onDelete: VoidFunction;
}> = ({ card, isSelected, onSelect, onEdit, onDelete }) => {
  const t = useTranslations('finances.statements');
  const tCards = useTranslations('finances.cards');
  const tActions = useTranslations('common.actions');
  const usagePercent = barPercentOfRatio(card.limitUsageRatio);
  const cardCurrency = card.currency ?? DEFAULT_CURRENCY;

  return (
    <Card
      className={cn(
        'relative h-full min-w-0 overflow-hidden transition-shadow',
        isSelected
          ? 'ring-2 ring-primary'
          : 'hover:ring-1 hover:ring-primary/50'
      )}
    >
      <CardContent className="flex h-full min-w-0 flex-col justify-between gap-4 pt-4 sm:pt-5">
        <div className="flex min-w-0 items-start justify-between gap-2">
          <button
            type="button"
            aria-pressed={isSelected}
            onClick={onSelect}
            className="min-w-0 flex-1 cursor-pointer overflow-hidden text-left after:absolute after:inset-0 after:rounded-2xl focus-visible:rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus"
          >
            <CardLabel card={card} className="font-semibold" />

            <p className="mt-1 text-xs text-muted-foreground">
              {tCards('cycle', {
                closingDay: card.closingDay,
                dueDay: card.dueDay
              })}
            </p>
          </button>

          <div className="relative z-10 -mt-1 -mr-2 flex shrink-0 items-center gap-0.5">
            <IconButton
              icon={Pencil}
              label={tActions('edit')}
              aria-label={tCards('manage.editNamed', { name: card.name })}
              onClick={onEdit}
            />

            <IconButton
              icon={Trash2}
              variant="ghost-destructive"
              label={tActions('delete')}
              aria-label={tCards('manage.deleteNamed', { name: card.name })}
              onClick={onDelete}
            />
          </div>
        </div>

        {card.creditLimit ? (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs">
              <span className="text-muted-foreground">
                {t('committedLimit')}
              </span>

              <span className="flex items-baseline gap-1.5 font-medium tabular-nums">
                <Money
                  value={card.committedLimit ?? '0'}
                  currency={cardCurrency}
                />

                {card.limitUsageRatio && (
                  <span className="text-muted-foreground">
                    (<Percentage value={card.limitUsageRatio} />)
                  </span>
                )}
              </span>
            </div>

            <div
              aria-hidden="true"
              className="h-1.5 overflow-hidden rounded-full bg-muted"
            >
              <div
                className={cn(
                  'h-full rounded-full transition-all',
                  (usagePercent ?? 0) >= 90
                    ? 'bg-negative'
                    : (usagePercent ?? 0) >= 75
                      ? 'bg-warning'
                      : 'bg-linear-to-r from-chart-1 to-ember-tip'
                )}
                style={{ width: `${usagePercent ?? 0}%` }}
              />
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs text-muted-foreground tabular-nums">
              <span>
                {t.rich('availableLimitOf', {
                  amount: () => (
                    <Money
                      value={card.availableLimit ?? '0'}
                      currency={cardCurrency}
                    />
                  )
                })}
              </span>

              <span>
                {t.rich('totalLimitOf', {
                  amount: () => (
                    <Money
                      value={card.creditLimit ?? undefined}
                      currency={cardCurrency}
                    />
                  )
                })}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            {tCards('openBills', { count: card.unpaidBillCount })}
          </p>
        )}
      </CardContent>
    </Card>
  );
};

export const CardsView: FC = () => {
  const searchParams = useSearchParams();
  const t = useTranslations('finances.statements');
  const tCards = useTranslations('finances.cards');
  const tActions = useTranslations('common.actions');
  const today = useReferenceDay();
  const currentMonth = calendarMonthOfDay(today) ?? today.slice(0, 7);

  const selectedCardId = searchParams?.get('card') ?? null;
  const selectedMonth = searchParams?.get('month') ?? undefined;
  const [dialog, setDialog] = useState<Maybe<CardDialog>>(null);

  const cardsQuery = useCreditCards();
  const cards = useMemo(() => cardsQuery.data ?? [], [cardsQuery.data]);
  const activeCard =
    cards.find((card) => card.id === selectedCardId) ?? cards[0] ?? null;

  const selectCard = (cardId: string, month?: string) => {
    const params = new URLSearchParams(searchParams ?? undefined);

    params.set('card', cardId);

    if (month === undefined) params.delete('month');
    else params.set('month', month);

    updateUrlQuery(params);
  };

  const selectMonth = (month: string) => {
    const params = new URLSearchParams(searchParams ?? undefined);

    if (activeCard) params.set('card', activeCard.id);

    params.set('month', month);
    updateUrlQuery(params);
  };

  const statementsQuery = useCreditCardStatements(
    activeCard?.id ?? selectedCardId ?? null,
    selectedMonth
  );
  const { mutateAsync: updateCard } = useUpdateCreditCard();
  const { mutateAsync: deleteCard } = useDeleteCreditCard();
  const { mutateAsync: payStatement } = usePayCreditCardStatement();

  const overview = statementsQuery.data;
  const orderedStatements = useMemo(
    () =>
      overview
        ? sortStatementsForDisplay(overview.statements, currentMonth)
        : [],
    [overview, currentMonth]
  );
  const activeStatement = useMemo(
    () =>
      orderedStatements.find(
        (statement) => statement.month === overview?.selectedMonth
      ) ?? orderedStatements[0],
    [orderedStatements, overview?.selectedMonth]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t('description')}
        action={
          <Button
            size="sm"
            className="gap-1.5 max-sm:w-full"
            onClick={() => setDialog({ kind: 'add' })}
          >
            <Plus size={16} aria-hidden="true" />

            {tCards('manage.add')}
          </Button>
        }
      />

      {cardsQuery.isPending && (
        <LoadingState label={tCards('manage.loading')}>
          <Skeleton aria-hidden="true" className="h-44 w-full" />
        </LoadingState>
      )}

      {cardsQuery.isError && cards.length === 0 && (
        <ErrorState
          message={tCards('manage.loadFailed')}
          onRetry={() => void cardsQuery.refetch()}
        />
      )}

      {cardsQuery.isRefetchError && (
        <StaleState
          isRetrying={cardsQuery.isFetching}
          onRetry={() => void cardsQuery.refetch()}
        />
      )}

      {!cardsQuery.isPending && !cardsQuery.isError && cards.length === 0 && (
        <EmptyState
          icon={CreditCardIcon}
          message={tCards('manage.empty')}
          action={{
            label: tCards('manage.add'),
            onSelect: () => setDialog({ kind: 'add' })
          }}
        />
      )}

      {cards.length > 0 && (
        <>
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => (
              <li key={card.id} className="min-w-0">
                <CardTile
                  card={card}
                  isSelected={activeCard?.id === card.id}
                  onSelect={() => selectCard(card.id)}
                  onEdit={() => setDialog({ kind: 'edit', card })}
                  onDelete={() => setDialog({ kind: 'delete', card })}
                />
              </li>
            ))}
          </ul>

          {activeCard && (
            <CardStatementsPanel
              card={activeCard}
              overview={overview}
              orderedStatements={orderedStatements}
              activeStatement={activeStatement}
              isPending={statementsQuery.isPending}
              isError={statementsQuery.isError}
              isRefetchError={statementsQuery.isRefetchError}
              isFetching={statementsQuery.isFetching}
              isPlaceholderData={statementsQuery.isPlaceholderData}
              onRetry={() => void statementsQuery.refetch()}
              onSelectMonth={selectMonth}
              onPayStatement={(statement) =>
                setDialog({ kind: 'pay', card: activeCard, statement })
              }
            />
          )}
        </>
      )}

      <DialogPresence>
        {dialog?.kind === 'add' && (
          <AddCreditCardDialog
            key="add-card"
            onClose={() => setDialog(null)}
            onAdded={(id) => selectCard(id)}
          />
        )}

        {dialog?.kind === 'edit' && (
          <CreditCardFormDialog
            key={`edit-card-${dialog.card.id}`}
            target={{ kind: 'edit', card: dialog.card }}
            onCancel={() => setDialog(null)}
            onSubmit={async (fields) => {
              await updateCard({ id: dialog.card.id, ...fields });
              setDialog(null);
            }}
          />
        )}

        {dialog?.kind === 'delete' && (
          <ConfirmDeletionDialog
            key={`delete-card-${dialog.card.id}`}
            title={tCards('delete.title', { name: dialog.card.name })}
            description={tCards('delete.description')}
            confirmLabel={tCards('delete.confirm')}
            cancelLabel={tActions('cancel')}
            failureMessage={tCards('delete.failed')}
            onCancel={() => setDialog(null)}
            onConfirm={async () => {
              await deleteCard({ id: dialog.card.id });
              setDialog(null);
            }}
          />
        )}

        {dialog?.kind === 'pay' && (
          <PayStatementDialog
            key={`pay-statement-${dialog.card.id}-${dialog.statement.month}`}
            card={dialog.card}
            statement={dialog.statement}
            onCancel={() => setDialog(null)}
            onConfirm={async (payload) => {
              await payStatement({
                cardId: dialog.card.id,
                month: dialog.statement.month,
                ...payload
              });
              setDialog(null);
            }}
          />
        )}
      </DialogPresence>
    </div>
  );
};
