'use client';

import { useId, useMemo, type FC } from 'react';
import { useForm } from 'react-hook-form';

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
import { shareOfPercent, WHOLE_PERCENT_UNITS } from '@/lib/allocation-targets';
import { presentSubmitError } from '@/lib/submit-error';
import { cn } from '@/lib/utils';

import {
  assetTargetsSchemaFor,
  initialValuesOf,
  type AssetTargetsFormInput,
  type AssetTargetsFormOutput
} from './asset-allocation-targets-schema';
import {
  TARGET_COLUMNS_GRID_CLASS,
  TargetPercentRow,
  TargetTotalStatusBar,
  totalUnitsForKeys
} from './targets-dialog-shared';

type AssetAllocationTargetsDialogProps = {
  allocation: PortfolioAllocation;
  onCancel: VoidFunction;
  onSubmit: (targets: Array<AssetAllocationTarget>) => Promise<unknown>;
};

export const AssetAllocationTargetsDialog: FC<
  AssetAllocationTargetsDialogProps
> = ({ allocation, onCancel, onSubmit }) => {
  const t = useTranslations('investments.allocation.targets.assetForm');
  const tValidation = useTranslations('validation');
  const tActions = useTranslations('common.actions');
  const tErrors = useTranslations('errors');
  const format = useFormat();
  const formId = useId();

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

  const assetBySymbol = useMemo(
    () => new Map(allocation.byAsset.map((item) => [item.symbol, item])),
    [allocation.byAsset]
  );

  const targetMetaBySymbol = useMemo(
    () =>
      new Map(
        (allocation.assetTargets ?? []).map((item) => [item.symbol, item])
      ),
    [allocation.assetTargets]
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
    getValues,
    reset,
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

  const clearAll = () => {
    const cleared = Object.fromEntries(symbols.map((symbol) => [symbol, '']));

    reset(
      { percents: cleared, tolerances: cleared },
      { keepDefaultValues: true }
    );
  };

  const submitTargets = async ({
    percents: typed,
    tolerances: typedTolerances
  }: AssetTargetsFormOutput) => {
    const totalUnits = totalUnitsForKeys(
      symbols,
      getValues('percents'),
      format
    );
    const canSave =
      totalUnits === WHOLE_PERCENT_UNITS || (totalUnits === 0n && hasPlan);

    if (!canSave) return;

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
    }
  };

  return (
    <Dialog
      open
      onOpenChange={() => {
        if (!isSubmitting) onCancel();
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
            <div
              className={cn(
                'sticky top-0 z-10 hidden items-center gap-2 border-b bg-surface-elevated py-1.5 text-xs font-medium text-muted-foreground sm:grid',
                TARGET_COLUMNS_GRID_CLASS
              )}
            >
              <span>{t('assetColumn')}</span>

              <span className="text-right">{t('targetColumn')}</span>

              <span className="text-right">{t('toleranceColumn')}</span>
            </div>

            <ul className="divide-y">
              {symbols.map((symbol) => {
                const held = assetBySymbol.get(symbol);
                const fullName =
                  held?.name ?? targetMetaBySymbol.get(symbol)?.name;
                const current =
                  held === undefined
                    ? t('notHeld')
                    : held.allocation === undefined
                      ? null
                      : t('current', {
                          share: format.formatPercent(held.allocation)
                        });

                return (
                  <TargetPercentRow
                    key={symbol}
                    label={symbol}
                    secondaryLabel={fullName}
                    current={current}
                    targetColumnLabel={t('targetColumn')}
                    toleranceColumnLabel={t('toleranceColumn')}
                    targetAriaLabel={t('targetAria', { symbol })}
                    toleranceAriaLabel={t('toleranceAria', { symbol })}
                    tolerancePlaceholder={t('tolerancePlaceholder')}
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

        <TargetTotalStatusBar
          control={control}
          keys={symbols}
          hasPlan={hasPlan}
          submitCount={submitCount}
          serverError={errors.root?.server?.message}
          onClearAll={clearAll}
        />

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
