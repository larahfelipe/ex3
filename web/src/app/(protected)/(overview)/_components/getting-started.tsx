import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FC,
  type ReactNode,
  type RefObject
} from 'react';

import Link from 'next/link';

import { Check, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import type { GetPortfolioPositionsResponseData } from '@/app/api/v1/portfolio';
import type { Portfolio } from '@/app/api/v1/portfolios';
import { APP_ROUTES, APP_STORAGE_KEYS, STATUS_TONES } from '@/common/constants';
import { ErrorState } from '@/components/data-state';
import { SectionHeader } from '@/components/section-header';
import { Button, Card, CardContent } from '@/components/ui';
import { usePositions } from '@/hooks/use-portfolio';
import { useCurrentUser, useDismissGettingStarted } from '@/hooks/use-user';
import { APPEAR_CLASS } from '@/lib/motion';
import { FIRST_PAGE } from '@/lib/pagination';
import { cn } from '@/lib/utils';
import type { Maybe } from '@/types';

type GettingStartedProps = Record<'portfolio', Portfolio> &
  Partial<Record<'isComplete' | 'isLeaving', boolean>> &
  Record<'onAddAsset' | 'onDismiss', VoidFunction> &
  Record<'onRecordTransaction', (symbol: string) => void>;

type GettingStartedStepsProps = Pick<
  GettingStartedProps,
  'portfolio' | 'onAddAsset' | 'onRecordTransaction'
> &
  Record<'isComplete' | 'isSettled', boolean> &
  Record<'assets', GetPortfolioPositionsResponseData | undefined>;

type StepStatus = 'done' | 'current' | 'upcoming';

type GettingStartedStepProps = Record<'number', number> &
  Record<'title' | 'description', string> &
  Record<'status', StepStatus> &
  Record<'cascade', number> &
  Partial<Record<'isLast', boolean>> &
  Partial<Record<'action', ReactNode>>;

export type GettingStartedStage =
  'hidden' | 'open' | 'complete' | 'leaving' | 'revealed';

type GettingStartedProgress = Record<'portfolioId', Maybe<string>> &
  Record<'stage', GettingStartedStage>;

const FIRST_ASSETS = { page: FIRST_PAGE, pageSize: 1 };

const COMPLETION_HOLD_MS = 1600;

const LEAVE_MS = 200;

const STEP_CASCADE_MS = 150;

const LEAVE_CLASS =
  'animate-out fade-out-0 fill-mode-forwards duration-200 ease-in motion-reduce:animate-none';

const MARKER_CLASSES: Readonly<Record<StepStatus, string>> = {
  done: STATUS_TONES.success,
  current: 'border-primary/50 bg-primary/10 text-primary',
  upcoming: 'text-muted-foreground'
};

const deviceStorage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const readDeviceDismissal = () =>
  (deviceStorage()?.getItem(APP_STORAGE_KEYS.GettingStartedDismissed) ??
    null) !== null;

const forgetDeviceDismissal = () =>
  deviceStorage()?.removeItem(APP_STORAGE_KEYS.GettingStartedDismissed);

const subscribeToDeviceDismissal = (onChange: VoidFunction) => {
  const onStorageChange = ({ key }: StorageEvent) => {
    if (key === null || key === APP_STORAGE_KEYS.GettingStartedDismissed)
      onChange();
  };

  window.addEventListener('storage', onStorageChange);

  return () => window.removeEventListener('storage', onStorageChange);
};

export const useGettingStartedDismissal = () => {
  const t = useTranslations('investments.overview.gettingStarted');
  const { data: user, isPending } = useCurrentUser();
  const { mutate: saveDismissal } = useDismissGettingStarted();
  const [isDismissedNow, setIsDismissedNow] = useState(false);
  const hasCarriedOverRef = useRef(false);
  const hasDeviceDismissal = useSyncExternalStore(
    subscribeToDeviceDismissal,
    readDeviceDismissal,
    () => false
  );

  useEffect(() => {
    if (!hasDeviceDismissal || !user || hasCarriedOverRef.current) return;

    hasCarriedOverRef.current = true;

    if (user.gettingStartedDismissed) forgetDeviceDismissal();
    else saveDismissal(undefined, { onSuccess: forgetDeviceDismissal });
  }, [hasDeviceDismissal, user, saveDismissal]);

  const dismiss = () => {
    setIsDismissedNow(true);
    saveDismissal(undefined, {
      onError: () => {
        setIsDismissedNow(false);
        toast.error(t('dismissFailed'));
      }
    });
  };

  return {
    isDismissed:
      isDismissedNow ||
      hasDeviceDismissal ||
      user?.gettingStartedDismissed === true,
    isPending,
    dismiss
  };
};

export const nextGettingStartedStage = (
  stage: GettingStartedStage,
  transactionCount: Maybe<number>
): GettingStartedStage => {
  if (typeof transactionCount !== 'number') return stage;

  if (transactionCount === 0) return 'open';

  return stage === 'open' ? 'complete' : stage;
};

export const useGettingStartedStage = (
  portfolioId: Maybe<string>,
  transactionCount: Maybe<number>,
  focusFallback: RefObject<HTMLElement | null>
) => {
  const [progress, setProgress] = useState<GettingStartedProgress>(() => ({
    portfolioId,
    stage: nextGettingStartedStage('hidden', transactionCount)
  }));
  const stage = nextGettingStartedStage(
    progress.portfolioId === portfolioId ? progress.stage : 'hidden',
    transactionCount
  );

  if (progress.portfolioId !== portfolioId || progress.stage !== stage)
    setProgress({ portfolioId, stage });

  useEffect(() => {
    if (stage !== 'complete' && stage !== 'leaving') return;

    const next = stage === 'complete' ? 'leaving' : 'revealed';
    const timeout = setTimeout(
      () =>
        setProgress((current) =>
          current.stage === stage ? { ...current, stage: next } : current
        ),
      stage === 'complete' ? COMPLETION_HOLD_MS : LEAVE_MS
    );

    return () => clearTimeout(timeout);
  }, [stage]);

  useEffect(() => {
    if (
      (stage === 'complete' || stage === 'revealed') &&
      document.activeElement === document.body
    )
      focusFallback.current?.focus();
  }, [stage, focusFallback]);

  return stage;
};

const StepCheck: FC<Record<'isDrawn', boolean>> = ({ isDrawn }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn(
      'col-start-1 row-start-1 size-4 transition-opacity duration-150 motion-safe:delay-(--step-delay)',
      isDrawn ? 'opacity-100' : 'opacity-0'
    )}
  >
    <path
      d="m4.5 12.5 5 5L20 7"
      pathLength={1}
      className={cn(
        '[stroke-dasharray:1] transition-[stroke-dashoffset] duration-300 ease-out motion-safe:delay-[calc(var(--step-delay)+100ms)]',
        isDrawn ? '[stroke-dashoffset:0]' : '[stroke-dashoffset:1]'
      )}
    />
  </svg>
);

