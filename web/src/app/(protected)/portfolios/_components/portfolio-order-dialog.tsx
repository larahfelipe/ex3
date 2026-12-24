'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FC,
  type ReactNode
} from 'react';

import { ArrowDown, ArrowUp } from 'lucide-react';
import { useFormatter, useTranslations } from 'use-intl';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { ErrorState, LoadingState } from '@/components/data-state';
import { InfoNote } from '@/components/info-note';
import { MainPortfolioBadge } from '@/components/main-portfolio-badge';
import { PortfolioColorDot } from '@/components/portfolio-color-dot';
import { SubmitButton } from '@/components/submit-button';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  IconButton,
  TruncatedText
} from '@/components/ui';
import { useEveryPortfolio, useReorderPortfolios } from '@/hooks/use-portfolio';
import { apiErrorMessageOf } from '@/lib/api-error-message';
import { ApiProxyError, isConflictError } from '@/lib/axios';
import { cn } from '@/lib/utils';
import type { Maybe } from '@/types';

import {
  arrangedPortfolios,
  isSameOrder,
  movedOrder,
  type MoveDirection
} from './portfolio-order';

type SaveError = Record<'message', string> & Record<'isConflict', boolean>;

type OrderRowProps = Record<'portfolio', Portfolio> &
  Record<'position', number> &
  Record<'children', ReactNode> &
  Partial<Record<'isHighlighted', boolean>>;

const OPPOSITE_DIRECTION: Readonly<Record<MoveDirection, MoveDirection>> = {
  up: 'down',
  down: 'up'
};

const OrderRow: FC<OrderRowProps> = ({
  portfolio,
  position,
  isHighlighted = false,
  children
}) => {
  const format = useFormatter();

  return (
    <li
      data-portfolio-id={portfolio.id}
      className={cn(
        'flex min-h-14 items-center gap-3 px-3 py-1.5 motion-safe:transition-colors motion-safe:duration-300',
        isHighlighted && 'bg-accent'
      )}
    >
      <span
        aria-hidden="true"
        className="w-5 shrink-0 text-right text-sm text-muted-foreground tabular-nums"
      >
        {format.number(position)}
      </span>

      <PortfolioColorDot color={portfolio.color} />

      <span className="grid min-w-0 flex-1">
        <TruncatedText className="truncate text-sm font-medium">
          {portfolio.name}
        </TruncatedText>

        <span className="text-xs text-muted-foreground">
          {portfolio.baseCurrency}
        </span>
      </span>

      {children}
    </li>
  );
};

