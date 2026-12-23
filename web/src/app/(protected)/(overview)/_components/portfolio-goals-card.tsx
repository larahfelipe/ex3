'use client';

import { useEffect, useRef, useState, type FC } from 'react';

import dynamic from 'next/dynamic';

import { Calculator, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { PortfolioGoal } from '@/app/api/v1/portfolio';
import type { Portfolio } from '@/app/api/v1/portfolios';
import { LIST_SEPARATOR, STATUS_TONES } from '@/common/constants';
import { ConfirmDeletionDialog } from '@/components/confirm-deletion-dialog';
import { EmptyState, LoadingState } from '@/components/data-state';
import { Money, Percentage } from '@/components/financial';
import { QuerySection } from '@/components/query-section';
import {
  Button,
  DialogPresence,
  IconButton,
  Skeleton,
  TruncatedText
} from '@/components/ui';
import {
  useCreatePortfolioGoal,
  useDeletePortfolioGoal,
  usePortfolioGoals,
  useUpdatePortfolioGoal
} from '@/hooks/use-portfolio';
import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';
import type { Maybe } from '@/types';

import { GoalFormDialog } from './goal-form-dialog';

const GoalSimulatorDialog = dynamic(() =>
  import('./goal-simulator-dialog').then((module) => module.GoalSimulatorDialog)
);

type GoalDialogState =
  | { kind: 'create' }
  | { kind: 'edit'; goal: PortfolioGoal }
  | { kind: 'delete'; goal: PortfolioGoal }
  | { kind: 'simulate'; goal: PortfolioGoal };

const clampPercent = (ratio: string | undefined) => {
  const n = Number(ratio ?? 0) * 100;

  return Math.max(0, Math.min(100, Number.isFinite(n) ? n : 0));
};

export const PortfolioGoalsCard: FC<Record<'portfolio', Portfolio>> = ({
  portfolio
}) => {
  const t = useTranslations('investments.goals');
  const tActions = useTranslations('common.actions');
  const { formatCalendarDay, formatPercent } = useFormat();

  const [dialog, setDialog] = useState<Maybe<GoalDialogState>>(null);
  const addGoalButtonRef = useRef<HTMLButtonElement>(null);
  const deletedGoalIdRef = useRef<Maybe<string>>(null);
  const goalsQuery = usePortfolioGoals(portfolio);
  const { mutateAsync: createGoal } = useCreatePortfolioGoal(portfolio);
  const { mutateAsync: updateGoal } = useUpdatePortfolioGoal(portfolio);
  const { mutateAsync: deleteGoal } = useDeletePortfolioGoal(portfolio);

  const listedGoals = goalsQuery.data?.goals;
  const hasGoals = (listedGoals?.length ?? 0) > 0;

  useEffect(() => {
    const deletedId = deletedGoalIdRef.current;

    if (!deletedId || dialog !== null || !listedGoals) return;
    if (listedGoals.some(({ id }) => id === deletedId)) return;

    deletedGoalIdRef.current = null;
    addGoalButtonRef.current?.focus();
  }, [dialog, listedGoals]);

  const closeDialog = () => setDialog(null);

  return (
    <>
      <QuerySection
        title={t('title')}
        query={goalsQuery}
        errorMessage={t('loadFailed')}
        action={
          hasGoals ? (
            <Button
              ref={addGoalButtonRef}
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => setDialog({ kind: 'create' })}
            >
              <Plus aria-hidden="true" size={16} />

              {t('add')}
            </Button>
          ) : undefined
        }
        loading={
          <LoadingState label={t('loading')}>
            <Skeleton aria-hidden="true" className="h-24 w-full" />
          </LoadingState>
        }
        isEmpty={({ goals }) => goals.length === 0}
        empty={
          <EmptyState
            icon={Target}
            message={t('empty')}
            action={{
              label: t('add'),
              onSelect: () => setDialog({ kind: 'create' })
            }}
          />
        }
      >
        {({ goals }) => (
          <ul className="grid min-w-0 gap-4 md:grid-cols-2">
            {goals.map((goal) => {
              const widthPercent = clampPercent(goal.progress);
              const formattedTargetDate = goal.targetDate
                ? formatCalendarDay(goal.targetDate)
                : null;
              const assumptionRate = formatPercent(
                goal.expectedAnnualReturn ?? '0'
              );

              return (
                <li
                  key={goal.id}
                  className="flex min-w-0 flex-col justify-between gap-3 rounded-xl border p-4"
                >
                  <div className="min-w-0 space-y-2">
                    <div className="flex min-w-0 items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <TruncatedText className="font-medium">
                          {goal.name}
                        </TruncatedText>

                        <p className="text-xs text-muted-foreground">
                          {t(`kinds.${goal.kind}`)}

                          {formattedTargetDate !== null && (
                            <>
                              <span aria-hidden="true">{LIST_SEPARATOR}</span>

                              {t('targetDateLabel', {
                                date: formattedTargetDate
                              })}
                            </>
                          )}
                        </p>
                      </div>

                      <div className="-mt-1 -mr-1.5 flex shrink-0 items-center gap-0.5">
                        {goal.kind === 'NET_VALUE' && (
                          <IconButton
                            icon={Calculator}
                            label={t('simulate')}
                            aria-label={t('simulateNamed', { name: goal.name })}
                            onClick={() =>
                              setDialog({ kind: 'simulate', goal })
                            }
                          />
                        )}

                        <IconButton
                          icon={Pencil}
                          label={tActions('edit')}
                          aria-label={t('editNamed', { name: goal.name })}
                          onClick={() => setDialog({ kind: 'edit', goal })}
                        />

                        <IconButton
                          icon={Trash2}
                          variant="ghost-destructive"
                          label={tActions('delete')}
                          aria-label={t('deleteNamed', { name: goal.name })}
                          onClick={() => setDialog({ kind: 'delete', goal })}
                        />
                      </div>
                    </div>

                    <div
                      role="progressbar"
                      aria-label={t('progressLabel', { name: goal.name })}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(widthPercent)}
                      className="h-2 overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className={cn(
                          'h-full rounded-full transition-all',
                          goal.isAchieved ? 'bg-positive' : 'bg-primary'
                        )}
                        style={{ width: `${widthPercent}%` }}
                      />
                    </div>

                    <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm tabular-nums">
                      <span className="min-w-0">
                        <span className="whitespace-nowrap">
                          <Money
                            value={goal.currentAmount}
                            currency={goal.currency}
                          />
                        </span>

                        <span
                          aria-hidden="true"
                          className="text-muted-foreground"
                        >
                          {' / '}
                        </span>

                        <span className="whitespace-nowrap text-muted-foreground">
                          <Money
                            value={goal.targetAmount}
                            currency={goal.currency}
                          />
                        </span>
                      </span>

                      <span className="shrink-0 font-medium whitespace-nowrap">
                        <Percentage value={goal.progress} />
                      </span>
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs text-muted-foreground">
                    {goal.isAchieved ? (
                      <span
                        className={cn(
                          'rounded-full border px-2 py-0.5 font-medium',
                          STATUS_TONES.success
                        )}
                      >
                        {t('achievedBadge')}
                      </span>
                    ) : goal.requiredMonthlyContribution !== undefined ? (
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <span>
                          {t.rich('paceHint', {
                            amount: () => (
                              <strong className="font-medium text-foreground">
                                <Money
                                  value={goal.requiredMonthlyContribution}
                                  currency={goal.currency}
                                />
                              </strong>
                            )
                          })}
                        </span>

                        <span>
                          {t('assumptionLabel', { rate: assumptionRate })}
                        </span>
                      </div>
                    ) : goal.remainingAmount !== undefined ? (
                      <span>
                        {t.rich('remainingHint', {
                          amount: () => (
                            <strong className="font-medium text-foreground">
                              <Money
                                value={goal.remainingAmount}
                                currency={goal.currency}
                              />
                            </strong>
                          )
                        })}
                      </span>
                    ) : (
                      <span>{t('unpricedHint')}</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </QuerySection>

      <DialogPresence>
        {dialog?.kind === 'create' && (
          <GoalFormDialog
            key="create-goal"
            defaultCurrency={portfolio.baseCurrency}
            onCancel={closeDialog}
            onSubmit={async (payload) => {
              await createGoal(payload);
              closeDialog();
            }}
          />
        )}

        {dialog?.kind === 'edit' && (
          <GoalFormDialog
            key={`edit-goal-${dialog.goal.id}`}
            defaultCurrency={portfolio.baseCurrency}
            goal={dialog.goal}
            onCancel={closeDialog}
            onSubmit={async (payload) => {
              await updateGoal({ id: dialog.goal.id, ...payload });
              closeDialog();
            }}
          />
        )}

        {dialog?.kind === 'simulate' && (
          <GoalSimulatorDialog
            key={`simulate-goal-${dialog.goal.id}`}
            goal={dialog.goal}
            onClose={closeDialog}
          />
        )}

        {dialog?.kind === 'delete' && (
          <ConfirmDeletionDialog
            key={`delete-goal-${dialog.goal.id}`}
            title={t('deletion.title', { name: dialog.goal.name })}
            description={t('deletion.description')}
            confirmLabel={t('deletion.confirm')}
            failureMessage={t('deletion.failed')}
            onCancel={closeDialog}
            onConfirm={async () => {
              await deleteGoal({ id: dialog.goal.id });
              deletedGoalIdRef.current = dialog.goal.id;
              closeDialog();
            }}
          />
        )}
      </DialogPresence>
    </>
  );
};