const GettingStartedStep: FC<GettingStartedStepProps> = ({
  number,
  title,
  description,
  status,
  cascade,
  isLast = false,
  action
}) => {
  const t = useTranslations('investments.overview.gettingStarted');
  const isDone = status === 'done';

  return (
    <li
      className="relative flex gap-3"
      style={
        { '--step-delay': `${cascade * STEP_CASCADE_MS}ms` } as CSSProperties
      }
    >
      {!isLast && (
        <span
          aria-hidden="true"
          className="absolute top-8 -bottom-4 left-3.5 w-px -translate-x-1/2 overflow-hidden rounded-full bg-border"
        >
          <span
            className={cn(
              'block size-full origin-top bg-positive/50 transition-[scale] duration-300 ease-out motion-safe:delay-[calc(var(--step-delay)+150ms)]',
              isDone ? 'scale-y-100' : 'scale-y-0'
            )}
          />
        </span>
      )}

      <span
        aria-hidden="true"
        className={cn(
          'grid size-7 shrink-0 place-items-center rounded-full border text-sm font-semibold transition-colors duration-300 motion-safe:delay-(--step-delay)',
          MARKER_CLASSES[status]
        )}
      >
        <span
          className={cn(
            'col-start-1 row-start-1 transition-[opacity,scale] duration-200 motion-safe:delay-(--step-delay)',
            isDone ? 'scale-50 opacity-0' : 'scale-100 opacity-100'
          )}
        >
          {number}
        </span>

        <StepCheck isDrawn={isDone} />
      </span>

      <div className="min-w-0 space-y-1.5 pt-0.5">
        <p
          className={cn(
            'font-medium transition-colors duration-300 motion-safe:delay-(--step-delay)',
            isDone && 'text-muted-foreground'
          )}
        >
          {title}

          {isDone && <span className="sr-only"> ({t('done')})</span>}
        </p>

        <p className="text-sm text-muted-foreground">{description}</p>

        {action && <div className={APPEAR_CLASS}>{action}</div>}
      </div>
    </li>
  );
};

