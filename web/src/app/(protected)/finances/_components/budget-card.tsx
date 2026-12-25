import type { FC } from 'react';

import Link from 'next/link';

import { Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { BudgetStatus, EvaluatedBudget } from '@/app/api/v1/finances';
import { billsRouteFor, STATUS_TONES } from '@/common/constants';
import { signOf } from '@/common/utils';
import { Money, Percentage } from '@/components/financial';
import { Card, CardContent, IconButton } from '@/components/ui';
import { useFormat } from '@/i18n/format';
import { isNonzeroDecimal } from '@/lib/decimal';
import { cn } from '@/lib/utils';
import type { DecimalString } from '@/types';

import { CategoryIcon } from './finance-colors';

const BUDGET_BADGE_TONES: Record<BudgetStatus, string> = {
  OK: STATUS_TONES.success,
  WARNING: STATUS_TONES.warning,
  REACHED: 'border-warning/60 bg-warning/15 text-warning',
  EXCEEDED: STATUS_TONES.error
};

const BUDGET_BAR_TONES: Record<BudgetStatus, string> = {
  OK: 'bg-positive',
  WARNING: 'bg-warning',
  REACHED: 'bg-warning',
  EXCEEDED: 'bg-negative'
};

const barPercentOf = (usagePercent: string) =>
  Math.max(0, Math.min(100, Number(usagePercent) * 100));

const absoluteDecimalOf = (value: DecimalString): DecimalString =>
  value.replace(/^-/, '') as DecimalString;

type BudgetCardProps = {
  budget: EvaluatedBudget;
  monthSpan: { from: string; to: string } | null;
  onEdit: (budget: EvaluatedBudget) => void;
  onDelete: (budget: EvaluatedBudget) => void;
};

export const BudgetCard: FC<BudgetCardProps> = ({
  budget,
  monthSpan,
  onEdit,
  onDelete
}) => {
  const t = useTranslations('finances.budgets');
  const tCategories = useTranslations('finances.categories');
  const tActions = useTranslations('common.actions');
  const { formatMoney, formatPercent } = useFormat();

  const categoryName = tCategories(budget.category);
  const barPercent = barPercentOf(budget.usagePercent);
  const rolloverSign = signOf(budget.rolloverAmount);
  const remainingSign = signOf(budget.remaining);
  const billsHref = billsRouteFor({
    currency: budget.currency,
    category: budget.category,
    ...(monthSpan ? { dueFrom: monthSpan.from, dueTo: monthSpan.to } : {})
  });

  return (
    <Card className="h-full">
      <CardContent className="flex h-full flex-col justify-between gap-3 pt-4 sm:pt-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-3">
            <CategoryIcon category={budget.category} />

            <div className="min-w-0">
              <div className="flex min-h-8 flex-wrap items-center gap-x-2 gap-y-1">
                <Link
                  href={billsHref}
                  className="rounded-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus"
                >
                  {tCategories(budget.category)}
                </Link>

                <span
                  className={cn(
                    'rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
                    BUDGET_BADGE_TONES[budget.status]
                  )}
                >
                  {t(`statuses.${budget.status}`)}
                </span>
              </div>

              {budget.rollover && isNonzeroDecimal(budget.rolloverAmount) && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t.rich(
                    rolloverSign === 'negative'
                      ? 'rolloverReduced'
                      : 'rolloverIncluded',
                    {
                      amount: () => (
                        <Money
                          value={absoluteDecimalOf(budget.rolloverAmount)}
                          currency={budget.currency}
                        />
                      )
                    }
                  )}
                </p>
              )}
            </div>
          </div>

          <div className="-mt-1 -mr-2 flex shrink-0 items-center gap-0.5">
            <IconButton
              icon={Pencil}
              label={tActions('edit')}
              aria-label={t('editNamed', { category: categoryName })}
              onClick={() => onEdit(budget)}
            />

            <IconButton
              icon={Trash2}
              variant="ghost-destructive"
              label={tActions('delete')}
              aria-label={t('deleteNamed', { category: categoryName })}
              onClick={() => onDelete(budget)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div
            role="progressbar"
            aria-label={categoryName}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(barPercent)}
            aria-valuetext={t('progressText', {
              spent: formatMoney(budget.spent, budget.currency),
              limit: formatMoney(budget.effectiveLimit, budget.currency),
              percent: formatPercent(budget.usagePercent)
            })}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div
              className={cn(
                'h-full rounded-full transition-all',
                BUDGET_BAR_TONES[budget.status]
              )}
              style={{ width: `${barPercent}%` }}
            />
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-sm tabular-nums">
            <span className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="whitespace-nowrap">
                <Money value={budget.spent} currency={budget.currency} />
              </span>

              <span className="text-xs text-muted-foreground">
                <Percentage value={budget.usagePercent} />
              </span>
            </span>

            <span className="font-medium whitespace-nowrap">
              <Money value={budget.effectiveLimit} currency={budget.currency} />
            </span>
          </div>

          <p
            className={cn(
              'text-xs',
              remainingSign === 'negative'
                ? 'font-medium text-negative'
                : 'text-muted-foreground'
            )}
          >
            {remainingSign === 'negative'
              ? t.rich('overBy', {
                  amount: () => (
                    <Money
                      value={absoluteDecimalOf(budget.remaining)}
                      currency={budget.currency}
                    />
                  )
                })
              : remainingSign === 'zero'
                ? t('limitReached')
                : t.rich('remaining', {
                    amount: () => (
                      <Money
                        value={budget.remaining}
                        currency={budget.currency}
                      />
                    )
                  })}
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
