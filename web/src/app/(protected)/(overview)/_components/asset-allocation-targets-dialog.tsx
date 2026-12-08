'use client';

import { useId, useMemo, useState, type FC } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';

import type {
  AssetAllocationTarget,
  PortfolioAllocation
} from '@/app/api/v1/portfolio';
import { SubmitButton } from '@/components/submit-button';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import { useFormat } from '@/i18n/format';
import {
  percentUnitsOf,
  shareOfPercent,
  shareOfPercentUnits,
  WHOLE_PERCENT_UNITS
} from '@/lib/allocation-targets';
import { presentSubmitError } from '@/lib/submit-error';
import { cn } from '@/lib/utils';

import {
  assetTargetsSchemaFor,
  initialValuesOf,
  targetPercentOf,
  type AssetTargetsFormInput,
  type AssetTargetsFormOutput
} from './asset-allocation-targets-schema';
import { AssetTargetRow } from './asset-target-row';

type AssetAllocationTargetsDialogProps = {
  allocation: PortfolioAllocation;
  onCancel: VoidFunction;
  onSubmit: (targets: Array<AssetAllocationTarget>) => Promise<unknown>;
};

export const AssetAllocationTargetsDialog: FC<
  AssetAllocationTargetsDialogProps
> = ({ allocation, onCancel, onSubmit }) => {
  const t = useTranslations('investments.allocation.targets.assetForm');
  const tStatus = useTranslations('investments.allocation.targets.form.status');
  const tValidation = useTranslations('validation');
  const tActions = useTranslations('common.actions');
  const tErrors = useTranslations('errors');
  const format = useFormat();
  const formId = useId();
  const [isSaving, setIsSaving] = useState(false);

  const symbols = useMemo(
    () =>
      Array.from(
        new Set([
          ...allocation.byAsset.map(({ symbol }) => symbol),
          ...(allocation.assetTargets ?? []).map(({ symbol }) => symbol)
        ])
      ),
    [allocation.byAsset, allocation.assetTargets]
  );

  const schema = useMemo(
    () => assetTargetsSchemaFor(symbols, tValidation, format),
    [symbols, tValidation, format]
  );

  const hasPlan =
    allocation.assetTargets !== undefined && allocation.assetTargets.length > 0;

  const {
    register,
    control,
    handleSubmit,
    setError,
    trigger,
    formState: { errors, isDirty, isSubmitting, submitCount }
  } = useForm<AssetTargetsFormInput, unknown, AssetTargetsFormOutput>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: initialValuesOf(symbols, allocation)
  });

  useRevalidateOnLocaleChange(errors, trigger);

  const percents = useWatch({ control, name: 'percents' });
  const totalUnits = symbols.reduce((sum, symbol) => {
    const parsed = targetPercentOf(percents[symbol] ?? '', format);

    return parsed === null ? sum : sum + percentUnitsOf(parsed);
  }, 0n);

  const isWhole = totalUnits === WHOLE_PERCENT_UNITS;
  const canSave = isWhole || (totalUnits === 0n && hasPlan);
  const showsTotalIssue = submitCount > 0 && !canSave;
  const whole = format.formatPercent(shareOfPercentUnits(WHOLE_PERCENT_UNITS));
  const total = format.formatPercent(shareOfPercentUnits(totalUnits));

  const statusText = (() => {
    if (isWhole) return tStatus('whole', { whole });
    if (totalUnits === 0n && hasPlan) return tStatus('cleared');
    if (totalUnits < WHOLE_PERCENT_UNITS)
      return tStatus('short', {
        total,
        remaining: format.formatPercent(
          shareOfPercentUnits(WHOLE_PERCENT_UNITS - totalUnits)
        )
      });

    return tStatus('over', {
      total,
      whole,
      over: format.formatPercent(
        shareOfPercentUnits(totalUnits - WHOLE_PERCENT_UNITS)
      )
    });
  })();

  const submitTargets = async ({
    percents: typed,
    tolerances: typedTolerances
  }: AssetTargetsFormOutput) => {
    if (!canSave) return;

    setIsSaving(true);

    try {
      await onSubmit(
        symbols.flatMap((symbol) => {
          const percent = typed[symbol];
          const tolerance = typedTolerances[symbol];

          return percent === null || percent === undefined
            ? []
            : [
                {
                  symbol,
                  share: shareOfPercent(percent),
                  tolerance:
                    tolerance === null || tolerance === undefined
                      ? null
                      : shareOfPercent(tolerance)
                }
              ];
        })
      );
    } catch (error) {
      presentSubmitError(error, {
        setError,
        fieldOf: () => undefined,
        t: tErrors,
        fallbackMessage: t('failed')
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={() => {
        if (!isSaving) onCancel();
      }}
    >
      <DialogContent hasUnsavedChanges={isDirty}>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>

          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <form
            id={formId}
            noValidate
            className="grid gap-1"
            onSubmit={handleSubmit(submitTargets)}
          >
            <div className="sticky top-0 z-10 hidden grid-cols-[minmax(0,1fr)_6.5rem_5.5rem] items-center gap-2 border-b bg-surface-elevated py-1.5 text-xs font-medium text-muted-foreground sm:grid">
              <span>{t('assetColumn')}</span>

              <span className="text-right">{t('targetColumn')}</span>

              <span className="text-right">{t('toleranceColumn')}</span>
            </div>

            <ul className="divide-y">
              {symbols.map((symbol) => {
                const current = allocation.byAsset.find(
                  (item) => item.symbol === symbol
                );

                return (
                  <AssetTargetRow
                    key={symbol}
                    symbol={symbol}
                    current={
                      current?.allocation === undefined
                        ? null
                        : t('current', {
                            share: format.formatPercent(current.allocation)
                          })
                    }
                    error={errors.percents?.[symbol]}
                    toleranceError={errors.tolerances?.[symbol]}
                    field={register(`percents.${symbol}`)}
                    toleranceField={register(`tolerances.${symbol}`)}
                  />
                );
              })}
            </ul>
          </form>
        </DialogBody>

        <div className="shrink-0 space-y-1.5 border-t bg-muted/30 px-5 py-2.5">
          <p
            role="status"
            className={cn(
              'text-sm font-medium tabular-nums',
              showsTotalIssue && 'text-negative'
            )}
          >
            {statusText}
          </p>

          {showsTotalIssue && (
            <p role="alert" className="text-sm text-negative">
              {tValidation('targets.notWhole', { total, whole })}
            </p>
          )}

          {errors.root?.server?.message !== undefined && (
            <p role="alert" className="text-sm text-negative">
              {errors.root.server.message}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" disabled={isSubmitting} onClick={onCancel}>
            {tActions('cancel')}
          </Button>

          <SubmitButton form={formId} isPending={isSubmitting}>
            {t('save')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