export const PortfolioOrderDialog: FC<Record<'onClose', VoidFunction>> = ({
  onClose
}) => {
  const formId = useId();
  const t = useTranslations('portfolios');
  const tActions = useTranslations('common.actions');
  const tErrors = useTranslations('errors');
  const portfoliosQuery = useEveryPortfolio();
  const { mutateAsync: reorderPortfolios, isPending } = useReorderPortfolios();
  const [draft, setDraft] = useState<Maybe<ReadonlyArray<string>>>(null);
  const [lastMovedId, setLastMovedId] = useState<Maybe<string>>(null);
  const [announcement, setAnnouncement] = useState('');
  const [saveError, setSaveError] = useState<Maybe<SaveError>>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const saveErrorRef = useRef<HTMLParagraphElement>(null);
  const pendingFocusRef =
    useRef<Maybe<{ id: string; direction: MoveDirection }>>(null);

  const portfolios = portfoliosQuery.data ?? [];
  const main = portfolios.find(({ isMain }) => isMain);
  const others = portfolios.filter(({ isMain }) => !isMain);
  const arranged = arrangedPortfolios(others, draft);
  const arrangedIds = arranged.map(({ id }) => id);
  const hasChanges = !isSameOrder(
    arrangedIds,
    others.map(({ id }) => id)
  );
  const firstMovablePosition = main === undefined ? 1 : 2;

  useEffect(() => {
    const pending = pendingFocusRef.current;

    if (!pending) return;

    pendingFocusRef.current = null;

    const row = listRef.current?.querySelector(
      `[data-portfolio-id="${pending.id}"]`
    );
    const buttonFor = (direction: MoveDirection) =>
      row?.querySelector<HTMLButtonElement>(`[data-direction="${direction}"]`);
    const preferred = buttonFor(pending.direction);

    (preferred && !preferred.disabled
      ? preferred
      : buttonFor(OPPOSITE_DIRECTION[pending.direction])
    )?.focus();
  }, [draft]);

  useEffect(() => {
    if (saveError?.isConflict) saveErrorRef.current?.focus();
  }, [saveError]);

  const move = (portfolio: Portfolio, direction: MoveDirection) => {
    const nextOrder = movedOrder(arrangedIds, portfolio.id, direction);

    pendingFocusRef.current = { id: portfolio.id, direction };
    setDraft(nextOrder);
    setLastMovedId(portfolio.id);
    setSaveError(null);
    setAnnouncement(
      t('order.moved', {
        name: portfolio.name,
        position: firstMovablePosition + nextOrder.indexOf(portfolio.id),
        total: portfolios.length
      })
    );
  };

  const save = async () => {
    setSaveError(null);

    try {
      await reorderPortfolios({
        portfolioIds: [...(main ? [main.id] : []), ...arrangedIds]
      });
      onClose();
    } catch (error) {
      if (error instanceof ApiProxyError && isConflictError(error)) {
        setDraft(null);
        setLastMovedId(null);
        setSaveError({ message: t('order.changed'), isConflict: true });
        void portfoliosQuery.refetch();

        return;
      }

      setSaveError({
        message: apiErrorMessageOf(error, tErrors, t('order.saveFailed')),
        isConflict: false
      });
    }
  };

  return (
    <Dialog
      open
      onOpenChange={() => {
        if (!isPending) onClose();
      }}
    >
      <DialogContent hasUnsavedChanges={hasChanges}>
        <DialogHeader>
          <DialogTitle>{t('order.title')}</DialogTitle>

          <DialogDescription>{t('order.description')}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          {portfoliosQuery.isPending ? (
            <LoadingState label={t('loading')} />
          ) : portfoliosQuery.isError ? (
            <ErrorState
              message={t('loadFailed')}
              onRetry={() => void portfoliosQuery.refetch()}
            />
          ) : (
            <form
              id={formId}
              noValidate
              className="grid gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
              <ol
                ref={listRef}
                aria-label={t('order.listLabel')}
                className="divide-y overflow-hidden rounded-lg border"
              >
                {main && (
                  <OrderRow portfolio={main} position={1}>
                    <MainPortfolioBadge />
                  </OrderRow>
                )}

                {arranged.map((portfolio, index) => (
                  <OrderRow
                    key={portfolio.id}
                    portfolio={portfolio}
                    position={firstMovablePosition + index}
                    isHighlighted={portfolio.id === lastMovedId}
                  >
                    <span className="flex shrink-0 gap-1">
                      <IconButton
                        data-direction="up"
                        icon={ArrowUp}
                        label={t('order.up')}
                        aria-label={t('order.moveUp', {
                          name: portfolio.name
                        })}
                        disabled={isPending || index === 0}
                        onClick={() => move(portfolio, 'up')}
                      />

                      <IconButton
                        data-direction="down"
                        icon={ArrowDown}
                        label={t('order.down')}
                        aria-label={t('order.moveDown', {
                          name: portfolio.name
                        })}
                        disabled={isPending || index === arranged.length - 1}
                        onClick={() => move(portfolio, 'down')}
                      />
                    </span>
                  </OrderRow>
                ))}
              </ol>

              {main && <InfoNote>{t('order.mainPinned')}</InfoNote>}

              {saveError && (
                <p
                  ref={saveErrorRef}
                  role="alert"
                  tabIndex={-1}
                  className="text-sm text-negative outline-none"
                >
                  {saveError.message}
                </p>
              )}

              <p role="status" className="sr-only">
                {announcement}
              </p>
            </form>
          )}
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" disabled={isPending} onClick={onClose}>
            {tActions('cancel')}
          </Button>

          <SubmitButton
            form={formId}
            isPending={isPending}
            disabled={!hasChanges}
          >
            {t('order.save')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