const GettingStartedSteps: FC<GettingStartedStepsProps> = ({
  portfolio,
  assets,
  isComplete,
  isSettled,
  onAddAsset,
  onRecordTransaction
}) => {
  const t = useTranslations('investments.overview.gettingStarted');
  const recordButtonRef = useRef<HTMLButtonElement>(null);
  const firstAsset = assets?.items.at(0);
  const hasAsset = firstAsset !== undefined;
  const hadAsset = useRef(hasAsset);
  const doneCount = isComplete ? 3 : hasAsset ? 2 : 0;
  const cascadeStart = isComplete ? 2 : 0;

  useEffect(() => {
    if (
      hasAsset &&
      !hadAsset.current &&
      document.activeElement === document.body
    )
      recordButtonRef.current?.focus();

    hadAsset.current = hasAsset;
  }, [hasAsset]);

  const statusOf = (number: number): StepStatus => {
    if (!isSettled) return 'upcoming';

    if (number <= doneCount) return 'done';

    return number === doneCount + 1 ? 'current' : 'upcoming';
  };

  const stepProps = (number: number) => ({
    number,
    status: statusOf(number),
    cascade: Math.max(0, number - 1 - cascadeStart)
  });

  return (
    <ol aria-busy={!isSettled} className="space-y-5">
      <GettingStartedStep
        {...stepProps(1)}
        title={t('portfolio.title')}
        description={t('portfolio.description', {
          name: portfolio.name,
          currency: portfolio.baseCurrency
        })}
        action={
          isSettled &&
          !hasAsset && (
            <Button asChild variant="link" size="sm" className="px-0">
              <Link href={APP_ROUTES.Protected.Portfolios}>
                {t('portfolio.action')}
              </Link>
            </Button>
          )
        }
      />

      <GettingStartedStep
        {...stepProps(2)}
        title={t('addAsset.title')}
        description={t('addAsset.description')}
        action={
          isSettled &&
          !hasAsset && (
            <Button
              size="sm"
              className="h-auto min-h-(--control-height) max-w-full gap-1.5 py-2 text-left whitespace-normal"
              onClick={onAddAsset}
            >
              <Plus size={16} aria-hidden="true" />

              {t('addAsset.action')}
            </Button>
          )
        }
      />

      <GettingStartedStep
        {...stepProps(3)}
        title={t('recordTransaction.title')}
        description={t('recordTransaction.description')}
        action={
          isComplete ? (
            <p className="flex h-(--control-height) items-center gap-1.5 text-sm font-medium text-positive">
              <Check size={16} aria-hidden="true" />

              {t('recordTransaction.recorded')}
            </p>
          ) : (
            hasAsset && (
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  ref={recordButtonRef}
                  size="sm"
                  className="h-auto min-h-(--control-height) max-w-full py-2 text-left whitespace-normal"
                  onClick={() => onRecordTransaction(firstAsset.symbol)}
                >
                  {t('recordTransaction.action', {
                    symbol: firstAsset.symbol
                  })}
                </Button>

                {assets !== undefined && assets.total > 1 && (
                  <Button asChild variant="link" size="sm" className="px-0">
                    <Link href={APP_ROUTES.Protected.Assets}>
                      {t('recordTransaction.otherAssets')}
                    </Link>
                  </Button>
                )}
              </div>
            )
          )
        }
      />

      <GettingStartedStep
        {...stepProps(4)}
        isLast
        title={t('follow.title')}
        description={t('follow.description')}
      />
    </ol>
  );
};

export const GettingStarted: FC<GettingStartedProps> = ({
  portfolio,
  isComplete = false,
  isLeaving = false,
  onAddAsset,
  onDismiss,
  onRecordTransaction
}) => {
  const headingId = useId();
  const t = useTranslations('investments.overview.gettingStarted');
  const {
    data: assets,
    isPending,
    isError,
    refetch
  } = usePositions(portfolio, FIRST_ASSETS);

  return (
    <Card
      role="region"
      aria-labelledby={headingId}
      className={isLeaving ? LEAVE_CLASS : APPEAR_CLASS}
    >
      <SectionHeader
        id={headingId}
        title={t('title')}
        description={t('description')}
        action={
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-muted-foreground"
            onClick={onDismiss}
          >
            <X size={16} aria-hidden="true" />

            {t('dismiss')}
          </Button>
        }
      />

      <CardContent>
        <p role="status" className="sr-only">
          {isComplete && t('complete')}
        </p>

        {isError && assets === undefined ? (
          <ErrorState
            message={t('loadFailed')}
            onRetry={() => void refetch()}
          />
        ) : (
          <GettingStartedSteps
            key={isPending ? 'pending' : 'settled'}
            portfolio={portfolio}
            assets={assets}
            isComplete={isComplete}
            isSettled={!isPending}
            onAddAsset={onAddAsset}
            onRecordTransaction={onRecordTransaction}
          />
        )}
      </CardContent>
    </Card>
  );
};
